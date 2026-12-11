import { supabase } from "./supabase";
import { dedupeInFlight, isMissingRpcError } from "./cache";
import type { DbVerseHighlight, DbVerseNote, DbVerseReaction } from "@/types";

const POSTGREST_PAGE_SIZE = 1000;

/**
 * Reads the current user ID from the local Supabase session without triggering
 * a live `/auth/v1/user` HTTP round-trip on every annotation write.
 */
export async function getSessionUserId(): Promise<string | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session?.user?.id ?? null;
}

// ── Fetch ─────────────────────────────────────────────────────────────────────

/**
 * Fetches all highlights and notes for an entire book in 2 queries (paginated)
 * instead of 2 × chapterCount (up to 300 queries for Psalms).
 */
export async function fetchAnnotationsForBook(
  bookId: number,
  signal?: AbortSignal,
): Promise<{ highlights: DbVerseHighlight[]; notes: DbVerseNote[] }> {
  return dedupeInFlight(
    `annotations:book:${bookId}`,
    async (sharedSignal) => {
      const fetchAllPages = async <T>(table: "verse_highlights" | "verse_notes"): Promise<T[]> => {
        const all: T[] = [];
        let offset = 0;
        while (true) {
          if (sharedSignal.aborted) break;
          const { data, error } = await supabase
            .from(table)
            .select("*")
            .eq("book_id", bookId)
            .order("created_at")
            .order("id")
            .range(offset, offset + POSTGREST_PAGE_SIZE - 1)
            .abortSignal(sharedSignal);

          if (error) throw error;
          const rows = (data ?? []) as T[];
          all.push(...rows);
          if (rows.length < POSTGREST_PAGE_SIZE) break;
          offset += POSTGREST_PAGE_SIZE;
        }
        return all;
      };

      const [highlights, notes] = await Promise.all([
        fetchAllPages<DbVerseHighlight>("verse_highlights"),
        fetchAllPages<DbVerseNote>("verse_notes"),
      ]);

      return { highlights, notes };
    },
    signal,
  );
}

export async function fetchAnnotationsForChapter(
  bookId: number,
  chapterNumber: number,
  signal?: AbortSignal,
): Promise<{ highlights: DbVerseHighlight[]; notes: DbVerseNote[] }> {
  return dedupeInFlight(
    `annotations:chapter:${bookId}:${chapterNumber}`,
    async (sharedSignal) => {
      const filter = { book_id: bookId, chapter_num: chapterNumber };

      const [hlRes, noteRes] = await Promise.all([
        supabase
          .from("verse_highlights")
          .select("*")
          .match(filter)
          .order("created_at")
          .order("id")
          .abortSignal(sharedSignal),
        supabase
          .from("verse_notes")
          .select("*")
          .match(filter)
          .order("created_at")
          .order("id")
          .abortSignal(sharedSignal),
      ]);
      if (hlRes.error) throw hlRes.error;
      if (noteRes.error) throw noteRes.error;

      return {
        highlights: (hlRes.data ?? []) as DbVerseHighlight[],
        notes: (noteRes.data ?? []) as DbVerseNote[],
      };
    },
    signal,
  );
}

// ── Highlights ────────────────────────────────────────────────────────────────

export interface HighlightInsertPayload {
  book_id: number;
  chapter_num: number;
  from_verse_num: number;
  from_off: number;
  to_verse_num: number;
  to_off: number;
  color: string;
}

export async function insertHighlight(
  bookId: number,
  chapterNum: number,
  fromVerseNum: number,
  fromOff: number,
  toVerseNum: number,
  toOff: number,
  color: string,
): Promise<DbVerseHighlight | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const { data, error } = await supabase
    .from("verse_highlights")
    .insert({
      user_id: userId,
      book_id: bookId,
      chapter_num: chapterNum,
      from_verse_num: fromVerseNum,
      from_off: fromOff,
      to_verse_num: toVerseNum,
      to_off: toOff,
      color,
    })
    .select()
    .single();

  if (error) throw error;
  return data as DbVerseHighlight;
}

export async function insertHighlightsBatch(
  rows: HighlightInsertPayload[],
): Promise<DbVerseHighlight[]> {
  if (rows.length === 0) return [];
  const userId = await getSessionUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from("verse_highlights")
    .insert(rows.map((row) => ({ ...row, user_id: userId })))
    .select();

  if (error) throw error;
  return (data ?? []) as DbVerseHighlight[];
}

export async function deleteHighlight(id: string): Promise<void> {
  const { error } = await supabase.from("verse_highlights").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteHighlights(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from("verse_highlights").delete().in("id", ids);
  if (error) throw error;
}

/**
 * Atomically replaces overlapping highlights via Postgres RPC when deployed,
 * falling back to batched delete + batch insert otherwise.
 */
export async function replaceHighlightRange(params: {
  deleteIds: string[];
  inserts: HighlightInsertPayload[];
}): Promise<DbVerseHighlight[]> {
  const userId = await getSessionUserId();
  if (!userId) return [];

  const { data, error } = await supabase.rpc("replace_verse_highlights", {
    p_delete_ids: params.deleteIds,
    p_inserts: params.inserts,
  });

  if (!error && Array.isArray(data)) {
    return data as DbVerseHighlight[];
  }

  if (error && !isMissingRpcError(error)) {
    throw error;
  }

  // Fallback when RPC migration has not been applied yet:
  // Insert new/tail rows first or delete then batch-insert (2 queries total, 0 auth round-trips).
  await deleteHighlights(params.deleteIds);
  return insertHighlightsBatch(params.inserts);
}

// ── Notes ─────────────────────────────────────────────────────────────────────

export async function insertNote(
  bookId: number,
  chapterNum: number,
  verseNum: number,
  startOff: number,
  endOff: number,
  content: string,
): Promise<DbVerseNote | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const { data, error } = await supabase
    .from("verse_notes")
    .insert({
      user_id: userId,
      book_id: bookId,
      chapter_num: chapterNum,
      verse_num: verseNum,
      start_off: startOff,
      end_off: endOff,
      content,
    })
    .select()
    .single();

  if (error) throw error;
  return data as DbVerseNote;
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await supabase.from("verse_notes").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteNotes(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from("verse_notes").delete().in("id", ids);
  if (error) throw error;
}

// ── Reactions ─────────────────────────────────────────────────────────────────

export async function upsertReaction(
  bookId: number,
  chapterNum: number,
  verseNum: number,
  startOff: number,
  endOff: number,
  emoji: string,
): Promise<DbVerseReaction | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const { data, error } = await supabase
    .from("verse_reactions")
    .upsert(
      {
        user_id: userId,
        book_id: bookId,
        chapter_num: chapterNum,
        verse_num: verseNum,
        start_off: startOff,
        end_off: endOff,
        emoji,
      },
      { onConflict: "user_id,book_id,chapter_num,verse_num,start_off,end_off" },
    )
    .select()
    .single();

  if (error) throw error;
  return data as DbVerseReaction;
}

export async function deleteReaction(id: string): Promise<void> {
  const { error } = await supabase.from("verse_reactions").delete().eq("id", id);
  if (error) throw error;
}
