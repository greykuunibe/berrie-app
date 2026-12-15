import { isTauri } from "@tauri-apps/api/core";
import { supabase } from "./supabase";
import { LRUCache, dedupeInFlight } from "./cache";
import { tryLocalBooks, tryLocalChapters, tryLocalVerses } from "./bible.repository";
import {
  getOfflineBookChapters,
  getOfflineBooks,
  getOfflineChapterVerses,
} from "./offline.service";
import type { Book, Chapter, Translation, Verse, CrossReference } from "@/types";

// ── Bounded session caches ────────────────────────────────────────────────────
// Keyed with translationId so switching translations never requires wiping caches.
const verseCache = new LRUCache<string, Verse[]>(600);
const chaptersCache = new LRUCache<number, Chapter[]>(100);
let booksCache: Book[] | null = null;
let translationsCache: Translation[] | null = null;

// PostgREST default max_rows is 1,000. Batching chapters in groups of 20 and
// paginating ranges guarantees zero silent truncation on large books (e.g. Psalms).
const CHAPTER_BATCH_SIZE = 20;
const POSTGREST_PAGE_SIZE = 1000;

export function getCachedVerses(chapterId: number, translationId: number): Verse[] | undefined {
  return verseCache.get(`${translationId}:${chapterId}`);
}

export function clearVerseCache() {
  verseCache.clear();
}

export function clearBibleCaches() {
  verseCache.clear();
  chaptersCache.clear();
  booksCache = null;
  translationsCache = null;
}

export async function fetchBooks(signal?: AbortSignal): Promise<Book[]> {
  if (booksCache) return booksCache;

  return dedupeInFlight(
    "bible:books",
    async (sharedSignal) => {
      let remoteError: unknown;
      try {
        const { data, error } = await supabase
          .from("books")
          .select("*")
          .order("book_order")
          .abortSignal(sharedSignal);
        if (!error && data && data.length > 0) {
          booksCache = data as Book[];
          return booksCache;
        }
        remoteError = error;
      } catch (error) {
        remoteError = error;
      }

      // Desktop SQLite or web IndexedDB offline fallback
      const localBooks = (await tryLocalBooks()) ?? (await getOfflineBooks());
      if (localBooks) {
        booksCache = localBooks;
        return booksCache;
      }

      if (remoteError) throw remoteError;
      return [];
    },
    signal,
  );
}

export async function fetchBooksByTestament(
  testament: "OT" | "NT",
  signal?: AbortSignal,
): Promise<Book[]> {
  if (booksCache) {
    return booksCache.filter((b) => b.testament === testament);
  }
  let query = supabase
    .from("books")
    .select("*")
    .eq("testament", testament)
    .order("book_order");
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Book[];
}

const ALLOWED_TRANSLATIONS = ["KJV", "BSB", "HebModern", "LEB", "CPDV"];

export async function fetchTranslations(signal?: AbortSignal): Promise<Translation[]> {
  if (translationsCache) return translationsCache;

  return dedupeInFlight(
    "bible:translations",
    async (sharedSignal) => {
      const { data, error } = await supabase
        .from("translations")
        .select("*")
        .in("abbreviation", ALLOWED_TRANSLATIONS)
        .order("abbreviation")
        .abortSignal(sharedSignal);
      if (error) throw error;
      const rows = (data ?? []) as Translation[];
      if (rows.length > 0) translationsCache = rows;
      return rows;
    },
    signal,
  );
}

export async function fetchChapters(bookId: number, signal?: AbortSignal): Promise<Chapter[]> {
  const cached = chaptersCache.get(bookId);
  if (cached) return cached;

  return dedupeInFlight(
    `bible:chapters:${bookId}`,
    async (sharedSignal) => {
      const local = (await tryLocalChapters(bookId)) ?? (await getOfflineBookChapters(bookId));
      if (local) {
        chaptersCache.set(bookId, local);
        return local;
      }

      const { data, error } = await supabase
        .from("chapters")
        .select("*")
        .eq("book_id", bookId)
        .order("number")
        .abortSignal(sharedSignal);
      if (error) throw error;
      const rows = (data ?? []) as Chapter[];
      if (rows.length > 0) chaptersCache.set(bookId, rows);
      return rows;
    },
    signal,
  );
}

