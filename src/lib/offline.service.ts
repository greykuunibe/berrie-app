import { supabase } from "./supabase";
import {
  offlineDb,
  type OfflineChapterCommentaryRow,
  type OfflineChapterVersesRow,
  type OfflineCommentaryMeta,
  type OfflineTranslationMeta,
} from "./offline.db";
import {
  saveChaptersLocal,
  saveTranslationLocal,
  saveVersesBatchLocal,
  deleteTranslationLocal,
} from "./bible.repository";
import type { Book, Chapter, Commentary, CommentaryEntry, Translation, Verse } from "@/types";

export interface DownloadProgress {
  key: string;
  label: string;
  phase: "preparing" | "downloading" | "saving";
  completed: number;
  total: number;
  percent: number;
  paused?: boolean;
}

export class DownloadPausedError extends Error {
  constructor() {
    super("Download paused");
    this.name = "DownloadPausedError";
  }
}

interface PausedCommentarySnapshot {
  offset: number;
  fetched: number;
  totalEstimate: number;
  byChapter: Map<number, CommentaryEntry[]>;
}

const pausedCommentaryCache = new Map<number, PausedCommentarySnapshot>();

export interface StorageBreakdown {
  translations: OfflineTranslationMeta[];
  commentaries: OfflineCommentaryMeta[];
  translationsBytes: number;
  commentariesBytes: number;
  notesLocalStorageBytes: number;
  otherLocalStorageBytes: number;
  totalAppBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
}

const POSTGREST_PAGE_SIZE = 1000;
const CHAPTER_DOWNLOAD_BATCH = 25;

function isPauseAbort(signal?: AbortSignal): boolean {
  return Boolean(signal?.aborted && signal.reason === "pause");
}

function estimateUtf8Bytes(value: unknown): number {
  try {
    const json = JSON.stringify(value);
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(json).length;
    }
    return json.length * 2;
  } catch {
    return 0;
  }
}

async function fetchAllBooksRemote(signal?: AbortSignal): Promise<Book[]> {
  let query = supabase.from("books").select("*").order("book_order");
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Book[];
}

async function fetchAllChaptersRemote(signal?: AbortSignal): Promise<Chapter[]> {
  const all: Chapter[] = [];
  let offset = 0;

  while (true) {
    if (signal?.aborted) {
      throw isPauseAbort(signal)
        ? new DownloadPausedError()
        : new DOMException("Download cancelled", "AbortError");
    }
    let query = supabase
      .from("chapters")
      .select("*")
      .order("book_id")
      .order("number")
      .range(offset, offset + POSTGREST_PAGE_SIZE - 1);
    if (signal) query = query.abortSignal(signal);

    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as Chapter[];
    all.push(...rows);
    if (rows.length < POSTGREST_PAGE_SIZE) break;
    offset += POSTGREST_PAGE_SIZE;
  }

  return all;
}

/**
 * Downloads (or resumes downloading) an entire Bible translation into persistent
 * offline storage (IndexedDB on all platforms + SQLite on Tauri desktop).
 * Aborting with reason `"pause"` preserves downloaded chapters for instant resume.
 */
