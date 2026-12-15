import { supabase } from "./supabase";
import { fetchBooks, fetchChapters, fetchTranslations, fetchVerses } from "./bible.service";
import type { Book } from "@/types";

export interface VerseSearchResult {
  verse_id: number;
  book_name: string;
  book_id: number;
  chapter_num: number;
  verse_num: number;
  text: string;
  rank: number;
}

interface ParsedVerseReference {
  bookName: string;
  chapterNumber: number;
  firstVerse: number;
  lastVerse: number;
}

function parseVerseReference(query: string): ParsedVerseReference | null {
  const match = query.match(/^(.+?)\s+(\d+)\s*:\s*(\d+)(?:\s*[-–]\s*(\d+))?$/);
  if (!match) return null;

  const chapterNumber = Number(match[2]);
  const firstVerse = Number(match[3]);
  const lastVerse = Number(match[4] ?? match[3]);
  if (chapterNumber < 1 || firstVerse < 1 || lastVerse < firstVerse) return null;

  return {
    bookName: match[1].trim(),
    chapterNumber,
    firstVerse,
    lastVerse,
  };
}

function normalizeBookName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findBook(books: Book[], query: string): Book | undefined {
  const normalizedQuery = normalizeBookName(query);
  return books.find(
    (book) =>
      normalizeBookName(book.name) === normalizedQuery ||
      normalizeBookName(book.abbreviation) === normalizedQuery,
  );
}

async function searchVerseReference(
  reference: ParsedVerseReference,
  translation: string,
  limit: number,
  signal?: AbortSignal,
): Promise<VerseSearchResult[]> {
  const [books, translations] = await Promise.all([
    fetchBooks(signal),
    fetchTranslations(signal),
  ]);
  const book = findBook(books, reference.bookName);
  const selectedTranslation = translations.find(
    (item) => item.abbreviation.toLowerCase() === translation.toLowerCase(),
  );
  if (!book || !selectedTranslation) return [];

  const chapters = await fetchChapters(book.id, signal);
  const chapter = chapters.find((item) => item.number === reference.chapterNumber);
  if (!chapter) return [];

  const verses = await fetchVerses(chapter.id, selectedTranslation.id, signal);
  return verses
    .filter(
      (verse) =>
        verse.number >= reference.firstVerse && verse.number <= reference.lastVerse,
    )
    .slice(0, limit)
    .map((verse) => ({
      verse_id: verse.id,
      book_name: book.name,
      book_id: book.id,
      chapter_num: chapter.number,
      verse_num: verse.number,
      text: verse.text,
      rank: 1,
    }));
}

export async function searchVerses(
  query: string,
  translation = "KJV",
  limit = 20,
  signal?: AbortSignal,
): Promise<VerseSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const reference = parseVerseReference(trimmed);
  if (reference) {
    return searchVerseReference(reference, translation, limit, signal);
  }

  let call = supabase.rpc("search_verses", {
    query: trimmed,
    translation,
    lim: limit,
  });
  if (signal) call = call.abortSignal(signal);

  const { data, error } = await call;
  if (error) throw error;
  return (data ?? []) as VerseSearchResult[];
}
