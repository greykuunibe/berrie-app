import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Resource,
  ResourceType,
  Commentary,
  CommentaryEntry,
  Lexicon,
  CrossReference,
} from "@/types";
import {
  fetchResources,
  fetchCommentaries,
  fetchCommentaryForChapter,
  fetchLexiconEntry,
  searchLexicon,
  tryFetchCrossRefsWithTextRpc,
} from "@/lib/resources.service";
import {
  fetchCrossReferencesForChapter,
  fetchChaptersBatch,
  fetchVersesBatch,
  clearBibleCaches,
} from "@/lib/bible.service";
import {
  clearAllOfflineDownloads,
  downloadCommentaryOffline,
  DownloadPausedError,
  downloadTranslationOffline,
  listOfflineDownloads,
  removeCommentaryOffline,
  removeTranslationOffline,
  type DownloadProgress,
} from "@/lib/offline.service";
import type {
  OfflineCommentaryMeta,
  OfflineTranslationMeta,
} from "@/lib/offline.db";
import { LRUCache } from "@/lib/cache";
import { useBibleStore } from "@/stores/bible.store";
import { toast } from "@/lib/toast";

// Active AbortControllers keyed by `translation:${id}` or `commentary:${id}`
const activeDownloads = new Map<string, AbortController>();

export type ResourceTab = "commentary" | "concordance" | "compare";

interface CrossRefBundle {
  refs: CrossReference[];
  verseTexts: Record<string, string>;
}

// ── Bounded off-store LRU caches (non-reactive: no whole-dict cloning on write) ──
const commentaryLRU = new LRUCache<string, CommentaryEntry[]>(200);
const crossRefLRU = new LRUCache<string, CrossRefBundle>(150);

// Monotonic request IDs prevent out-of-order responses from overwriting active UI state.
let commentaryReqSeq = 0;
let crossRefReqSeq = 0;
let lexiconReqSeq = 0;

function commentaryCacheKey(commentaryId: number | null, chapterId: number): string {
  return `${commentaryId ?? "all"}:${chapterId}`;
}

function crossRefCacheKey(
  translationId: number | undefined,
  bookId: number,
  chapterNum: number,
): string {
  return `${translationId ?? 0}:${bookId}:${chapterNum}`;
}

/**
 * Pure cache-populating fetcher for cross-references + target verse texts.
 * Uses the server-joined RPC when available and fills missing verse texts with
 * batched reads; otherwise fetches refs, chapters, and verses in batches.
 */
async function fetchCrossRefBundle(
  bookId: number,
  chapterNum: number,
  translationId: number | undefined,
): Promise<CrossRefBundle> {
  const key = crossRefCacheKey(translationId, bookId, chapterNum);
  const cached = crossRefLRU.get(key);
  if (cached) return cached;

  let refs: CrossReference[] | null = null;
  const verseTexts: Record<string, string> = {};

  // Prefer the server-joined RPC when deployed. Any missing texts are filled below.
  if (translationId) {
    const rpcRows = await tryFetchCrossRefsWithTextRpc(bookId, chapterNum, translationId);
    if (rpcRows) {
      refs = [];
      for (const row of rpcRows) {
        const { target_verse_text, ...ref } = row;
        refs.push(ref);
        if (target_verse_text) {
          verseTexts[`${ref.to_book_id}:${ref.to_chapter}:${ref.to_verse_start}`] = target_verse_text;
        }
      }
    }
  }

  if (!refs) refs = await fetchCrossReferencesForChapter(bookId, chapterNum);

  if (translationId && refs.length > 0) {
    const targetBookIds = [...new Set(refs.map((r) => r.to_book_id))];
    const chaptersByBook = await fetchChaptersBatch(targetBookIds);

    const targetChapterMap = new Map<number, { bookId: number; chapterNum: number }>();
    for (const ref of refs) {
      const chaps = chaptersByBook.get(ref.to_book_id);
      const ch = chaps?.find((c) => c.number === ref.to_chapter);
      if (ch) {
        targetChapterMap.set(ch.id, { bookId: ref.to_book_id, chapterNum: ref.to_chapter });
      }
    }

    const missingVerseText = refs.some((ref) => {
      const lastVerse = ref.to_verse_end ?? ref.to_verse_start;
      for (let verseNumber = ref.to_verse_start; verseNumber <= lastVerse; verseNumber++) {
        if (verseTexts[`${ref.to_book_id}:${ref.to_chapter}:${verseNumber}`] === undefined) {
          return true;
        }
      }
      return false;
    });

    if (targetChapterMap.size > 0 && missingVerseText) {
      const versesByChapter = await fetchVersesBatch(
        [...targetChapterMap.keys()],
        translationId,
      );
      for (const [chId, meta] of targetChapterMap) {
        const verses = versesByChapter.get(chId) ?? [];
        for (const v of verses) {
          const verseKey = `${meta.bookId}:${meta.chapterNum}:${v.number}`;
          verseTexts[verseKey] ??= v.text;
        }
      }
    }
  }

  const bundle = { refs, verseTexts };
  crossRefLRU.set(key, bundle);
  return bundle;
}