export async function downloadTranslationOffline(
  translation: Translation,
  onProgress?: (progress: DownloadProgress) => void,
  signal?: AbortSignal,
): Promise<OfflineTranslationMeta> {
  const key = `translation:${translation.id}`;
  const emit = (
    phase: DownloadProgress["phase"],
    completed: number,
    total: number,
  ) => {
    const percent = total > 0 ? Math.min(99, Math.round((completed / total) * 100)) : 0;
    onProgress?.({
      key,
      label: translation.abbreviation,
      phase,
      completed,
      total,
      percent: phase === "saving" ? 99 : percent,
      paused: false,
    });
  };

  // Check if chapters were already partially saved before a pause
  const existingRows = await offlineDb.getChapterVersesByTranslation(translation.id);
  const downloadedChapterIds = new Set(existingRows.map((r) => r.chapter_id));

  if (existingRows.length === 0) {
    emit("preparing", 0, 1);
  }

  let books = await offlineDb.getBooks();
  let chapters = await offlineDb.getAllChapters();

  if (books.length === 0 || chapters.length === 0) {
    try {
      const [remoteBooks, remoteChapters] = await Promise.all([
        fetchAllBooksRemote(signal),
        fetchAllChaptersRemote(signal),
      ]);
      books = remoteBooks;
      chapters = remoteChapters;
    } catch (err) {
      if (isPauseAbort(signal)) throw new DownloadPausedError();
      throw err;
    }

    if (signal?.aborted) {
      throw isPauseAbort(signal)
        ? new DownloadPausedError()
        : new DOMException("Download cancelled", "AbortError");
    }

    await Promise.all([
      offlineDb.saveBooks(books),
      offlineDb.saveChapters(chapters),
      saveTranslationLocal(translation, books),
      saveChaptersLocal(chapters),
    ]);
  } else {
    await saveTranslationLocal(translation, books);
  }

  if (chapters.length === 0) {
    throw new Error("No Bible chapters available to download");
  }

  const totalChapters = chapters.length;
  let totalVerses = existingRows.reduce((acc, r) => acc + r.verses.length, 0);
  let totalBytes = estimateUtf8Bytes(existingRows);
  let completedCount = downloadedChapterIds.size;

  const remainingChapters = chapters.filter((c) => !downloadedChapterIds.has(c.id));

  if (completedCount > 0) {
    emit("downloading", completedCount, totalChapters);
  }

  // Fetch & persist remaining verses in chapter batches
  for (let i = 0; i < remainingChapters.length; i += CHAPTER_DOWNLOAD_BATCH) {
    if (signal?.aborted) {
      if (isPauseAbort(signal)) throw new DownloadPausedError();
      await offlineDb.deleteTranslationVerses(translation.id).catch(() => {});
      await deleteTranslationLocal(translation.id).catch(() => {});
      throw new DOMException("Download cancelled", "AbortError");
    }

    const batchChapters = remainingChapters.slice(i, i + CHAPTER_DOWNLOAD_BATCH);
    const batchIds = batchChapters.map((c) => c.id);
    const grouped = new Map<number, Verse[]>();
    const flatBatchVerses: Verse[] = [];

    let offset = 0;
    while (true) {
      if (signal?.aborted) {
        if (isPauseAbort(signal)) throw new DownloadPausedError();
        await offlineDb.deleteTranslationVerses(translation.id).catch(() => {});
        await deleteTranslationLocal(translation.id).catch(() => {});
        throw new DOMException("Download cancelled", "AbortError");
      }

      let query = supabase
        .from("verses")
        .select("*")
        .eq("translation_id", translation.id)
        .in("chapter_id", batchIds)
        .order("chapter_id")
        .order("number")
        .range(offset, offset + POSTGREST_PAGE_SIZE - 1);
      if (signal) query = query.abortSignal(signal);

      const { data, error } = await query;
      if (error) {
        if (isPauseAbort(signal)) throw new DownloadPausedError();
        await offlineDb.deleteTranslationVerses(translation.id).catch(() => {});
        await deleteTranslationLocal(translation.id).catch(() => {});
        throw error;
      }

      const rows = (data ?? []) as Verse[];
      for (const v of rows) {
        flatBatchVerses.push(v);
        const list = grouped.get(v.chapter_id);
        if (list) list.push(v);
        else grouped.set(v.chapter_id, [v]);
      }

      if (rows.length < POSTGREST_PAGE_SIZE) break;
      offset += POSTGREST_PAGE_SIZE;
    }

    const idbRows: OfflineChapterVersesRow[] = [];
    for (const [chapterId, verses] of grouped) {
      verses.sort((a, b) => a.number - b.number);
      const row: OfflineChapterVersesRow = {
        key: `${translation.id}:${chapterId}`,
        translation_id: translation.id,
        chapter_id: chapterId,
        verses,
      };
      idbRows.push(row);
      totalVerses += verses.length;
    }

    totalBytes += estimateUtf8Bytes(idbRows);

    await Promise.all([
      offlineDb.saveChapterVersesBatch(idbRows),
      saveVersesBatchLocal(flatBatchVerses),
    ]);

    completedCount = Math.min(totalChapters, completedCount + batchChapters.length);
    emit("downloading", completedCount, totalChapters);
  }

  emit("saving", totalChapters, totalChapters);

  const meta: OfflineTranslationMeta = {
    id: translation.id,
    abbreviation: translation.abbreviation,
    title: translation.title,
    license: translation.license,
    verseCount: totalVerses,
    chapterCount: totalChapters,
    byteSize: totalBytes,
    downloadedAt: new Date().toISOString(),
  };

  await offlineDb.saveTranslationMeta(meta);
  return meta;
}

