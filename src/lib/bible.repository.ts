import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Book, Chapter, Verse } from "@/types";

export interface LocalSearchResult {
  verses: Verse[];
  noteIds: string[];
}

/**
 * Unified desktop local-first read bridge.
 * Attempts local Tauri SQLite reads when running inside the desktop shell
 * and falls back cleanly to `null` (so callers use Supabase) whenever
 * running on the web or when the local SQLite table hasn't been populated yet.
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