interface ResourcesStore {
  // State
  resources: Resource[];
  commentaries: Commentary[];
  activeCommentaryId: number | null;
  activeChapterId: number | null;
  commentaryEntries: CommentaryEntry[];
  isLoadingCommentary: boolean;
  isLoadingLexicon: boolean;
  lexiconEntry: Lexicon | null;
  lexiconResults: Lexicon[];
  activeTab: ResourceTab;
  /** All commentary verse ranges currently visible in the panel */
  activeCommentaryVerseRanges: { from: number; to: number }[];
  /** Chapter ID that activeCommentaryVerseRanges belong to (prevents stale cross-chapter highlights/scrolls) */
  activeCommentaryChapterId: number | null;
  /** Monotonic counter incremented ONLY when the user scrolls the commentary panel */
  commentaryScrollSeq: number;
  setActiveCommentaryVerseRanges: (
    ranges: { from: number; to: number }[],
    chapterId?: number | null,
    userInitiated?: boolean,
  ) => void;
  compareTranslationId: number | null;
  setCompareTranslationId: (id: number | null) => void;
  isLoading: boolean;
  isLoadingResources: boolean;
  error: string | null;

  /** IDs of translations stored offline on this device */
  localTranslationIds: number[];
  /** IDs of commentaries stored offline on this device */
  localCommentaryIds: number[];
  /** IDs of other resources stored offline on this device */
  localResourceIds: number[];
  /** Detailed offline metadata per downloaded translation */
  downloadedTranslations: Record<number, OfflineTranslationMeta>;
  /** Detailed offline metadata per downloaded commentary */
  downloadedCommentaries: Record<number, OfflineCommentaryMeta>;
  /** Active download progress keyed by `translation:${id}` or `commentary:${id}` */
  downloadProgress: Record<string, DownloadProgress>;
  offlineHydrated: boolean;

  // Actions
  loadResources: (type?: ResourceType) => Promise<void>;
  loadCommentaries: () => Promise<void>;
  loadCommentaryForChapter: (chapterId: number) => Promise<void>;
  prefetchCommentaryForChapter: (chapterId: number) => void;
  setActiveCommentary: (commentaryId: number | null) => void;
  lookupLexicon: (strongsNumber: string) => Promise<void>;
  searchLexicon: (query: string, language?: "hebrew" | "greek") => Promise<void>;
  setActiveTab: (tab: ResourceTab) => void;
  clearError: () => void;

  crossRefs: CrossReference[];
  crossRefVerseTexts: Record<string, string>;
  isLoadingCrossRefs: boolean;
  loadCrossRefsForChapter: (bookId: number, chapterNum: number) => Promise<void>;
  prefetchCrossRefsForChapter: (bookId: number, chapterNum: number) => void;

  hydrateOfflineDownloads: () => Promise<void>;
  pauseDownload: (key: string) => void;
  cancelDownload: (key: string) => void;
  clearAllDownloads: () => Promise<void>;
  clearMemoryCaches: () => void;

  isTranslationLocal: (id: number) => boolean;
  downloadTranslation: (id: number) => Promise<void>;
  removeTranslation: (id: number) => Promise<void>;

  isCommentaryLocal: (id: number) => boolean;
  downloadCommentary: (id: number) => Promise<void>;
  removeCommentary: (id: number) => Promise<void>;

  isResourceLocal: (id: number) => boolean;
  downloadResource: (id: number) => Promise<void>;
  removeResource: (id: number) => Promise<void>;
}

