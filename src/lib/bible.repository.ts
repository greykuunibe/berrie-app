import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Book, Chapter, Translation, Verse } from "@/types";

export interface LocalSearchResult {
  verses: Verse[];
  noteIds: string[];
}

/**
 * Unified desktop local-first read/write bridge.
 * Attempts local Tauri SQLite reads/writes when running inside the desktop shell
 * and falls back cleanly on web (where IndexedDB serves offline storage).
 */
export async function tryLocalBooks(): Promise<Book[] | null> {
  if (!isTauri()) return null;
  try {
    const books = await invoke<Book[]>("get_books");
    return books.length > 0 ? books : null;
  } catch {
    return null;
  }
}

export async function tryLocalChapters(bookId: number): Promise<Chapter[] | null> {
  if (!isTauri()) return null;
  try {
    const chapters = await invoke<Chapter[]>("get_chapters", { bookId });
    return chapters.length > 0 ? chapters : null;
  } catch {
    return null;
  }
}

export async function tryLocalVerses(
  chapterId: number,
  translationId: number,
): Promise<Verse[] | null> {
  if (!isTauri()) return null;
  try {
    const verses = await invoke<Verse[]>("get_verses", { chapterId, translationId });
    return verses.length > 0 ? verses : null;
  } catch {
    return null;
  }
}

export async function saveTranslationLocal(
  translation: Translation,
  books: Book[],
): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke("save_translation_metadata", { translation, books });
  } catch {
    // Non-fatal: IndexedDB remains available as offline fallback
  }
}

export async function saveChaptersLocal(chapters: Chapter[]): Promise<void> {
  if (!isTauri() || chapters.length === 0) return;
  try {
    await invoke("save_chapters_batch", { chapters });
  } catch {
    // Non-fatal
  }
}

export async function saveVersesBatchLocal(verses: Verse[]): Promise<void> {
  if (!isTauri() || verses.length === 0) return;
  try {
    await invoke("save_verses_batch", { verses });
  } catch {
    // Non-fatal
  }
}

export async function deleteTranslationLocal(translationId: number): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke("delete_translation_offline", { translationId });
  } catch {
    // Non-fatal
  }
}

export async function searchLocalDatabase(query: string): Promise<LocalSearchResult | null> {
  if (!isTauri()) return null;
  const trimmed = query.trim();
  if (!trimmed) return { verses: [], noteIds: [] };
  try {
    return await invoke<LocalSearchResult>("full_text_search", { query: trimmed });
  } catch {
    return null;
  }
}
