import { supabase } from "./supabase";

export interface VerseSearchResult {
  verse_id: number;
  book_name: string;
  book_id: number;
  chapter_num: number;
  verse_num: number;
  text: string;
  rank: number;
}

export async function searchVerses(
  query: string,
  translation = "KJV",
  limit = 20,
  signal?: AbortSignal,
): Promise<VerseSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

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
