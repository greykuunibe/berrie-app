import { isTauri } from "@tauri-apps/api/core";
import {
  tryLocalBooks,
  tryLocalChapters,
  tryLocalVerses,
  searchLocalDatabase,
  type LocalSearchResult,
} from "@/lib/bible.repository";
import type { Book, Chapter, Verse } from "@/types";

export function useTauri() {
  const isDesktop = isTauri();

  async function getBooks(): Promise<Book[]> {
    return (await tryLocalBooks()) ?? [];
  }

  async function getChapters(bookId: number): Promise<Chapter[]> {
    return (await tryLocalChapters(bookId)) ?? [];
  }

  async function getVerses(chapterId: number, translationId: number): Promise<Verse[]> {
    return (await tryLocalVerses(chapterId, translationId)) ?? [];
  }

  async function searchLocal(query: string): Promise<LocalSearchResult> {
    return (await searchLocalDatabase(query)) ?? { verses: [], noteIds: [] };
  }

  return { getBooks, getChapters, getVerses, searchLocal, isDesktop };
}
