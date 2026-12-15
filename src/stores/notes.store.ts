import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { supabase } from "@/lib/supabase";
import { useRecentStore } from "@/stores/recent.store";
import {
  DEFAULT_NOTE_META,
  type Note,
  type NoteBlock,
  type NoteBlockType,
  type NoteFolder,
  type NoteMeta,
} from "@/types";
import {
  getActiveSessionUserId,
  fetchNotes,
  fetchNoteBlocks,
  fetchNotePreviewBlocks,
  createNote as createNoteService,
  updateNote as updateNoteService,
  deleteNote as deleteNoteService,
  permanentlyDeleteNote as permanentlyDeleteNoteService,
  createBlock as createBlockService,
  updateBlock as updateBlockService,
  deleteBlock as deleteBlockService,
  reorderBlocks as reorderBlocksService,
} from "@/lib/notes.service";
import {
  buildNotePreview,
  formatDailyTitle,
  todayIsoDate,
  FOLDER_COLORS,
} from "@/lib/note-templates";

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Debounced cloud sync queue for block content edits so keystrokes are instant locally
const pendingBlockSyncTimers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleCloudBlockUpdate(
  id: string,
  updates: Partial<Pick<NoteBlock, "content" | "position" | "type">>,
) {
  const existing = pendingBlockSyncTimers.get(id);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    pendingBlockSyncTimers.delete(id);
    void (async () => {
      const uid = await getActiveSessionUserId();
      if (!uid) return;
      try {
        await updateBlockService(id, updates);
      } catch {
        // Non-fatal: local workspace remains authoritative offline or in guest mode
      }
    })();
  }, 450);
  pendingBlockSyncTimers.set(id, timer);
}

const pendingNoteTitleTimers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleCloudNoteTitle(id: string, title: string) {
  const existing = pendingNoteTitleTimers.get(id);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    pendingNoteTitleTimers.delete(id);
    void (async () => {
      const uid = await getActiveSessionUserId();
      if (!uid) return;
      try {
        await updateNoteService(id, { title });
      } catch {
        // Non-fatal
      }
    })();
  }, 450);
  pendingNoteTitleTimers.set(id, timer);
}

interface NoteHistorySnapshot {
  title: string;
  blocks: NoteBlock[];
}

interface NoteHistoryStack {
  past: NoteHistorySnapshot[];
  future: NoteHistorySnapshot[];
}

const MAX_HISTORY_PER_NOTE = 100;
const TEXT_COALESCE_WINDOW_MS = 600;
const lastCoalesceByNote = new Map<string, { key: string; at: number }>();

function cloneBlocks(blocks: NoteBlock[]): NoteBlock[] {
  return blocks.map((b) => ({
    ...b,
    content: JSON.parse(JSON.stringify(b.content ?? {})) as Record<string, unknown>,
  }));
}

function isTextOnlyContentChange(
  prevContent: Record<string, unknown> | undefined,
  nextContent: Record<string, unknown> | undefined,
): boolean {
  if (!nextContent) return false;
  const prev = prevContent ?? {};
  const keys = new Set([...Object.keys(prev), ...Object.keys(nextContent)]);
  let textChanged = false;
  for (const k of keys) {
    if (k === "text") {
      if (prev.text !== nextContent.text) textChanged = true;
    } else if (k === "richHtml") {
      // Inline markup follows text edits but should not prevent typing history
      // from coalescing into one undo step.
      continue;
    } else if (JSON.stringify(prev[k]) !== JSON.stringify(nextContent[k])) {
      return false;
    }
  }
  return textChanged;
}

function buildNextHistory(
  historyByNote: Record<string, NoteHistoryStack>,
  noteId: string,
  title: string,
  blocks: NoteBlock[],
  coalesceKey?: string,
): Record<string, NoteHistoryStack> {
  const existing = historyByNote[noteId] ?? { past: [], future: [] };
  const now = Date.now();
  const last = lastCoalesceByNote.get(noteId);

  if (
    coalesceKey &&
    last &&
    last.key === coalesceKey &&
    now - last.at < TEXT_COALESCE_WINDOW_MS &&
    existing.past.length > 0
  ) {
    lastCoalesceByNote.set(noteId, { key: coalesceKey, at: now });
    if (existing.future.length === 0) return historyByNote;
    return {
      ...historyByNote,
      [noteId]: { past: existing.past, future: [] },
    };
  }

  if (coalesceKey) {
    lastCoalesceByNote.set(noteId, { key: coalesceKey, at: now });
  } else {
    lastCoalesceByNote.delete(noteId);
  }

  const snapshot: NoteHistorySnapshot = {
    title,
    blocks: cloneBlocks(blocks),
  };
  const nextPast =
    existing.past.length >= MAX_HISTORY_PER_NOTE
      ? [...existing.past.slice(existing.past.length - MAX_HISTORY_PER_NOTE + 1), snapshot]
      : [...existing.past, snapshot];

  return {
    ...historyByNote,
    [noteId]: { past: nextPast, future: [] },
  };
}