export async function removeTranslationOffline(translationId: number): Promise<void> {
  await Promise.all([
    offlineDb.deleteTranslationVerses(translationId),
    offlineDb.deleteTranslationMeta(translationId),
    deleteTranslationLocal(translationId),
  ]);
}

/**
 * Downloads (or resumes downloading) all entries for a commentary into IndexedDB.
 */
export async function downloadCommentaryOffline(
  commentary: Commentary,
  onProgress?: (progress: DownloadProgress) => void,
  signal?: AbortSignal,
): Promise<OfflineCommentaryMeta> {
  const key = `commentary:${commentary.id}`;
  const snapshot = pausedCommentaryCache.get(commentary.id);

  let totalEstimate = snapshot?.totalEstimate ?? 1000;
  let offset = snapshot?.offset ?? 0;
  let fetched = snapshot?.fetched ?? 0;
  const byChapter = snapshot?.byChapter ?? new Map<number, CommentaryEntry[]>();

  if (!snapshot) {
    onProgress?.({
      key,
      label: commentary.name,
      phase: "preparing",
      completed: 0,
      total: 1,
      percent: 0,
      paused: false,
    });

    let countQuery = supabase
      .from("commentary_entries")
      .select("id", { count: "exact", head: true })
      .eq("commentary_id", commentary.id);
    if (signal) countQuery = countQuery.abortSignal(signal);
    const { count: expectedTotal } = await countQuery;
    if (expectedTotal && expectedTotal > 0) {
      totalEstimate = expectedTotal;
    }
  } else {
    onProgress?.({
      key,
      label: commentary.name,
      phase: "downloading",
      completed: fetched,
      total: Math.max(totalEstimate, fetched),
      percent: Math.min(95, Math.round((fetched / Math.max(totalEstimate, fetched)) * 95)),
      paused: false,
    });
  }

  while (true) {
    if (signal?.aborted) {
      if (isPauseAbort(signal)) {
        pausedCommentaryCache.set(commentary.id, {
          offset,
          fetched,
          totalEstimate,
          byChapter,
        });
        throw new DownloadPausedError();
      }
      pausedCommentaryCache.delete(commentary.id);
      await offlineDb.deleteCommentaryEntries(commentary.id).catch(() => {});
      throw new DOMException("Download cancelled", "AbortError");
    }

    let query = supabase
      .from("commentary_entries")
      .select("*")
      .eq("commentary_id", commentary.id)
      .order("chapter_id")
      .order("from_verse")
      .range(offset, offset + POSTGREST_PAGE_SIZE - 1);
    if (signal) query = query.abortSignal(signal);

    const { data, error } = await query;
    if (error) {
      if (isPauseAbort(signal)) {
        pausedCommentaryCache.set(commentary.id, {
          offset,
          fetched,
          totalEstimate,
          byChapter,
        });
        throw new DownloadPausedError();
      }
      pausedCommentaryCache.delete(commentary.id);
      await offlineDb.deleteCommentaryEntries(commentary.id).catch(() => {});
      throw error;
    }

    const rows = (data ?? []) as CommentaryEntry[];
    for (const entry of rows) {
      if (entry.chapter_id == null) continue;
      const list = byChapter.get(entry.chapter_id);
      if (list) list.push(entry);
      else byChapter.set(entry.chapter_id, [entry]);
    }

    fetched += rows.length;
    offset += POSTGREST_PAGE_SIZE;
    onProgress?.({
      key,
      label: commentary.name,
      phase: "downloading",
      completed: fetched,
      total: Math.max(totalEstimate, fetched),
      percent: Math.min(95, Math.round((fetched / Math.max(totalEstimate, fetched)) * 95)),
      paused: false,
    });

    if (rows.length < POSTGREST_PAGE_SIZE) break;
  }

  onProgress?.({
    key,
    label: commentary.name,
    phase: "saving",
    completed: fetched,
    total: Math.max(fetched, 1),
    percent: 99,
    paused: false,
  });

  const idbRows: OfflineChapterCommentaryRow[] = [];
  for (const [chapterId, entries] of byChapter) {
    idbRows.push({
      key: `${commentary.id}:${chapterId}`,
      commentary_id: commentary.id,
      chapter_id: chapterId,
      entries,
    });
  }

  const byteSize = estimateUtf8Bytes(idbRows);
  await offlineDb.saveChapterCommentaryBatch(idbRows);
  pausedCommentaryCache.delete(commentary.id);

  const meta: OfflineCommentaryMeta = {
    id: commentary.id,
    name: commentary.name,
    author: commentary.author,
    entryCount: fetched,
    byteSize,
    downloadedAt: new Date().toISOString(),
  };

  await offlineDb.saveCommentaryMeta(meta);
  return meta;
}