export const useResourcesStore = create<ResourcesStore>()(
  persist(
    (set, get) => ({
      resources: [],
      commentaries: [],
      activeCommentaryId: null,
      activeChapterId: null,
      commentaryEntries: [],
      isLoadingCommentary: false,
      isLoadingLexicon: false,
      lexiconEntry: null,
      lexiconResults: [],
      activeTab: "commentary",
      activeCommentaryVerseRanges: [],
      activeCommentaryChapterId: null,
      commentaryScrollSeq: 0,
      setActiveCommentaryVerseRanges: (ranges, chapterId = null, userInitiated = false) =>
        set((s) => ({
          activeCommentaryVerseRanges: ranges,
          activeCommentaryChapterId: ranges.length > 0 ? chapterId : null,
          commentaryScrollSeq: userInitiated ? s.commentaryScrollSeq + 1 : s.commentaryScrollSeq,
        })),
      compareTranslationId: null,
      setCompareTranslationId: (id) => set({ compareTranslationId: id }),
      isLoading: false,
      isLoadingResources: false,
      error: null,
      localTranslationIds: [],
      localCommentaryIds: [],
      localResourceIds: [],
      downloadedTranslations: {},
      downloadedCommentaries: {},
      downloadProgress: {},
      offlineHydrated: false,
      crossRefs: [],
      crossRefVerseTexts: {},
      isLoadingCrossRefs: false,

      loadResources: async (type?: ResourceType) => {
        if (get().isLoadingResources) return;
        set({ isLoadingResources: true, error: null });
        try {
          const resources = await fetchResources(type);
          set({ resources, isLoadingResources: false });
        } catch (err) {
          set({ error: (err as Error).message, isLoadingResources: false });
        }
      },

      loadCommentaries: async () => {
        try {
          const commentaries = await fetchCommentaries();
          const current = get().activeCommentaryId;
          const activeCommentaryId = current ?? commentaries[0]?.id ?? null;
          set({ commentaries, activeCommentaryId });
        } catch (err) {
          set({ error: (err as Error).message });
        }
      },

      loadCommentaryForChapter: async (chapterId: number) => {
        const reqId = ++commentaryReqSeq;
        const prevChapterId = get().activeChapterId;
        if (prevChapterId !== chapterId) {
          set({
            activeChapterId: chapterId,
            activeCommentaryVerseRanges: [],
            activeCommentaryChapterId: null,
          });
        } else {
          set({ activeChapterId: chapterId });
        }

        // Ensure commentaries metadata is loaded before querying entries
        const { commentaries } = get();
        let activeCommentaryId = get().activeCommentaryId;
        if (!commentaries.length) {
          try {
            const fetched = await fetchCommentaries();
            if (reqId !== commentaryReqSeq) return;
            activeCommentaryId = get().activeCommentaryId ?? fetched[0]?.id ?? null;
            set({ commentaries: fetched, activeCommentaryId });
          } catch {
            /* non-fatal — proceed without commentary */
          }
        }

        const key = commentaryCacheKey(activeCommentaryId, chapterId);
        const cached = commentaryLRU.get(key);
        if (cached) {
          if (reqId !== commentaryReqSeq) return;
          set({ commentaryEntries: cached, isLoadingCommentary: false, error: null });
          return;
        }

        set({ isLoadingCommentary: true, error: null });
        try {
          const entries = await fetchCommentaryForChapter(
            chapterId,
            activeCommentaryId ?? undefined,
          );
          if (entries.length > 0) {
            commentaryLRU.set(key, entries);
          }
          if (reqId !== commentaryReqSeq) return;
          set({ commentaryEntries: entries, isLoadingCommentary: false });
        } catch (err) {
          console.error("[resources] commentary load failed:", err);
          if (reqId !== commentaryReqSeq) return;
          set({ error: (err as Error).message, isLoadingCommentary: false });
        }
      },

      // Silent background prefetch — populates LRU cache ONLY, never mutates live UI state
      prefetchCommentaryForChapter: (chapterId: number) => {
        void (async () => {
          const { commentaries } = get();
          let activeCommentaryId = get().activeCommentaryId;
          if (!commentaries.length) {
            try {
              const fetched = await fetchCommentaries();
              activeCommentaryId = get().activeCommentaryId ?? fetched[0]?.id ?? null;
              set({ commentaries: fetched, activeCommentaryId });
            } catch {
              return;
            }
          }
          const targetCommentaryId = activeCommentaryId;
          const key = commentaryCacheKey(targetCommentaryId, chapterId);
          if (commentaryLRU.has(key)) return;

          try {
            const entries = await fetchCommentaryForChapter(
              chapterId,
              targetCommentaryId ?? undefined,
            );
            // Only cache non-empty results so transient empty responses can retry
            if (entries.length > 0) {
              commentaryLRU.set(key, entries);
            }
          } catch {
            /* silent — prefetch failures are non-critical */
          }
        })();
      },

      setActiveCommentary: (commentaryId) => {
        set({
          activeCommentaryId: commentaryId,
          commentaryEntries: [],
          activeCommentaryVerseRanges: [],
          activeCommentaryChapterId: null,
        });
        const { activeChapterId, loadCommentaryForChapter } = get();
        if (activeChapterId != null) {
          void loadCommentaryForChapter(activeChapterId);
        }
      },

      lookupLexicon: async (strongsNumber: string) => {
        const reqId = ++lexiconReqSeq;
        set({ isLoadingLexicon: true, lexiconEntry: null });
        try {
          const entry = await fetchLexiconEntry(strongsNumber);
          if (reqId !== lexiconReqSeq) return;
          set({ lexiconEntry: entry, isLoadingLexicon: false });
        } catch (err) {
          if (reqId !== lexiconReqSeq) return;
          set({ error: (err as Error).message, isLoadingLexicon: false });
        }
      },

      searchLexicon: async (query: string, language?: "hebrew" | "greek") => {
        const reqId = ++lexiconReqSeq;
        set({ isLoadingLexicon: true });
        try {
          const results = await searchLexicon(query, language);
          if (reqId !== lexiconReqSeq) return;
          set({ lexiconResults: results, isLoadingLexicon: false });
        } catch (err) {
          if (reqId !== lexiconReqSeq) return;
          set({ error: (err as Error).message, isLoadingLexicon: false });
        }
      },

      loadCrossRefsForChapter: async (bookId: number, chapterNum: number) => {
        const reqId = ++crossRefReqSeq;
        const translationId = useBibleStore.getState().activeTranslation?.id;
        const key = crossRefCacheKey(translationId, bookId, chapterNum);

        const cached = crossRefLRU.get(key);
        if (cached) {
          set({
            crossRefs: cached.refs,
            crossRefVerseTexts: cached.verseTexts,
            isLoadingCrossRefs: false,
            error: null,
          });
          return;
        }

        set({ isLoadingCrossRefs: true, error: null });
        try {
          const bundle = await fetchCrossRefBundle(bookId, chapterNum, translationId);
          if (reqId !== crossRefReqSeq) return;
          set({
            crossRefs: bundle.refs,
            crossRefVerseTexts: bundle.verseTexts,
            isLoadingCrossRefs: false,
          });
        } catch (err) {
          if (reqId !== crossRefReqSeq) return;
          set({ isLoadingCrossRefs: false, error: (err as Error).message });
        }
      },

      // Cache-only prefetch — never mutates active crossRefs / isLoadingCrossRefs
      prefetchCrossRefsForChapter: (bookId: number, chapterNum: number) => {
        const translationId = useBibleStore.getState().activeTranslation?.id;
        const key = crossRefCacheKey(translationId, bookId, chapterNum);
        if (crossRefLRU.has(key)) return;
        fetchCrossRefBundle(bookId, chapterNum, translationId).catch(() => {
          /* silent — prefetch failures are non-critical */
        });
      },

      setActiveTab: (tab) => set({ activeTab: tab }),
      clearError: () => set({ error: null }),

      hydrateOfflineDownloads: async () => {
        try {
          const { translations, commentaries } = await listOfflineDownloads();
          const downloadedTranslations: Record<number, OfflineTranslationMeta> = {};
          const downloadedCommentaries: Record<number, OfflineCommentaryMeta> = {};
          for (const t of translations) downloadedTranslations[t.id] = t;
          for (const c of commentaries) downloadedCommentaries[c.id] = c;

          set({
            localTranslationIds: translations.map((t) => t.id),
            localCommentaryIds: commentaries.map((c) => c.id),
            downloadedTranslations,
            downloadedCommentaries,
            offlineHydrated: true,
          });
        } catch {
          set({ offlineHydrated: true });
        }
      },

      pauseDownload: (key) => {
        const controller = activeDownloads.get(key);
        if (!controller) return;
        const current = get().downloadProgress[key];
        set((state) => {
          const existing = state.downloadProgress[key];
          if (!existing) return state;
          return {
            downloadProgress: {
              ...state.downloadProgress,
              [key]: { ...existing, paused: true },
            },
          };
        });
        controller.abort("pause");
        activeDownloads.delete(key);
        if (current) {
          toast.info(`Paused ${current.label} download`);
        }
      },

      cancelDownload: (key) => {
        const controller = activeDownloads.get(key);
        if (controller) {
          controller.abort("cancel");
          activeDownloads.delete(key);
        }
        set((state) => {
          const next = { ...state.downloadProgress };
          delete next[key];
          return { downloadProgress: next };
        });
      },

      clearAllDownloads: async () => {
        for (const controller of activeDownloads.values()) {
          controller.abort("cancel");
        }
        activeDownloads.clear();
        await clearAllOfflineDownloads();
        set({
          localTranslationIds: [],
          localCommentaryIds: [],
          localResourceIds: [],
          downloadedTranslations: {},
          downloadedCommentaries: {},
          downloadProgress: {},
        });
        toast.info("All offline downloads removed");
      },

      clearMemoryCaches: () => {
        commentaryLRU.clear();
        crossRefLRU.clear();
        clearBibleCaches();
        toast.success("Reading cache cleared");
      },

      isTranslationLocal: (id) => get().localTranslationIds.includes(id),
      downloadTranslation: async (id) => {
        const key = `translation:${id}`;
        if (activeDownloads.has(key)) return;

        let translations = useBibleStore.getState().translations;
        if (translations.length === 0) {
          await useBibleStore.getState().loadTranslations();
          translations = useBibleStore.getState().translations;
        }
        const translation = translations.find((t) => t.id === id);
        if (!translation) {
          toast.error("Translation not found");
          return;
        }

        const wasPaused = Boolean(get().downloadProgress[key]?.paused);
        const controller = new AbortController();
        activeDownloads.set(key, controller);

        // Immediately show active ring state (preserving percent if resuming)
        set((state) => {
          const prev = state.downloadProgress[key];
          return {
            downloadProgress: {
              ...state.downloadProgress,
              [key]: prev
                ? { ...prev, paused: false }
                : {
                    key,
                    label: translation.abbreviation,
                    phase: "preparing",
                    completed: 0,
                    total: 1,
                    percent: 0,
                    paused: false,
                  },
            },
          };
        });

        toast.info(
          wasPaused
            ? `Resuming ${translation.abbreviation} download…`
            : `Downloading ${translation.abbreviation} for offline use…`,
        );

        try {
          const meta = await downloadTranslationOffline(
            translation,
            (progress) => {
              set((state) => ({
                downloadProgress: { ...state.downloadProgress, [key]: progress },
              }));
            },
            controller.signal,
          );

          set((state) => {
            const nextProgress = { ...state.downloadProgress };
            delete nextProgress[key];
            return {
              localTranslationIds: state.localTranslationIds.includes(id)
                ? state.localTranslationIds
                : [...state.localTranslationIds, id],
              downloadedTranslations: {
                ...state.downloadedTranslations,
                [id]: meta,
              },
              downloadProgress: nextProgress,
            };
          });
          toast.success(
            `${translation.abbreviation} downloaded (${meta.verseCount.toLocaleString()} verses)`,
          );
        } catch (err) {
          if (err instanceof DownloadPausedError) {
            set((state) => {
              const existing = state.downloadProgress[key];
              if (!existing) return state;
              return {
                downloadProgress: {
                  ...state.downloadProgress,
                  [key]: { ...existing, paused: true },
                },
              };
            });
            return;
          }
          const isAbort = err instanceof DOMException && err.name === "AbortError";
          set((state) => {
            const nextProgress = { ...state.downloadProgress };
            delete nextProgress[key];
            return { downloadProgress: nextProgress };
          });
          if (isAbort) {
            toast.info(`${translation.abbreviation} download cancelled`);
          } else {
            toast.error(`Failed to download ${translation.abbreviation}`);
          }
        } finally {
          if (activeDownloads.get(key) === controller) {
            activeDownloads.delete(key);
          }
        }
      },

      removeTranslation: async (id) => {
        const key = `translation:${id}`;
        activeDownloads.get(key)?.abort("cancel");
        activeDownloads.delete(key);

        const translations = useBibleStore.getState().translations;
        const name =
          translations.find((t) => t.id === id)?.abbreviation ??
          get().downloadedTranslations[id]?.abbreviation ??
          "Translation";

        await removeTranslationOffline(id);
        set((state) => {
          const nextMeta = { ...state.downloadedTranslations };
          delete nextMeta[id];
          const nextProgress = { ...state.downloadProgress };
          delete nextProgress[key];
          return {
            localTranslationIds: state.localTranslationIds.filter((i) => i !== id),
            downloadedTranslations: nextMeta,
            downloadProgress: nextProgress,
          };
        });
        toast.info(`${name} removed from device`);
      },

      isCommentaryLocal: (id) => get().localCommentaryIds.includes(id),
      downloadCommentary: async (id) => {
        const key = `commentary:${id}`;
        if (activeDownloads.has(key)) return;

        if (get().commentaries.length === 0) {
          await get().loadCommentaries();
        }
        const commentary = get().commentaries.find((c) => c.id === id);
        if (!commentary) {
          toast.error("Commentary not found");
          return;
        }

        const wasPaused = Boolean(get().downloadProgress[key]?.paused);
        const controller = new AbortController();
        activeDownloads.set(key, controller);

        set((state) => {
          const prev = state.downloadProgress[key];
          return {
            downloadProgress: {
              ...state.downloadProgress,
              [key]: prev
                ? { ...prev, paused: false }
                : {
                    key,
                    label: commentary.name,
                    phase: "preparing",
                    completed: 0,
                    total: 1,
                    percent: 0,
                    paused: false,
                  },
            },
          };
        });

        toast.info(
          wasPaused
            ? `Resuming ${commentary.name} download…`
            : `Downloading ${commentary.name} for offline use…`,
        );

        try {
          const meta = await downloadCommentaryOffline(
            commentary,
            (progress) => {
              set((state) => ({
                downloadProgress: { ...state.downloadProgress, [key]: progress },
              }));
            },
            controller.signal,
          );

          set((state) => {
            const nextProgress = { ...state.downloadProgress };
            delete nextProgress[key];
            return {
              localCommentaryIds: state.localCommentaryIds.includes(id)
                ? state.localCommentaryIds
                : [...state.localCommentaryIds, id],
              downloadedCommentaries: {
                ...state.downloadedCommentaries,
                [id]: meta,
              },
              downloadProgress: nextProgress,
            };
          });
          toast.success(`${commentary.name} downloaded for offline use`);
        } catch (err) {
          if (err instanceof DownloadPausedError) {
            set((state) => {
              const existing = state.downloadProgress[key];
              if (!existing) return state;
              return {
                downloadProgress: {
                  ...state.downloadProgress,
                  [key]: { ...existing, paused: true },
                },
              };
            });
            return;
          }
          const isAbort = err instanceof DOMException && err.name === "AbortError";
          set((state) => {
            const nextProgress = { ...state.downloadProgress };
            delete nextProgress[key];
            return { downloadProgress: nextProgress };
          });
          if (isAbort) {
            toast.info(`${commentary.name} download cancelled`);
          } else {
            toast.error(`Failed to download ${commentary.name}`);
          }
        } finally {
          if (activeDownloads.get(key) === controller) {
            activeDownloads.delete(key);
          }
        }
      },

      removeCommentary: async (id) => {
        const key = `commentary:${id}`;
        activeDownloads.get(key)?.abort("cancel");
        activeDownloads.delete(key);

        const name =
          get().commentaries.find((c) => c.id === id)?.name ??
          get().downloadedCommentaries[id]?.name ??
          "Commentary";

        await removeCommentaryOffline(id);
        set((state) => {
          const nextMeta = { ...state.downloadedCommentaries };
          delete nextMeta[id];
          const nextProgress = { ...state.downloadProgress };
          delete nextProgress[key];
          return {
            localCommentaryIds: state.localCommentaryIds.filter((i) => i !== id),
            downloadedCommentaries: nextMeta,
            downloadProgress: nextProgress,
          };
        });
        toast.info(`${name} removed from device`);
      },

      isResourceLocal: (id) =>
        get().localResourceIds.includes(id) || get().localCommentaryIds.includes(id),
      downloadResource: async (id) => {
        const commentary = get().commentaries.find(
          (c) => c.id === id || c.resource_id === id,
        );
        if (commentary) {
          await get().downloadCommentary(commentary.id);
          return;
        }
        toast.info("Offline download is currently supported for Bible translations and commentaries");
      },
      removeResource: async (id) => {
        const commentary = get().commentaries.find(
          (c) => c.id === id || c.resource_id === id,
        );
        if (commentary) {
          await get().removeCommentary(commentary.id);
          return;
        }
        set((state) => ({
          localResourceIds: state.localResourceIds.filter((i) => i !== id),
        }));
      },
    }),
    {
      name: "berrie-resources",
      partialize: (state) => ({
        compareTranslationId: state.compareTranslationId,
      }),
    },
  ),
);

// Hydrate true downloaded IDs & metadata from IndexedDB on startup
void useResourcesStore.getState().hydrateOfflineDownloads();
