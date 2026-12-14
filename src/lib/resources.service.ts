import { supabase } from "./supabase";
import { dedupeInFlight, isMissingRpcError } from "./cache";
import { getOfflineChapterCommentary } from "./offline.service";
import type {
  Resource,
  ResourceType,
  Commentary,
  CommentaryEntry,
  CrossReference,
  Lexicon,
} from "@/types";

/**
 * Strips/escapes PostgREST filter syntax characters so user input cannot break
 * or inject clauses into `.or(...)` expressions.
 */
function sanitizePostgrestLike(input: string): string {
  return input
    .trim()
    .replace(/[\\(),."*]/g, " ")
    .replace(/[%_]/g, (ch) => `\\${ch}`)
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchResources(
  type?: ResourceType,
  signal?: AbortSignal,
): Promise<Resource[]> {
  return dedupeInFlight(
    `resources:list:${type ?? "all"}`,
    async (sharedSignal) => {
      let query = supabase
        .from("resources")
        .select("*")
        .order("type")
        .order("name")
        .abortSignal(sharedSignal);
      if (type) query = query.eq("type", type);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Resource[];
    },
    signal,
  );
}

export async function fetchCommentaries(signal?: AbortSignal): Promise<Commentary[]> {
  return dedupeInFlight(
    "resources:commentaries",
    async (sharedSignal) => {
      const { data, error } = await supabase
        .from("commentaries")
        .select("*")
        .order("name")
        .abortSignal(sharedSignal);
      if (error) throw error;
      return (data ?? []) as Commentary[];
    },
    signal,
  );
}

export async function fetchCommentaryForChapter(
  chapterId: number,
  commentaryId?: number,
  signal?: AbortSignal,
): Promise<CommentaryEntry[]> {
  return dedupeInFlight(
    `resources:commentary:${commentaryId ?? "all"}:${chapterId}`,
    async (sharedSignal) => {
      if (commentaryId) {
        const offlineEntries = await getOfflineChapterCommentary(chapterId, commentaryId);
        if (offlineEntries && offlineEntries.length > 0) {
          return offlineEntries;
        }
      }

      let query = supabase
        .from("commentary_entries")
        .select("*")
        .eq("chapter_id", chapterId)
        .order("from_verse")
        .abortSignal(sharedSignal);
      if (commentaryId) query = query.eq("commentary_id", commentaryId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as CommentaryEntry[];
    },
    signal,
  );
}

export async function fetchLexiconEntry(
  strongsNumber: string,
  signal?: AbortSignal,
): Promise<Lexicon | null> {
  let query = supabase
    .from("lexicons")
    .select("*")
    .eq("strongs_number", strongsNumber.trim());
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return (data ?? null) as Lexicon | null;
}

export async function searchLexicon(
  query: string,
  language?: "hebrew" | "greek",
  signal?: AbortSignal,
): Promise<Lexicon[]> {
  const cleaned = query.trim();
  if (!cleaned) return [];

  // Prefer parameterized RPC if deployed on Supabase
  let rpcCall = supabase.rpc("search_lexicon", {
    p_query: cleaned,
    p_language: language ?? null,
    p_limit: 20,
  });
  if (signal) rpcCall = rpcCall.abortSignal(signal);

  const rpcRes = await rpcCall;
  if (!rpcRes.error && Array.isArray(rpcRes.data)) {
    return rpcRes.data as Lexicon[];
  }
  if (rpcRes.error && !isMissingRpcError(rpcRes.error)) {
    throw rpcRes.error;
  }

  // Safe fallback with PostgREST filter sanitization
  const safe = sanitizePostgrestLike(cleaned);
  if (!safe) return [];

  let q = supabase
    .from("lexicons")
    .select("*")
    .or(`word.ilike.%${safe}%,definition.ilike.%${safe}%`)
    .limit(20);
  if (language) q = q.eq("language", language);
  if (signal) q = q.abortSignal(signal);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as Lexicon[];
}

export interface ChapterCrossRefWithTextRow extends CrossReference {
  target_verse_text: string | null;
}

/**
 * Attempts a single server-joined RPC for chapter cross-references + target verse text.
 * Returns `null` when the RPC is not yet deployed so callers can fall back to batched queries.
 */
export async function tryFetchCrossRefsWithTextRpc(
  bookId: number,
  chapterNum: number,
  translationId: number,
  minVotes = 3,
  signal?: AbortSignal,
): Promise<ChapterCrossRefWithTextRow[] | null> {
  let rpcCall = supabase.rpc("get_chapter_cross_refs", {
    p_book_id: bookId,
    p_chapter: chapterNum,
    p_translation_id: translationId,
    p_min_votes: minVotes,
  });
  if (signal) rpcCall = rpcCall.abortSignal(signal);
  const { data, error } = await rpcCall;

  if (!error && Array.isArray(data)) {
    return data as ChapterCrossRefWithTextRow[];
  }
  if (error && !isMissingRpcError(error)) {
    throw error;
  }
  return null;
}