/**
 * Fetches chapters for multiple books in a single batched query (with pagination),
 * returning a Map<bookId, Chapter[]>. Eliminates N+1 chapter queries in cross-refs.
 */
export async function fetchChaptersBatch(
  bookIds: number[],
  signal?: AbortSignal,
): Promise<Map<number, Chapter[]>> {
  const uniqueIds = [...new Set(bookIds)].sort((a, b) => a - b);
  const result = new Map<number, Chapter[]>();
  const missing: number[] = [];

  for (const id of uniqueIds) {
    const cached = chaptersCache.get(id);
    if (cached) result.set(id, cached);
    else missing.push(id);
  }

  if (missing.length === 0) return result;

  const grouped = await dedupeInFlight(
    `bible:chaptersBatch:${missing.join(",")}`,
    async (sharedSignal) => {
      const map = new Map<number, Chapter[]>();
      let offset = 0;

      while (true) {
        if (sharedSignal.aborted) break;
        const { data, error } = await supabase
          .from("chapters")
          .select("*")
          .in("book_id", missing)
          .order("book_id")
          .order("number")
          .range(offset, offset + POSTGREST_PAGE_SIZE - 1)
          .abortSignal(sharedSignal);
        if (error) throw error;
        const rows = (data ?? []) as Chapter[];

        for (const ch of rows) {
          const list = map.get(ch.book_id);
          if (list) list.push(ch);
          else map.set(ch.book_id, [ch]);
        }

        if (rows.length < POSTGREST_PAGE_SIZE) break;
        offset += POSTGREST_PAGE_SIZE;
      }

      return map;
    },
    signal,
  );

  for (const [bookId, chaps] of grouped) {
    chaptersCache.set(bookId, chaps);
    result.set(bookId, chaps);
  }

  return result;
}

export async function fetchVerses(
  chapterId: number,
  translationId: number,
  signal?: AbortSignal,
): Promise<Verse[]> {
  const key = `${translationId}:${chapterId}`;
  const cached = verseCache.get(key);
  if (cached) return cached;

  return dedupeInFlight(
    `bible:verses:${key}`,
    async (sharedSignal) => {
      const local =
        (await tryLocalVerses(chapterId, translationId)) ??
        (await getOfflineChapterVerses(chapterId, translationId));
      if (local && local.length > 0) {
        verseCache.set(key, local);
        return local;
      }

      const { data, error } = await supabase
        .from("verses")
        .select("*")
        .eq("chapter_id", chapterId)
        .eq("translation_id", translationId)
        .order("number")
        .abortSignal(sharedSignal);
      if (error) throw error;
      const verses = (data ?? []) as Verse[];
      // Only cache non-empty results — an empty array could be a transient failure
      if (verses.length > 0) verseCache.set(key, verses);
      return verses;
    },
    signal,
  );
}

/**
 * Fetches verses for many chapters in bounded, range-paginated batches.
 * Checks local offline storage (SQLite on desktop, IndexedDB on all platforms)
 * first, then fetches remaining chapters from Supabase in 20-chapter paginated chunks.
 */