export async function removeCommentaryOffline(commentaryId: number): Promise<void> {
  pausedCommentaryCache.delete(commentaryId);
  await Promise.all([
    offlineDb.deleteCommentaryEntries(commentaryId),
    offlineDb.deleteCommentaryMeta(commentaryId),
  ]);
}

export async function getOfflineChapterVerses(
  chapterId: number,
  translationId: number,
): Promise<Verse[] | null> {
  return offlineDb.getChapterVerses(chapterId, translationId);
}

export async function getOfflineBookChapters(bookId: number): Promise<Chapter[] | null> {
  const chapters = await offlineDb.getChaptersByBook(bookId);
  if (chapters.length === 0) return null;
  return chapters.sort((a, b) => a.number - b.number);
}

export async function getOfflineBooks(): Promise<Book[] | null> {
  const books = await offlineDb.getBooks();
  if (books.length === 0) return null;
  return books.sort((a, b) => a.book_order - b.book_order);
}

export async function getOfflineChapterCommentary(
  chapterId: number,
  commentaryId: number,
): Promise<CommentaryEntry[] | null> {
  return offlineDb.getChapterCommentaryEntries(chapterId, commentaryId);
}

export async function listOfflineDownloads(): Promise<{
  translations: OfflineTranslationMeta[];
  commentaries: OfflineCommentaryMeta[];
}> {
  const [translations, commentaries] = await Promise.all([
    offlineDb.getTranslationsMeta(),
    offlineDb.getCommentariesMeta(),
  ]);
  return { translations, commentaries };
}

export async function clearAllOfflineDownloads(): Promise<void> {
  const { translations } = await listOfflineDownloads();
  await Promise.all([
    offlineDb.clearAllDownloads(),
    ...translations.map((t) => deleteTranslationLocal(t.id).catch(() => {})),
  ]);
}

export async function getStorageBreakdown(): Promise<StorageBreakdown> {
  const { translations, commentaries } = await listOfflineDownloads();
  const translationsBytes = translations.reduce((acc, t) => acc + t.byteSize, 0);
  const commentariesBytes = commentaries.reduce((acc, c) => acc + c.byteSize, 0);

  let notesLocalStorageBytes = 0;
  let otherLocalStorageBytes = 0;

  if (typeof window !== "undefined" && window.localStorage) {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (!k) continue;
        const val = window.localStorage.getItem(k) ?? "";
        const bytes = (k.length + val.length) * 2;
        if (k.startsWith("berrie-notes")) {
          notesLocalStorageBytes += bytes;
        } else if (k.startsWith("berrie-")) {
          otherLocalStorageBytes += bytes;
        }
      }
    } catch {
      // Ignore storage access errors in restricted webviews
    }
  }

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      quotaBytes = typeof est.quota === "number" ? est.quota : null;
      usageBytes = typeof est.usage === "number" ? est.usage : null;
    } catch {
      // Optional browser API
    }
  }

  return {
    translations,
    commentaries,
    translationsBytes,
    commentariesBytes,
    notesLocalStorageBytes,
    otherLocalStorageBytes,
    totalAppBytes:
      translationsBytes +
      commentariesBytes +
      notesLocalStorageBytes +
      otherLocalStorageBytes,
    quotaBytes,
    usageBytes,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
