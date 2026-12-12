import { supabase } from "./supabase";
import { isMissingRpcError } from "./cache";
import type { Note, NoteBlock, NoteBlockType } from "@/types";

// Base enum types supported directly by the Supabase `note_blocks.type` column.
// Extended Craft block types (todo, bullet, numbered, toggle, quote, callout, code)
// are stored in `content.__craftType` when syncing to Supabase so older schemas never reject inserts.
const SUPABASE_BASE_BLOCK_TYPES = new Set<string>([
  "text",
  "title",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "bible_verse",
  "divider",
  "table",
  "file",
  "page",
]);

function encodeForSupabase(type: NoteBlockType, content: Record<string, unknown>) {
  if (SUPABASE_BASE_BLOCK_TYPES.has(type)) {
    return { dbType: type, dbContent: content };
  }
  return {
    dbType: "text" as NoteBlockType,
    dbContent: { ...content, __craftType: type },
  };
}

function decodeFromSupabase(row: NoteBlock): NoteBlock {
  const craftType = row.content?.__craftType;
  if (typeof craftType === "string") {
    const rest = { ...row.content };
    delete rest.__craftType;
    return { ...row, type: craftType as NoteBlockType, content: rest };
  }
  return row;
}

export async function getActiveSessionUserId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function fetchNotes(signal?: AbortSignal): Promise<Note[]> {
  let query = supabase
    .from("notes")
    .select("*")
    .eq("is_deleted", false)
    .order("updated_at", { ascending: false });
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Note[];
}

export async function fetchNoteBlocks(noteId: string, signal?: AbortSignal): Promise<NoteBlock[]> {
  let query = supabase
    .from("note_blocks")
    .select("*")
    .eq("note_id", noteId)
    .order("position");
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as NoteBlock[]).map(decodeFromSupabase);
}

export async function fetchNotePreviewBlocks(noteId: string): Promise<NoteBlock[]> {
  const { data, error } = await supabase
    .from("note_blocks")
    .select("*")
    .eq("note_id", noteId)
    .order("position")
    .limit(5);
  if (error) throw error;
  return ((data ?? []) as NoteBlock[]).map(decodeFromSupabase);
}

export async function createNote(title = "Untitled", id?: string): Promise<Note> {
  const userId = await getActiveSessionUserId();
  const payload: Record<string, string> = { title };
  if (userId) payload.user_id = userId;
  if (id) payload.id = id;

  const { data, error } = await supabase
    .from("notes")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data as Note;
}

export async function updateNote(
  id: string,
  updates: Partial<Pick<Note, "title" | "is_deleted">>,
): Promise<Note> {
  const { data, error } = await supabase
    .from("notes")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Note;
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await supabase
    .from("notes")
    .update({ is_deleted: true, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function permanentlyDeleteNote(id: string): Promise<void> {
  const { error } = await supabase
    .from("notes")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

export async function createBlock(block: {
  id?: string;
  note_id: string;
  type: NoteBlockType;
  content: Record<string, unknown>;
  position: number;
}): Promise<NoteBlock> {
  const { dbType, dbContent } = encodeForSupabase(block.type, block.content);
  const payload: Record<string, unknown> = {
    note_id: block.note_id,
    type: dbType,
    content: dbContent,
    position: block.position,
  };
  if (block.id) payload.id = block.id;

  const { data, error } = await supabase
    .from("note_blocks")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return decodeFromSupabase(data as NoteBlock);
}

export async function updateBlock(
  id: string,
  updates: Partial<Pick<NoteBlock, "content" | "position" | "type">>,
): Promise<NoteBlock> {
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (updates.position !== undefined) payload.position = updates.position;
  if (updates.type !== undefined) {
    const { dbType, dbContent } = encodeForSupabase(updates.type, updates.content ?? {});
    payload.type = dbType;
    if (updates.content !== undefined || !SUPABASE_BASE_BLOCK_TYPES.has(updates.type)) {
      payload.content = dbContent;
    }
  } else if (updates.content !== undefined) {
    payload.content = updates.content;
  }

  const { data, error } = await supabase
    .from("note_blocks")
    .update(payload)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return decodeFromSupabase(data as NoteBlock);
}

export async function deleteBlock(id: string): Promise<void> {
  const { error } = await supabase
    .from("note_blocks")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

/**
 * Reorders note blocks atomically via Postgres RPC when deployed, falling back
 * to checked updates where any individual error throws so callers can roll back.
 */
export async function reorderBlocks(
  blocks: Array<{ id: string; position: number }>,
): Promise<void> {
  if (blocks.length === 0) return;

  const rpcRes = await supabase.rpc("reorder_note_blocks", {
    p_updates: blocks,
  });

  if (!rpcRes.error) return;
  if (!isMissingRpcError(rpcRes.error)) throw rpcRes.error;

  const results = await Promise.all(
    blocks.map(({ id, position }) =>
      supabase.from("note_blocks").update({ position }).eq("id", id),
    ),
  );

  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}