interface NotesStore {
  // State
  notes: Note[];
  currentNote: Note | null;
  blocks: NoteBlock[];
  blocksByNote: Record<string, NoteBlock[]>;
  notePreviewsById: Record<string, string>;
  metaByNote: Record<string, NoteMeta>;
  historyByNote: Record<string, NoteHistoryStack>;
  folders: NoteFolder[];
  isLoadingNotes: boolean;
  isLoadingBlocks: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  error: string | null;

  // Derived helpers
  getMeta: (noteId: string) => NoteMeta;
  getNoteBlocks: (noteId: string) => NoteBlock[];
  canUndo: (noteId: string) => boolean;
  canRedo: (noteId: string) => boolean;

  // History actions
  undo: (noteId: string) => Promise<void>;
  redo: (noteId: string) => Promise<void>;

  // Actions
  loadNotes: () => Promise<void>;
  loadBlocks: (noteId: string) => Promise<void>;
  loadNotePreviews: (noteIds: string[]) => Promise<void>;
  syncNow: () => Promise<boolean>;
  createNote: (
    title?: string,
    opts?: {
      folderId?: string | null;
      parentNoteId?: string | null;
      isDailyNote?: boolean;
      dailyDate?: string;
      initialBlocks?: Array<{ type: NoteBlockType; content: Record<string, unknown> }>;
      meta?: Partial<NoteMeta>;
    },
  ) => Promise<Note | null>;
  openOrCreateDailyNote: (dateStr?: string) => Promise<Note | null>;
  duplicateNote: (id: string) => Promise<Note | null>;
  updateNote: (id: string, updates: Partial<Pick<Note, "title">>) => Promise<void>;
  updateNoteMeta: (id: string, updates: Partial<NoteMeta>) => void;
  deleteNote: (id: string) => Promise<void>;
  restoreNote: (id: string) => Promise<void>;
  permanentlyDeleteNote: (id: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  selectNote: (note: Note | null) => void;

  // Folder actions
  createFolder: (name: string, color?: string) => NoteFolder;
  renameFolder: (id: string, name: string) => void;
  recolorFolder: (id: string, color: string) => void;
  deleteFolder: (id: string) => void;

  // Block actions
  createBlock: (block: {
    note_id: string;
    type: NoteBlockType;
    content: Record<string, unknown>;
    position: number;
  }) => Promise<NoteBlock | null>;
  insertBlockAfter: (
    noteId: string,
    afterBlockId: string | null,
    type: NoteBlockType,
    content?: Record<string, unknown>,
  ) => Promise<NoteBlock | null>;
  updateBlock: (
    id: string,
    updates: Partial<Pick<NoteBlock, "content" | "position" | "type">>,
  ) => Promise<void>;
  deleteBlock: (id: string) => Promise<void>;
  reorderBlocks: (blocks: Array<{ id: string; position: number }>) => Promise<void>;
  moveBlock: (noteId: string, fromIndex: number, toIndex: number) => Promise<void>;

  reset: () => void;
  clearError: () => void;
}

let blocksReqSeq = 0;

export const useNotesStore = create<NotesStore>()(
  persist(
    (set, get) => ({
      notes: [],
      currentNote: null,
      blocks: [],
      blocksByNote: {},
      notePreviewsById: {},
      metaByNote: {},
      historyByNote: {},
      folders: [
        { id: "folder-sermons", name: "Sermon Notes", color: "#1e74dd", created_at: new Date().toISOString() },
        { id: "folder-studies", name: "Bible Studies", color: "#16a34a", created_at: new Date().toISOString() },
      ],
      isLoadingNotes: false,
      isLoadingBlocks: false,
      isSyncing: false,
      lastSyncedAt: null,
      syncError: null,
      error: null,

      getMeta: (noteId: string) => ({
        ...DEFAULT_NOTE_META,
        ...(get().metaByNote[noteId] ?? {}),
      }),

      getNoteBlocks: (noteId: string) => get().blocksByNote[noteId] ?? [],

      canUndo: (noteId: string) => (get().historyByNote[noteId]?.past.length ?? 0) > 0,

      canRedo: (noteId: string) => (get().historyByNote[noteId]?.future.length ?? 0) > 0,

      undo: async (noteId: string) => {
        const state = get();
        const stack = state.historyByNote[noteId];
        if (!stack || stack.past.length === 0) return;

        lastCoalesceByNote.delete(noteId);
        const target = stack.past[stack.past.length - 1];
        const nextPast = stack.past.slice(0, -1);

        const currentTitle =
          state.notes.find((n) => n.id === noteId)?.title ??
          state.currentNote?.title ??
          "";
        const currentBlocks = state.blocksByNote[noteId] ?? [];
        const currentSnapshot: NoteHistorySnapshot = {
          title: currentTitle,
          blocks: cloneBlocks(currentBlocks),
        };

        const restoredBlocks = cloneBlocks(target.blocks);
        const now = new Date().toISOString();

        set((s) => ({
          notes: s.notes.map((n) =>
            n.id === noteId ? { ...n, title: target.title, updated_at: now } : n,
          ),
          currentNote:
            s.currentNote?.id === noteId
              ? { ...s.currentNote, title: target.title, updated_at: now }
              : s.currentNote,
          blocksByNote: { ...s.blocksByNote, [noteId]: restoredBlocks },
          blocks: s.currentNote?.id === noteId ? restoredBlocks : s.blocks,
          historyByNote: {
            ...s.historyByNote,
            [noteId]: {
              past: nextPast,
              future: [...stack.future, currentSnapshot],
            },
          },
        }));

        // Background cloud reconciliation if signed in
        const uid = await getActiveSessionUserId();
        if (!uid) return;
        void (async () => {
          try {
            if (target.title !== currentTitle) {
              await updateNoteService(noteId, { title: target.title });
            }
            const curById = new Map(currentBlocks.map((b) => [b.id, b]));
            const nextById = new Map(restoredBlocks.map((b) => [b.id, b]));
            for (const b of currentBlocks) {
              if (!nextById.has(b.id)) await deleteBlockService(b.id);
            }
            for (const b of restoredBlocks) {
              const prev = curById.get(b.id);
              if (!prev) {
                await createBlockService({
                  id: b.id,
                  note_id: b.note_id,
                  type: b.type,
                  content: b.content,
                  position: b.position,
                });
              } else if (
                prev.type !== b.type ||
                prev.position !== b.position ||
                JSON.stringify(prev.content) !== JSON.stringify(b.content)
              ) {
                await updateBlockService(b.id, {
                  type: b.type,
                  content: b.content,
                  position: b.position,
                });
              }
            }
          } catch {
            // Non-fatal: local workspace remains authoritative
          }
        })();
      },

      redo: async (noteId: string) => {
        const state = get();
        const stack = state.historyByNote[noteId];
        if (!stack || stack.future.length === 0) return;

        lastCoalesceByNote.delete(noteId);
        const target = stack.future[stack.future.length - 1];
        const nextFuture = stack.future.slice(0, -1);

        const currentTitle =
          state.notes.find((n) => n.id === noteId)?.title ??
          state.currentNote?.title ??
          "";
        const currentBlocks = state.blocksByNote[noteId] ?? [];
        const currentSnapshot: NoteHistorySnapshot = {
          title: currentTitle,
          blocks: cloneBlocks(currentBlocks),
        };

        const restoredBlocks = cloneBlocks(target.blocks);
        const now = new Date().toISOString();

        set((s) => ({
          notes: s.notes.map((n) =>
            n.id === noteId ? { ...n, title: target.title, updated_at: now } : n,
          ),
          currentNote:
            s.currentNote?.id === noteId
              ? { ...s.currentNote, title: target.title, updated_at: now }
              : s.currentNote,
          blocksByNote: { ...s.blocksByNote, [noteId]: restoredBlocks },
          blocks: s.currentNote?.id === noteId ? restoredBlocks : s.blocks,
          historyByNote: {
            ...s.historyByNote,
            [noteId]: {
              past: [...stack.past, currentSnapshot],
              future: nextFuture,
            },
          },
        }));

        const uid = await getActiveSessionUserId();
        if (!uid) return;
        void (async () => {
          try {
            if (target.title !== currentTitle) {
              await updateNoteService(noteId, { title: target.title });
            }
            const curById = new Map(currentBlocks.map((b) => [b.id, b]));
            const nextById = new Map(restoredBlocks.map((b) => [b.id, b]));
            for (const b of currentBlocks) {
              if (!nextById.has(b.id)) await deleteBlockService(b.id);
            }
            for (const b of restoredBlocks) {
              const prev = curById.get(b.id);
              if (!prev) {
                await createBlockService({
                  id: b.id,
                  note_id: b.note_id,
                  type: b.type,
                  content: b.content,
                  position: b.position,
                });
              } else if (
                prev.type !== b.type ||
                prev.position !== b.position ||
                JSON.stringify(prev.content) !== JSON.stringify(b.content)
              ) {
                await updateBlockService(b.id, {
                  type: b.type,
                  content: b.content,
                  position: b.position,
                });
              }
            }
          } catch {
            // Non-fatal
          }
        })();
      },

      reset: () => {
        blocksReqSeq++;
        pendingBlockSyncTimers.forEach((t) => clearTimeout(t));
        pendingBlockSyncTimers.clear();
        pendingNoteTitleTimers.forEach((t) => clearTimeout(t));
        pendingNoteTitleTimers.clear();
        lastCoalesceByNote.clear();
        set({
          currentNote: null,
          blocks: [],
          notePreviewsById: {},
          historyByNote: {},
          isLoadingNotes: false,
          isLoadingBlocks: false,
          error: null,
        });
      },

      loadNotes: async () => {
        if (get().isLoadingNotes) return;
        const uid = await getActiveSessionUserId();
        if (!uid) {
          // Guest / offline mode — local persisted workspace is already hydrated
          return;
        }
        set({ isLoadingNotes: true, error: null });
        try {
          const remote = await fetchNotes();
          set((state) => {
            // Merge remote notes with any unsynced local-only notes
            const byId = new Map<string, Note>();
            for (const n of state.notes) byId.set(n.id, n);
            for (const n of remote) byId.set(n.id, n);
            const merged = [...byId.values()].sort(
              (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
            );
            return { notes: merged, isLoadingNotes: false };
          });
        } catch {
          // Stay usable with local notes if cloud is unreachable
          set({ isLoadingNotes: false });
        }
      },

      loadBlocks: async (noteId: string) => {
        const reqId = ++blocksReqSeq;
        const localBlocks = get().blocksByNote[noteId];
        if (localBlocks && localBlocks.length > 0) {
          set({ blocks: localBlocks, isLoadingBlocks: false, error: null });
        }

        const uid = await getActiveSessionUserId();
        if (!uid) {
          if (!localBlocks) {
            set({ blocks: [], isLoadingBlocks: false });
          }
          return;
        }

        if (!localBlocks) set({ isLoadingBlocks: true, error: null });
        try {
          const remoteBlocks = await fetchNoteBlocks(noteId);
          if (reqId !== blocksReqSeq) return;
          if (remoteBlocks.length > 0 || !localBlocks) {
            set((state) => ({
              blocks: remoteBlocks,
              blocksByNote: { ...state.blocksByNote, [noteId]: remoteBlocks },
              isLoadingBlocks: false,
            }));
          } else {
            set({ isLoadingBlocks: false });
          }
        } catch {
          if (reqId !== blocksReqSeq) return;
          set({ isLoadingBlocks: false });
        }
      },

      loadNotePreviews: async (noteIds) => {
        const missingIds = [...new Set(noteIds)].filter(
          (noteId) =>
            !buildNotePreview(get().blocksByNote[noteId] ?? []) &&
            get().notePreviewsById[noteId] === undefined,
        );
        if (missingIds.length === 0 || !(await getActiveSessionUserId())) return;

        const previews = new Map<string, string>();
        for (let index = 0; index < missingIds.length; index += 8) {
          const batch = missingIds.slice(index, index + 8);
          const results = await Promise.all(
            batch.map(async (noteId) => ({
              noteId,
              blocks: await fetchNotePreviewBlocks(noteId),
            })),
          );
          for (const { noteId, blocks } of results) {
            previews.set(noteId, buildNotePreview(blocks));
          }
        }

        set((state) => {
          const nextPreviews = { ...state.notePreviewsById };
          for (const [noteId, preview] of previews) {
            if (
              !buildNotePreview(state.blocksByNote[noteId] ?? []) &&
              nextPreviews[noteId] === undefined
            ) {
              nextPreviews[noteId] = preview;
            }
          }
          return { notePreviewsById: nextPreviews };
        });
      },

      createNote: async (title, opts) => {
        const finalTitle = title ?? "Untitled";
        const now = new Date().toISOString();
        const noteId = makeUuid();
        const uid = (await getActiveSessionUserId()) ?? "local";

        const note: Note = {
          id: noteId,
          user_id: uid,
          title: finalTitle,
          is_deleted: false,
          created_at: now,
          updated_at: now,
        };

        const seedBlocksSpec = opts?.initialBlocks ?? [
          { type: "text" as NoteBlockType, content: { text: "" } },
        ];

        const initialBlocks: NoteBlock[] = seedBlocksSpec.map((b, idx) => ({
          id: makeUuid(),
          note_id: noteId,
          type: b.type,
          content: { ...b.content },
          position: idx,
          created_at: now,
          updated_at: now,
        }));

        const meta: NoteMeta = {
          ...DEFAULT_NOTE_META,
          folderId: opts?.folderId ?? null,
          parentNoteId: opts?.parentNoteId ?? null,
          isDailyNote: opts?.isDailyNote ?? false,
          dailyDate: opts?.dailyDate,
          ...(opts?.meta ?? {}),
        };

        set((state) => ({
          notes: [note, ...state.notes],
          blocksByNote: { ...state.blocksByNote, [noteId]: initialBlocks },
          metaByNote: { ...state.metaByNote, [noteId]: meta },
          currentNote: note,
          blocks: initialBlocks,
        }));

        if (uid !== "local") {
          void (async () => {
            try {
              await createNoteService(finalTitle, noteId);
              for (const b of initialBlocks) {
                await createBlockService({
                  id: b.id,
                  note_id: b.note_id,
                  type: b.type,
                  content: b.content,
                  position: b.position,
                });
              }
            } catch {
              // Local note remains intact even if cloud insert fails
            }
          })();
        }

        return note;
      },

      openOrCreateDailyNote: async (dateStr = todayIsoDate()) => {
        const { notes, metaByNote, selectNote, loadBlocks, createNote } = get();
        const existing = notes.find(
          (n) => !n.is_deleted && metaByNote[n.id]?.isDailyNote && metaByNote[n.id]?.dailyDate === dateStr,
        );
        if (existing) {
          selectNote(existing);
          await loadBlocks(existing.id);
          return existing;
        }
        return createNote(formatDailyTitle(dateStr), {
          isDailyNote: true,
          dailyDate: dateStr,
          meta: { tags: ["daily"] },
        });
      },

      duplicateNote: async (id) => {
        const state = get();
        const orig = state.notes.find((n) => n.id === id);
        if (!orig) return null;
        const origMeta = state.getMeta(id);
        const origBlocks = state.blocksByNote[id] ?? [];
        return state.createNote(`${orig.title} (Copy)`, {
          folderId: origMeta.folderId,
          parentNoteId: origMeta.parentNoteId ?? null,
          meta: {
            ...origMeta,
            isDailyNote: false,
            dailyDate: undefined,
            isStarred: false,
          },
          initialBlocks:
            origBlocks.length > 0
              ? origBlocks.map((b) => ({ type: b.type, content: { ...b.content } }))
              : [{ type: "text", content: { text: "" } }],
        });
      },

      updateNote: async (id, updates) => {
        const now = new Date().toISOString();
        set((state) => {
          const prevNote = state.notes.find((n) => n.id === id);
          const nextHistory =
            prevNote && updates.title !== undefined && updates.title !== prevNote.title
              ? buildNextHistory(
                  state.historyByNote,
                  id,
                  prevNote.title,
                  state.blocksByNote[id] ?? [],
                  "title",
                )
              : state.historyByNote;
          return {
            notes: state.notes.map((n) =>
              n.id === id ? { ...n, ...updates, updated_at: now } : n,
            ),
            currentNote:
              state.currentNote?.id === id
                ? { ...state.currentNote, ...updates, updated_at: now }
                : state.currentNote,
            historyByNote: nextHistory,
          };
        });
        if (updates.title !== undefined) {
          scheduleCloudNoteTitle(id, updates.title);
        }
      },

      updateNoteMeta: (id, updates) => {
        const now = new Date().toISOString();
        set((state) => ({
          metaByNote: {
            ...state.metaByNote,
            [id]: {
              ...DEFAULT_NOTE_META,
              ...(state.metaByNote[id] ?? {}),
              ...updates,
            },
          },
          notes: state.notes.map((n) => (n.id === id ? { ...n, updated_at: now } : n)),
        }));
      },

      deleteNote: async (id) => {
        const now = new Date().toISOString();
        set((state) => ({
          notes: state.notes.map((n) =>
            n.id === id ? { ...n, is_deleted: true, updated_at: now } : n,
          ),
          currentNote: state.currentNote?.id === id ? null : state.currentNote,
          blocks: state.currentNote?.id === id ? [] : state.blocks,
        }));
        const uid = await getActiveSessionUserId();
        if (uid) {
          void deleteNoteService(id).catch(() => {});
        }
      },

      restoreNote: async (id) => {
        const now = new Date().toISOString();
        set((state) => ({
          notes: state.notes.map((n) =>
            n.id === id ? { ...n, is_deleted: false, updated_at: now } : n,
          ),
        }));
        const uid = await getActiveSessionUserId();
        if (uid) {
          void updateNoteService(id, { is_deleted: false }).catch(() => {});
        }
      },

      permanentlyDeleteNote: async (id) => {
        set((state) => {
          const nextBlocksByNote = { ...state.blocksByNote };
          delete nextBlocksByNote[id];
          const nextMetaByNote = { ...state.metaByNote };
          delete nextMetaByNote[id];
          return {
            notes: state.notes.filter((n) => n.id !== id),
            blocksByNote: nextBlocksByNote,
            metaByNote: nextMetaByNote,
            currentNote: state.currentNote?.id === id ? null : state.currentNote,
            blocks: state.currentNote?.id === id ? [] : state.blocks,
          };
        });
        const uid = await getActiveSessionUserId();
        if (uid) {
          void permanentlyDeleteNoteService(id).catch(() => {});
        }
      },

      emptyTrash: async () => {
        const trashed = get().notes.filter((n) => n.is_deleted);
        for (const n of trashed) {
          await get().permanentlyDeleteNote(n.id);
        }
      },

      selectNote: (note) => {
        blocksReqSeq++;
        if (!note) {
          set({ currentNote: null, blocks: [] });
          return;
        }
        useRecentStore.getState().addRecent({
          id: note.id,
          type: "note",
          label: note.title.trim() || "Untitled",
          params: { noteId: note.id },
        });
        const cached = get().blocksByNote[note.id] ?? [];
        set({ currentNote: note, blocks: cached });
      },

      createFolder: (name, color) => {
        const trimmed = name.trim() || "New Folder";
        const folders = get().folders;
        const folder: NoteFolder = {
          id: `folder-${makeUuid()}`,
          name: trimmed,
          color: color ?? FOLDER_COLORS[folders.length % FOLDER_COLORS.length],
          created_at: new Date().toISOString(),
        };
        set({ folders: [...folders, folder] });
        return folder;
      },

      renameFolder: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((state) => ({
          folders: state.folders.map((f) => (f.id === id ? { ...f, name: trimmed } : f)),
        }));
      },

      recolorFolder: (id, color) => {
        set((state) => ({
          folders: state.folders.map((f) => (f.id === id ? { ...f, color } : f)),
        }));
      },

      deleteFolder: (id) => {
        set((state) => {
          const nextMeta = { ...state.metaByNote };
          for (const [noteId, meta] of Object.entries(nextMeta)) {
            if (meta.folderId === id) {
              nextMeta[noteId] = { ...meta, folderId: null };
            }
          }
          return {
            folders: state.folders.filter((f) => f.id !== id),
            metaByNote: nextMeta,
          };
        });
      },

      createBlock: async (block) => {
        const now = new Date().toISOString();
        const newBlock: NoteBlock = {
          id: makeUuid(),
          note_id: block.note_id,
          type: block.type,
          content: block.content,
          position: block.position,
          created_at: now,
          updated_at: now,
        };

        set((state) => {
          const existing = state.blocksByNote[block.note_id] ?? [];
          const noteTitle = state.notes.find((n) => n.id === block.note_id)?.title ?? "";
          const nextList = [...existing, newBlock].sort((a, b) => a.position - b.position);
          return {
            blocksByNote: { ...state.blocksByNote, [block.note_id]: nextList },
            blocks: state.currentNote?.id === block.note_id ? nextList : state.blocks,
            notes: state.notes.map((n) =>
              n.id === block.note_id ? { ...n, updated_at: now } : n,
            ),
            historyByNote: buildNextHistory(
              state.historyByNote,
              block.note_id,
              noteTitle,
              existing,
            ),
          };
        });

        const uid = await getActiveSessionUserId();
        if (uid) {
          void createBlockService({
            id: newBlock.id,
            note_id: newBlock.note_id,
            type: newBlock.type,
            content: newBlock.content,
            position: newBlock.position,
          }).catch(() => {});
        }

        return newBlock;
      },

      insertBlockAfter: async (noteId, afterBlockId, type, content = { text: "" }) => {
        const now = new Date().toISOString();
        const currentList = [...(get().blocksByNote[noteId] ?? [])].sort(
          (a, b) => a.position - b.position,
        );
        const idx =
          afterBlockId == null
            ? currentList.length - 1
            : currentList.findIndex((b) => b.id === afterBlockId);
        const insertIndex = idx >= 0 ? idx + 1 : currentList.length;

        const newBlock: NoteBlock = {
          id: makeUuid(),
          note_id: noteId,
          type,
          content,
          position: insertIndex,
          created_at: now,
          updated_at: now,
        };

        const nextList = [
          ...currentList.slice(0, insertIndex),
          newBlock,
          ...currentList.slice(insertIndex),
        ].map((b, i) => ({ ...b, position: i }));

        set((state) => {
          const noteTitle = state.notes.find((n) => n.id === noteId)?.title ?? "";
          return {
            blocksByNote: { ...state.blocksByNote, [noteId]: nextList },
            blocks: state.currentNote?.id === noteId ? nextList : state.blocks,
            notes: state.notes.map((n) => (n.id === noteId ? { ...n, updated_at: now } : n)),
            historyByNote: buildNextHistory(
              state.historyByNote,
              noteId,
              noteTitle,
              currentList,
            ),
          };
        });

        const uid = await getActiveSessionUserId();
        if (uid) {
          void (async () => {
            try {
              await createBlockService({
                id: newBlock.id,
                note_id: newBlock.note_id,
                type: newBlock.type,
                content: newBlock.content,
                position: newBlock.position,
              });
              const shifted = nextList
                .slice(insertIndex + 1)
                .map((b) => ({ id: b.id, position: b.position }));
              if (shifted.length > 0) await reorderBlocksService(shifted);
            } catch {
              // Non-fatal
            }
          })();
        }

        return newBlock;
      },

      updateBlock: async (id, updates) => {
        const now = new Date().toISOString();
        let targetNoteId: string | null = null;
        let mergedBlock: NoteBlock | null = null;

        set((state) => {
          const nextBlocksByNote = { ...state.blocksByNote };
          let nextHistory = state.historyByNote;
          for (const [noteId, list] of Object.entries(nextBlocksByNote)) {
            const idx = list.findIndex((b) => b.id === id);
            if (idx >= 0) {
              targetNoteId = noteId;
              const prev = list[idx];
              const noteTitle = state.notes.find((n) => n.id === noteId)?.title ?? "";
              const textOnly =
                updates.type === undefined &&
                updates.position === undefined &&
                isTextOnlyContentChange(prev.content, updates.content);
              nextHistory = buildNextHistory(
                state.historyByNote,
                noteId,
                noteTitle,
                list,
                textOnly ? `block-text:${id}` : undefined,
              );
              mergedBlock = {
                ...prev,
                ...updates,
                content: updates.content ?? prev.content,
                updated_at: now,
              };
              const nextList = [...list];
              nextList[idx] = mergedBlock;
              nextBlocksByNote[noteId] = nextList;
              break;
            }
          }

          return {
            blocksByNote: nextBlocksByNote,
            blocks:
              targetNoteId && state.currentNote?.id === targetNoteId
                ? nextBlocksByNote[targetNoteId]
                : state.blocks,
            notes: targetNoteId
              ? state.notes.map((n) =>
                  n.id === targetNoteId ? { ...n, updated_at: now } : n,
                )
              : state.notes,
            historyByNote: nextHistory,
          };
        });

        if (mergedBlock) {
          const blk = mergedBlock as NoteBlock;
          scheduleCloudBlockUpdate(id, {
            type: blk.type,
            content: blk.content,
            position: blk.position,
          });
        }
      },

      deleteBlock: async (id) => {
        const now = new Date().toISOString();
        set((state) => {
          const nextBlocksByNote = { ...state.blocksByNote };
          let targetNoteId: string | null = null;
          let nextHistory = state.historyByNote;
          for (const [noteId, list] of Object.entries(nextBlocksByNote)) {
            if (list.some((b) => b.id === id)) {
              targetNoteId = noteId;
              const noteTitle = state.notes.find((n) => n.id === noteId)?.title ?? "";
              nextHistory = buildNextHistory(
                state.historyByNote,
                noteId,
                noteTitle,
                list,
              );
              nextBlocksByNote[noteId] = list
                .filter((b) => b.id !== id)
                .map((b, i) => ({ ...b, position: i }));
              break;
            }
          }
          return {
            blocksByNote: nextBlocksByNote,
            blocks:
              targetNoteId && state.currentNote?.id === targetNoteId
                ? nextBlocksByNote[targetNoteId]
                : state.blocks,
            notes: targetNoteId
              ? state.notes.map((n) =>
                  n.id === targetNoteId ? { ...n, updated_at: now } : n,
                )
              : state.notes,
            historyByNote: nextHistory,
          };
        });

        const uid = await getActiveSessionUserId();
        if (uid) {
          void deleteBlockService(id).catch(() => {});
        }
      },

      reorderBlocks: async (updates) => {
        const currentNote = get().currentNote;
        if (!currentNote) return;
        const noteId = currentNote.id;
        const previous = get().blocksByNote[noteId] ?? get().blocks;
        const posById = new Map(updates.map((item) => [item.id, item.position]));

        const ordered = previous
          .map((blk) => {
            const nextPos = posById.get(blk.id);
            return nextPos !== undefined ? { ...blk, position: nextPos } : blk;
          })
          .sort((a, b) => a.position - b.position);

        set((state) => {
          const noteTitle = state.notes.find((n) => n.id === noteId)?.title ?? "";
          return {
            blocks: ordered,
            blocksByNote: { ...state.blocksByNote, [noteId]: ordered },
            historyByNote: buildNextHistory(
              state.historyByNote,
              noteId,
              noteTitle,
              previous,
            ),
            error: null,
          };
        });

        const uid = await getActiveSessionUserId();
        if (uid) {
          void reorderBlocksService(updates).catch(() => {});
        }
      },

      moveBlock: async (noteId, fromIndex, toIndex) => {
        const list = [...(get().blocksByNote[noteId] ?? [])].sort(
          (a, b) => a.position - b.position,
        );
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= list.length ||
          toIndex >= list.length ||
          fromIndex === toIndex
        ) {
          return;
        }
        const previous = cloneBlocks(list);
        const [moved] = list.splice(fromIndex, 1);
        list.splice(toIndex, 0, moved);
        const normalized = list.map((b, idx) => ({ ...b, position: idx }));
        set((state) => {
          const noteTitle = state.notes.find((n) => n.id === noteId)?.title ?? "";
          return {
            blocksByNote: { ...state.blocksByNote, [noteId]: normalized },
            blocks: state.currentNote?.id === noteId ? normalized : state.blocks,
            historyByNote: buildNextHistory(
              state.historyByNote,
              noteId,
              noteTitle,
              previous,
            ),
          };
        });
        const uid = await getActiveSessionUserId();
        if (uid) {
          void reorderBlocksService(
            normalized.map((b) => ({ id: b.id, position: b.position })),
          ).catch(() => {});
        }
      },

      syncNow: async () => {
        if (get().isSyncing) return false;
        set({ isSyncing: true, syncError: null });
        try {
          const uid = await getActiveSessionUserId();
          if (!uid) {
            set({ isSyncing: false, syncError: "Not signed in" });
            return false;
          }

          // Cancel any pending debounced writes — we are pushing latest state now
          for (const t of pendingBlockSyncTimers.values()) clearTimeout(t);
          pendingBlockSyncTimers.clear();
          for (const t of pendingNoteTitleTimers.values()) clearTimeout(t);
          pendingNoteTitleTimers.clear();

          // Push latest titles & blocks for any locally modified notes
          const { notes, blocksByNote, currentNote } = get();
          for (const note of notes) {
            if (note.is_deleted) continue;
            try {
              await updateNoteService(note.id, { title: note.title });
            } catch {
              // Note may not yet exist remotely or may have been deleted — continue pulling
            }
            const noteBlocks = blocksByNote[note.id] ?? [];
            for (const block of noteBlocks) {
              try {
                await updateBlockService(block.id, {
                  content: block.content,
                  position: block.position,
                  type: block.type,
                });
              } catch {
                // Non-fatal: continue syncing remaining blocks
              }
            }
          }

          // Pull fresh server state for notes & active note blocks
          await get().loadNotes();
          if (currentNote) {
            await get().loadBlocks(currentNote.id);
          }

          set({
            isSyncing: false,
            lastSyncedAt: new Date().toISOString(),
            syncError: null,
          });
          return true;
        } catch (err) {
          set({
            isSyncing: false,
            syncError: err instanceof Error ? err.message : "Sync failed",
          });
          return false;
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: "berrie-notes-workspace-v1",
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          try {
            return window.localStorage.getItem(name);
          } catch {
            return null;
          }
        },
        setItem: (name, value) => {
          try {
            window.localStorage.setItem(name, value);
          } catch {
            // Avoid QuotaExceededError crashing the editor when large attachments exist
          }
        },
        removeItem: (name) => {
          try {
            window.localStorage.removeItem(name);
          } catch {
            // Ignore
          }
        },
      })),
      partialize: (state) => ({
        notes: state.notes,
        blocksByNote: state.blocksByNote,
        metaByNote: state.metaByNote,
        folders: state.folders,
        lastSyncedAt: state.lastSyncedAt,
      }),
    },
  ),
);

supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") {
    useNotesStore.getState().reset();
  }
});
