import { supabase } from "./supabase";
import { isMissingRpcError } from "./cache";
import type { Note, NoteBlock, NoteBlockType } from "@/types";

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
  return (data ?? []) as NoteBlock[];
}

export async function createNote(title = "Untitled"): Promise<Note> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  const payload: Record<string, string> = userId ? { title, user_id: userId } : { title };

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
  updates: Partial<Pick<Note, "title">>,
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

export async function createBlock(block: {
  note_id: string;
  type: NoteBlockType;
  content: Record<string, unknown>;
  position: number;
}): Promise<NoteBlock> {
  const { data, error } = await supabase
    .from("note_blocks")
    .insert(block)
    .select()
    .single();
  if (error) throw error;
  return data as NoteBlock;
}

export async function updateBlock(
  id: string,
  updates: Partial<Pick<NoteBlock, "content" | "position" | "type">>,
): Promise<NoteBlock> {
  const { data, error } = await supabase
    .from("note_blocks")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as NoteBlock;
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