export async function fetchVersesBatch(
  chapterIds: number[],
  translationId: number,
  signal?: AbortSignal,
): Promise<Map<number, Verse[]>> {
  const uniqueIds = [...new Set(chapterIds)].sort((a, b) => a - b);
  const result = new Map<number, Verse[]>();
  const missing: number[] = [];

  for (const chId of uniqueIds) {
    const cached = verseCache.get(`${translationId}:${chId}`);
    if (cached) result.set(chId, cached);
    else missing.push(chId);
  }

  if (missing.length === 0) return result;

  // Check local offline storage (Tauri SQLite + IndexedDB) before hitting Supabase
  const stillMissing: number[] = [];
  const localChecks = await Promise.all(
    missing.map(async (chId) => {
      const sqlVerses = isTauri() ? await tryLocalVerses(chId, translationId) : null;
      const verses =
        sqlVerses && sqlVerses.length > 0
          ? sqlVerses
          : await getOfflineChapterVerses(chId, translationId);
      return { chId, verses };
    }),
  );
  for (const { chId, verses } of localChecks) {
    if (verses && verses.length > 0) {
      verseCache.set(`${translationId}:${chId}`, verses);
      result.set(chId, verses);
    } else {
      stillMissing.push(chId);
    }
  }
  const remoteMissing = stillMissing;

  if (remoteMissing.length === 0) return result;

  const batchKey = `bible:versesBatch:${translationId}:${remoteMissing.join(",")}`;
  const fetched = await dedupeInFlight(
    batchKey,
    async (sharedSignal) => {
      const grouped = new Map<number, Verse[]>();

      const chunks: number[][] = [];
      for (let i = 0; i < remoteMissing.length; i += CHAPTER_BATCH_SIZE) {
        chunks.push(remoteMissing.slice(i, i + CHAPTER_BATCH_SIZE));
      }

      await Promise.all(
        chunks.map(async (chunk) => {
          let offset = 0;
          while (true) {
            if (sharedSignal.aborted) return;
            const { data, error } = await supabase
              .from("verses")
              .select("*")
              .eq("translation_id", translationId)
              .in("chapter_id", chunk)
              .order("chapter_id")
              .order("number")
              .range(offset, offset + POSTGREST_PAGE_SIZE - 1)
              .abortSignal(sharedSignal);
            if (error) throw error;
            const rows = (data ?? []) as Verse[];

            for (const v of rows) {
              const list = grouped.get(v.chapter_id);
              if (list) list.push(v);
              else grouped.set(v.chapter_id, [v]);
            }

            if (rows.length < POSTGREST_PAGE_SIZE) break;
            offset += POSTGREST_PAGE_SIZE;
          }
        }),
      );

      return grouped;
    },
    signal,
  );

  for (const chId of remoteMissing) {
    const verses = fetched.get(chId) ?? [];
    if (verses.length > 0) {
      verseCache.set(`${translationId}:${chId}`, verses);
    }
    result.set(chId, verses);
  }

  return result;
}

export async function fetchBookVerses(
  chapters: Chapter[],
  translationId: number,
  signal?: AbortSignal,
): Promise<Array<{ chapter: Chapter; verses: Verse[] }>> {
  const ordered = [...chapters].sort((a, b) => a.number - b.number);
  const byChapterId = await fetchVersesBatch(
    ordered.map((c) => c.id),
    translationId,
    signal,
  );
  return ordered.map((chapter) => ({
    chapter,
    verses: byChapterId.get(chapter.id) ?? [],
  }));
}

export async function fetchVersesByRef(
  bookId: number,
  chapterNumber: number,
  translationId: number,
  signal?: AbortSignal,
): Promise<Verse[]> {
  const chapters = await fetchChapters(bookId, signal);
  const chapter = chapters.find((c) => c.number === chapterNumber);
  if (!chapter) return [];
  return fetchVerses(chapter.id, translationId, signal);
}

export async function fetchCrossReferencesForChapter(
  bookId: number,
  chapter: number,
  minVotes = 3,
  signal?: AbortSignal,
): Promise<CrossReference[]> {
  return dedupeInFlight(
    `bible:crossrefs:${bookId}:${chapter}:${minVotes}`,
    async (sharedSignal) => {
      const { data, error } = await supabase
        .from("cross_references")
        .select("*")
        .eq("from_book_id", bookId)
        .eq("from_chapter", chapter)
        .gte("votes", minVotes)
        .order("from_verse")
        .order("votes", { ascending: false })
        .abortSignal(sharedSignal);
      if (error) throw error;
      return (data ?? []) as CrossReference[];
    },
    signal,
  );
}

export async function fetchCrossReferences(
  bookId: number,
  chapter: number,
  verse: number,
  minVotes = 5,
  signal?: AbortSignal,
): Promise<CrossReference[]> {
  let query = supabase
    .from("cross_references")
    .select("*")
    .eq("from_book_id", bookId)
    .eq("from_chapter", chapter)
    .eq("from_verse", verse)
    .gte("votes", minVotes)
    .order("votes", { ascending: false });
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CrossReference[];
}
