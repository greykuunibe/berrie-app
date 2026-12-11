import { supabase } from "./supabase";
import { LRUCache, dedupeInFlight } from "./cache";
import { tryLocalBooks, tryLocalChapters, tryLocalVerses } from "./bible.repository";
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

  return dedupeInFlight("bible:books", async () => {
    let query = supabase.from("books").select("*").order("book_order");
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      booksCache = data as Book[];
      return booksCache;
    }

    // Desktop offline fallback to seeded local SQLite
    const localBooks = await tryLocalBooks();
    if (localBooks) {
      booksCache = localBooks;
      return booksCache;
    }

    if (error) throw error;
    return [];
  });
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

  return dedupeInFlight("bible:translations", async () => {
    let query = supabase
      .from("translations")
      .select("*")
      .in("abbreviation", ALLOWED_TRANSLATIONS)
      .order("abbreviation");
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as Translation[];
    if (rows.length > 0) translationsCache = rows;
    return rows;
  });
}

export async function fetchChapters(bookId: number, signal?: AbortSignal): Promise<Chapter[]> {
  const cached = chaptersCache.get(bookId);
  if (cached) return cached;

  return dedupeInFlight(`bible:chapters:${bookId}`, async () => {
    const local = await tryLocalChapters(bookId);
    if (local) {
      chaptersCache.set(bookId, local);
      return local;
    }

    let query = supabase
      .from("chapters")
      .select("*")
      .eq("book_id", bookId)
      .order("number");
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as Chapter[];
    if (rows.length > 0) chaptersCache.set(bookId, rows);
    return rows;
  });
}

/**
 * Fetches chapters for multiple books in a single batched query (with pagination),
 * returning a Map<bookId, Chapter[]>. Eliminates N+1 chapter queries in cross-refs.
 */
export async function fetchChaptersBatch(
  bookIds: number[],
  signal?: AbortSignal,
): Promise<Map<number, Chapter[]>> {
  const uniqueIds = [...new Set(bookIds)];
  const result = new Map<number, Chapter[]>();
  const missing: number[] = [];

  for (const id of uniqueIds) {
    const cached = chaptersCache.get(id);
    if (cached) result.set(id, cached);
    else missing.push(id);
  }

  if (missing.length === 0) return result;

  const grouped = new Map<number, Chapter[]>();
  let offset = 0;

  while (true) {
    let query = supabase
      .from("chapters")
      .select("*")
      .in("book_id", missing)
      .order("book_id")
      .order("number")
      .range(offset, offset + POSTGREST_PAGE_SIZE - 1);
    if (signal) query = query.abortSignal(signal);

    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as Chapter[];

    for (const ch of rows) {
      const list = grouped.get(ch.book_id);
      if (list) list.push(ch);
      else grouped.set(ch.book_id, [ch]);
    }

    if (rows.length < POSTGREST_PAGE_SIZE) break;
    offset += POSTGREST_PAGE_SIZE;
  }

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

  return dedupeInFlight(`bible:verses:${key}`, async () => {
    const local = await tryLocalVerses(chapterId, translationId);
    if (local) {
      verseCache.set(key, local);
      return local;
    }

    let query = supabase
      .from("verses")
      .select("*")
      .eq("chapter_id", chapterId)
      .eq("translation_id", translationId)
      .order("number");
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    const verses = (data ?? []) as Verse[];
    // Only cache non-empty results — an empty array could be a transient failure
    if (verses.length > 0) verseCache.set(key, verses);
    return verses;
  });
}

/**
 * Fetches verses for many chapters in bounded, range-paginated batches.
 * Replaces 150 concurrent HTTP requests (Psalms) with ~3-8 batched queries
 * while guaranteeing zero silent truncation from PostgREST's 1,000-row cap.
 */
export async function fetchVersesBatch(
  chapterIds: number[],
  translationId: number,
  signal?: AbortSignal,
): Promise<Map<number, Verse[]>> {
  const uniqueIds = [...new Set(chapterIds)];
  const result = new Map<number, Verse[]>();
  const missing: number[] = [];

  for (const chId of uniqueIds) {
    const cached = verseCache.get(`${translationId}:${chId}`);
    if (cached) result.set(chId, cached);
    else missing.push(chId);
  }

  if (missing.length === 0) return result;

  // Deduplicate identical batch requests (e.g. React StrictMode double-effects)
  const batchKey = `bible:versesBatch:${translationId}:${missing.join(",")}`;
  const fetched = await dedupeInFlight(batchKey, async () => {
    const grouped = new Map<number, Verse[]>();

    // Chunk chapter IDs so each request stays well within PostgREST payload/row limits
    const chunks: number[][] = [];
    for (let i = 0; i < missing.length; i += CHAPTER_BATCH_SIZE) {
      chunks.push(missing.slice(i, i + CHAPTER_BATCH_SIZE));
    }

    await Promise.all(
      chunks.map(async (chunk) => {
        let offset = 0;
        while (true) {
          if (signal?.aborted) return;
          let query = supabase
            .from("verses")
            .select("*")
            .eq("translation_id", translationId)
            .in("chapter_id", chunk)
            .order("chapter_id")
            .order("number")
            .range(offset, offset + POSTGREST_PAGE_SIZE - 1);
          if (signal) query = query.abortSignal(signal);

          const { data, error } = await query;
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
  });

  for (const chId of missing) {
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
  return dedupeInFlight(`bible:crossrefs:${bookId}:${chapter}:${minVotes}`, async () => {
    let query = supabase
      .from("cross_references")
      .select("*")
      .eq("from_book_id", bookId)
      .eq("from_chapter", chapter)
      .gte("votes", minVotes)
      .order("from_verse")
      .order("votes", { ascending: false });
    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as CrossReference[];
  });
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
