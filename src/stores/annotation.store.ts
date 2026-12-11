import { create } from "zustand";
import { supabase } from "@/lib/supabase";
import {
  getSessionUserId,
  fetchAnnotationsForBook,
  fetchAnnotationsForChapter,
  replaceHighlightRange,
  insertNote,
  deleteNotes,
} from "@/lib/annotation.service";
import { toast } from "@/lib/toast";
import type { HighlightColor } from "@components/bible";

// ── Runtime types ─────────────────────────────────────────────────────────────

export interface StoredHighlight {
  clientId?: string;
  dbId?: string;
  fromVerse: number;
  fromOffset: number;
  toVerse: number;
  toOffset: number;
  color: HighlightColor;
}

export interface StoredNote {
  clientId?: string;
  dbId?: string;
  start: number;
  end: number;
  text: string;
}

// ── Key helpers ───────────────────────────────────────────────────────────────

export function verseKey(bookId: number, chapter: number, verse: number) {
  return `${bookId}:${chapter}:${verse}`;
}

export function chapterKey(bookId: number, chapter: number) {
  return `${bookId}:${chapter}`;
}

function makeClientId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// ── Overlap detection (scalar projection across verse+offset space) ────────────

function toScalar(verse: number, offset: number) {
  return verse * 1_000_000 + offset;
}

function overlaps(
  a: StoredHighlight,
  b: { fromVerse: number; fromOffset: number; toVerse: number; toOffset: number },
): boolean {
  return (
    toScalar(a.fromVerse, a.fromOffset) < toScalar(b.toVerse, b.toOffset) &&
    toScalar(a.toVerse, a.toOffset) > toScalar(b.fromVerse, b.fromOffset)
  );
}

// ── Per-chapter write serializer (prevents concurrent highlight split races) ──

const _chapterWriteQueues = new Map<string, Promise<void>>();

function enqueueChapterWrite(key: string, task: () => Promise<void>): Promise<void> {
  const prev = _chapterWriteQueues.get(key) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  _chapterWriteQueues.set(key, next);
  return next.finally(() => {
    if (_chapterWriteQueues.get(key) === next) {
      _chapterWriteQueues.delete(key);
    }
  });
}

// ── Tracking loaded scopes (reset automatically on auth user changes) ─────────

const _loadedBooks = new Set<number>();
const _loadedChapters = new Set<string>();
let _activeUserId: string | null | undefined = undefined;

// ── Store ─────────────────────────────────────────────────────────────────────

interface AnnotationStore {
  /** highlights keyed by "bookId:chapter" → StoredHighlight[] */
  highlights: Record<string, StoredHighlight[]>;
  /** notes keyed by "bookId:chapter:verse" → StoredNote[] */
  notes: Record<string, StoredNote[]>;
  /** chapter-indexed notes keyed by "bookId:chapter" → Record<verseNum, StoredNote[]> for O(1) per-chapter subscription */
  notesByChapter: Record<string, Record<number, StoredNote[]>>;

  loadBook: (bookId: number) => Promise<void>;
  loadChapter: (bookId: number, chapterNumber: number) => Promise<void>;
  reset: () => void;

  addHighlight: (
    bookId: number,
    chapter: number,
    fromVerse: number,
    fromOffset: number,
    toVerse: number,
    toOffset: number,
    color: HighlightColor,
  ) => Promise<void>;

  removeHighlight: (
    bookId: number,
    chapter: number,
    fromVerse: number,
    fromOffset: number,
    toVerse: number,
    toOffset: number,
  ) => Promise<void>;

  addNote: (
    bookId: number,
    chapter: number,
    verse: number,
    start: number,
    end: number,
    text: string,
  ) => Promise<void>;
}

