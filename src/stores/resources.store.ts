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
} from "@/lib/bible.service";
import { LRUCache } from "@/lib/cache";
import { useBibleStore } from "@/stores/bible.store";
import { toast } from "@/lib/toast";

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
 * Uses server-joined RPC when available, otherwise performs 3 batched queries
 * (cross_references + chapters batch + verses batch) instead of 60+ N+1 HTTP calls.
 */
async function fetchCrossRefBundle(
  bookId: number,
  chapterNum: number,
  translationId: number | undefined,
): Promise<CrossRefBundle> {
  const key = crossRefCacheKey(translationId, bookId, chapterNum);
  const cached = crossRefLRU.get(key);
  if (cached) return cached;

  // 1. Prefer single server-joined RPC if deployed on Supabase
  if (translationId) {
    const rpcRows = await tryFetchCrossRefsWithTextRpc(bookId, chapterNum, translationId);
    if (rpcRows) {
      const refs: CrossReference[] = [];
      const verseTexts: Record<string, string> = {};
      for (const row of rpcRows) {
        const { target_verse_text, ...ref } = row;
        refs.push(ref);
        if (target_verse_text) {
          verseTexts[`${ref.to_book_id}:${ref.to_chapter}:${ref.to_verse_start}`] = target_verse_text;
        }
      }
      const bundle = { refs, verseTexts };
      crossRefLRU.set(key, bundle);
      return bundle;
    }
  }

  // 2. Fallback: 1 cross-refs query + 1 batched chapters query + batched verses query
  const refs = await fetchCrossReferencesForChapter(bookId, chapterNum);
  const verseTexts: Record<string, string> = {};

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

    if (targetChapterMap.size > 0) {
      const versesByChapter = await fetchVersesBatch(
        [...targetChapterMap.keys()],
        translationId,
      );
      for (const [chId, meta] of targetChapterMap) {
        const verses = versesByChapter.get(chId) ?? [];
        for (const v of verses) {
          verseTexts[`${meta.bookId}:${meta.chapterNum}:${v.number}`] = v.text;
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
  /** Monotonic counter incremented on user commentary scroll or verse-range click */
  commentaryScrollSeq: number;
  /** Whether the latest commentary sync request came from scrolling or an explicit verse-pill click */
  commentaryScrollSource: "scroll" | "click";
  setActiveCommentaryVerseRanges: (
    ranges: { from: number; to: number }[],
    chapterId?: number | null,
    trigger?: "init" | "scroll" | "click",
  ) => void;
  compareTranslationId: number | null;
  setCompareTranslationId: (id: number | null) => void;
  isLoading: boolean;
  isLoadingResources: boolean;
  error: string | null;

  /** IDs of translations marked for local storage */
  localTranslationIds: number[];
  /** IDs of other resources (commentaries, lexicons…) marked for local storage */
  localResourceIds: number[];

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

  isTranslationLocal: (id: number) => boolean;
  downloadTranslation: (id: number) => void;
  removeTranslation: (id: number) => void;

  isResourceLocal: (id: number) => boolean;
  downloadResource: (id: number) => void;
  removeResource: (id: number) => void;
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
      commentaryScrollSource: "scroll",
      setActiveCommentaryVerseRanges: (ranges, chapterId = null, trigger = "init") =>
        set((s) => ({
          activeCommentaryVerseRanges: ranges,
          activeCommentaryChapterId: ranges.length > 0 ? chapterId : null,
          commentaryScrollSeq: trigger !== "init" ? s.commentaryScrollSeq + 1 : s.commentaryScrollSeq,
          commentaryScrollSource: trigger === "click" ? "click" : "scroll",
        })),
      compareTranslationId: null,
      setCompareTranslationId: (id) => set({ compareTranslationId: id }),
      isLoading: false,
      isLoadingResources: false,
      error: null,
      localTranslationIds: [],
      localResourceIds: [],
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

      isTranslationLocal: (id) => get().localTranslationIds.includes(id),
      downloadTranslation: (id) => {
        const translations = useBibleStore.getState().translations;
        const name = translations.find((t) => t.id === id)?.abbreviation ?? "Translation";
        set((state) => ({
          localTranslationIds: state.localTranslationIds.includes(id)
            ? state.localTranslationIds
            : [...state.localTranslationIds, id],
        }));
        toast.success(`${name} saved for offline queue`);
      },
      removeTranslation: (id) => {
        const translations = useBibleStore.getState().translations;
        const name = translations.find((t) => t.id === id)?.abbreviation ?? "Translation";
        set((state) => ({
          localTranslationIds: state.localTranslationIds.filter((i) => i !== id),
        }));
        toast.info(`${name} removed from device`);
      },

      isResourceLocal: (id) => get().localResourceIds.includes(id),
      downloadResource: (id) => {
        const { resources } = get();
        const name = resources.find((r) => r.id === id)?.name ?? "Resource";
        set((state) => ({
          localResourceIds: state.localResourceIds.includes(id)
            ? state.localResourceIds
            : [...state.localResourceIds, id],
        }));
        toast.success(`${name} saved for offline queue`);
      },
      removeResource: (id) => {
        const { resources } = get();
        const name = resources.find((r) => r.id === id)?.name ?? "Resource";
        set((state) => ({
          localResourceIds: state.localResourceIds.filter((i) => i !== id),
        }));
        toast.info(`${name} removed from device`);
      },
    }),
    {
      name: "berrie-resources",
      partialize: (state) => ({
        localTranslationIds: state.localTranslationIds,
        localResourceIds: state.localResourceIds,
        compareTranslationId: state.compareTranslationId,
      }),
    },
  ),
);