export const useAnnotationStore = create<AnnotationStore>()((set, get) => ({
  highlights: {},
  notes: {},
  notesByChapter: {},

  reset: () => {
    _loadedBooks.clear();
    _loadedChapters.clear();
    _chapterWriteQueues.clear();
    set({ highlights: {}, notes: {}, notesByChapter: {} });
  },

  loadBook: async (bookId) => {
    if (_loadedBooks.has(bookId)) return;
    const userId = await getSessionUserId();
    if (!userId) return;

    const { highlights, notes } = await fetchAnnotationsForBook(bookId);

    // Discard if user signed out or switched mid-flight
    if (_activeUserId !== undefined && _activeUserId !== userId) return;

    const hlByChapter: Record<string, StoredHighlight[]> = {};
    for (const h of highlights) {
      const ck = chapterKey(bookId, h.chapter_num);
      (hlByChapter[ck] ??= []).push({
        dbId: h.id,
        fromVerse: h.from_verse_num,
        fromOffset: h.from_off,
        toVerse: h.to_verse_num,
        toOffset: h.to_off,
        color: h.color as HighlightColor,
      });
    }

    const noteByVerse: Record<string, StoredNote[]> = {};
    const notesByChapter: Record<string, Record<number, StoredNote[]>> = {};
    for (const n of notes) {
      const vk = verseKey(bookId, n.chapter_num, n.verse_num);
      const ck = chapterKey(bookId, n.chapter_num);
      const stored: StoredNote = {
        dbId: n.id,
        start: n.start_off,
        end: n.end_off,
        text: n.content,
      };
      (noteByVerse[vk] ??= []).push(stored);
      ((notesByChapter[ck] ??= {})[n.verse_num] ??= []).push(stored);
    }

    // Mark loaded ONLY after the fetch succeeds (transient errors can retry)
    _loadedBooks.add(bookId);

    set((state) => ({
      highlights: { ...state.highlights, ...hlByChapter },
      notes: { ...state.notes, ...noteByVerse },
      notesByChapter: { ...state.notesByChapter, ...notesByChapter },
    }));
  },

  loadChapter: async (bookId, chapterNumber) => {
    const key = chapterKey(bookId, chapterNumber);
    if (_loadedBooks.has(bookId) || _loadedChapters.has(key)) return;
    const userId = await getSessionUserId();
    if (!userId) return;

    const { highlights, notes } = await fetchAnnotationsForChapter(bookId, chapterNumber);
    if (_activeUserId !== undefined && _activeUserId !== userId) return;

    const hlList: StoredHighlight[] = highlights.map((h) => ({
      dbId: h.id,
      fromVerse: h.from_verse_num,
      fromOffset: h.from_off,
      toVerse: h.to_verse_num,
      toOffset: h.to_off,
      color: h.color as HighlightColor,
    }));

    const noteMap: Record<string, StoredNote[]> = {};
    const chapterNotes: Record<number, StoredNote[]> = {};
    for (const n of notes) {
      const vk = verseKey(bookId, n.chapter_num, n.verse_num);
      const stored: StoredNote = {
        dbId: n.id,
        start: n.start_off,
        end: n.end_off,
        text: n.content,
      };
      (noteMap[vk] ??= []).push(stored);
      (chapterNotes[n.verse_num] ??= []).push(stored);
    }

    // Mark loaded ONLY after success
    _loadedChapters.add(key);

    set((state) => ({
      highlights: { ...state.highlights, [key]: hlList },
      notes: { ...state.notes, ...noteMap },
      notesByChapter: { ...state.notesByChapter, [key]: chapterNotes },
    }));
  },

  addHighlight: async (bookId, chapter, fromVerse, fromOffset, toVerse, toOffset, color) => {
    const k = chapterKey(bookId, chapter);

    return enqueueChapterWrite(k, async () => {
      const newRange = { fromVerse, fromOffset, toVerse, toOffset };
      const previous = get().highlights[k] ?? [];
      const overlapping = previous.filter((h) => overlaps(h, newRange));

      const tails: StoredHighlight[] = [];
      for (const h of overlapping) {
        if (toScalar(h.fromVerse, h.fromOffset) < toScalar(fromVerse, fromOffset)) {
          tails.push({
            clientId: makeClientId(),
            fromVerse: h.fromVerse,
            fromOffset: h.fromOffset,
            toVerse: fromVerse,
            toOffset: fromOffset,
            color: h.color,
          });
        }
        if (toScalar(h.toVerse, h.toOffset) > toScalar(toVerse, toOffset)) {
          tails.push({
            clientId: makeClientId(),
            fromVerse: toVerse,
            fromOffset: toOffset,
            toVerse: h.toVerse,
            toOffset: h.toOffset,
            color: h.color,
          });
        }
      }

      const newHighlight: StoredHighlight = {
        clientId: makeClientId(),
        fromVerse,
        fromOffset,
        toVerse,
        toOffset,
        color,
      };

      const toInsert = [...tails, newHighlight];
      const kept = previous.filter((h) => !overlaps(h, newRange));

      // Optimistic update
      set((state) => ({
        highlights: { ...state.highlights, [k]: [...kept, ...toInsert] },
      }));

      try {
        const deleteIds = overlapping.map((h) => h.dbId).filter((id): id is string => Boolean(id));
        const savedRows = await replaceHighlightRange({
          deleteIds,
          inserts: toInsert.map((item) => ({
            book_id: bookId,
            chapter_num: chapter,
            from_verse_num: item.fromVerse,
            from_off: item.fromOffset,
            to_verse_num: item.toVerse,
            to_off: item.toOffset,
            color: item.color,
          })),
        });

        // Reconcile server-assigned DB IDs cleanly using our clientIds
        if (savedRows.length === toInsert.length) {
          const idByClient = new Map<string, string>();
          toInsert.forEach((item, idx) => {
            if (item.clientId && savedRows[idx]) {
              idByClient.set(item.clientId, savedRows[idx].id);
            }
          });

          set((state) => ({
            highlights: {
              ...state.highlights,
              [k]: (state.highlights[k] ?? []).map((h) =>
                h.clientId && idByClient.has(h.clientId)
                  ? { ...h, dbId: idByClient.get(h.clientId) }
                  : h,
              ),
            },
          }));
        }
      } catch (err) {
        console.error("[annotation] addHighlight failed:", err);
        // Roll back optimistic state on persistence failure
        set((state) => ({
          highlights: { ...state.highlights, [k]: previous },
        }));
        toast.error("Failed to save highlight");
      }
    });
  },

  removeHighlight: async (bookId, chapter, fromVerse, fromOffset, toVerse, toOffset) => {
    const k = chapterKey(bookId, chapter);

    return enqueueChapterWrite(k, async () => {
      const newRange = { fromVerse, fromOffset, toVerse, toOffset };
      const previous = get().highlights[k] ?? [];
      const overlapping = previous.filter((h) => overlaps(h, newRange));
      if (overlapping.length === 0) return;

      const tails: StoredHighlight[] = [];
      for (const h of overlapping) {
        if (toScalar(h.fromVerse, h.fromOffset) < toScalar(fromVerse, fromOffset)) {
          tails.push({
            clientId: makeClientId(),
            fromVerse: h.fromVerse,
            fromOffset: h.fromOffset,
            toVerse: fromVerse,
            toOffset: fromOffset,
            color: h.color,
          });
        }
        if (toScalar(h.toVerse, h.toOffset) > toScalar(toVerse, toOffset)) {
          tails.push({
            clientId: makeClientId(),
            fromVerse: toVerse,
            fromOffset: toOffset,
            toVerse: h.toVerse,
            toOffset: h.toOffset,
            color: h.color,
          });
        }
      }

      const kept = previous.filter((h) => !overlaps(h, newRange));

      // Optimistic update
      set((state) => ({
        highlights: { ...state.highlights, [k]: [...kept, ...tails] },
      }));

      try {
        const deleteIds = overlapping.map((h) => h.dbId).filter((id): id is string => Boolean(id));
        const savedRows = await replaceHighlightRange({
          deleteIds,
          inserts: tails.map((item) => ({
            book_id: bookId,
            chapter_num: chapter,
            from_verse_num: item.fromVerse,
            from_off: item.fromOffset,
            to_verse_num: item.toVerse,
            to_off: item.toOffset,
            color: item.color,
          })),
        });

        if (savedRows.length === tails.length) {
          const idByClient = new Map<string, string>();
          tails.forEach((item, idx) => {
            if (item.clientId && savedRows[idx]) {
              idByClient.set(item.clientId, savedRows[idx].id);
            }
          });
          set((state) => ({
            highlights: {
              ...state.highlights,
              [k]: (state.highlights[k] ?? []).map((h) =>
                h.clientId && idByClient.has(h.clientId)
                  ? { ...h, dbId: idByClient.get(h.clientId) }
                  : h,
              ),
            },
          }));
        }
      } catch (err) {
        console.error("[annotation] removeHighlight failed:", err);
        set((state) => ({
          highlights: { ...state.highlights, [k]: previous },
        }));
        toast.error("Failed to remove highlight");
      }
    });
  },

  addNote: async (bookId, chapter, verse, start, end, text) => {
    const vk = verseKey(bookId, chapter, verse);
    const ck = chapterKey(bookId, chapter);
    const previousVerseNotes = get().notes[vk] ?? [];
    const overlapped = previousVerseNotes.filter((n) => !(n.end <= start || n.start >= end));
    const kept = previousVerseNotes.filter((n) => n.end <= start || n.start >= end);

    const clientId = makeClientId();
    const optimisticNote: StoredNote = { clientId, start, end, text };
    const nextVerseNotes = [...kept, optimisticNote];

    // Optimistic update (both verse-keyed and chapter-keyed indices)
    set((state) => ({
      notes: { ...state.notes, [vk]: nextVerseNotes },
      notesByChapter: {
        ...state.notesByChapter,
        [ck]: { ...(state.notesByChapter[ck] ?? {}), [verse]: nextVerseNotes },
      },
    }));

    try {
      const overlappedIds = overlapped
        .map((n) => n.dbId)
        .filter((id): id is string => Boolean(id));

      // Persist removal of overwritten notes so they never resurrect on reload
      if (overlappedIds.length > 0) {
        await deleteNotes(overlappedIds);
      }

      const saved = await insertNote(bookId, chapter, verse, start, end, text);
      if (saved) {
        set((state) => {
          const reconciled = (state.notes[vk] ?? []).map((n) =>
            n.clientId === clientId ? { ...n, dbId: saved.id } : n,
          );
          return {
            notes: { ...state.notes, [vk]: reconciled },
            notesByChapter: {
              ...state.notesByChapter,
              [ck]: { ...(state.notesByChapter[ck] ?? {}), [verse]: reconciled },
            },
          };
        });
      }
    } catch (err) {
      console.error("[annotation] addNote failed:", err);
      // Roll back optimistic state
      set((state) => ({
        notes: { ...state.notes, [vk]: previousVerseNotes },
        notesByChapter: {
          ...state.notesByChapter,
          [ck]: { ...(state.notesByChapter[ck] ?? {}), [verse]: previousVerseNotes },
        },
      }));
      toast.error("Failed to save note");
    }
  },
}));

// Reset cached annotations whenever the authenticated user signs out or switches accounts
supabase.auth.onAuthStateChange((event, session) => {
  const nextUserId = session?.user?.id ?? null;
  if (event === "SIGNED_OUT" || (_activeUserId !== undefined && _activeUserId !== nextUserId)) {
    useAnnotationStore.getState().reset();
  }
  _activeUserId = nextUserId;
});
