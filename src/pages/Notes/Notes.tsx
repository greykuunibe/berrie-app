import { useCallback, useEffect, useRef } from "react";
import { NotesGallery, NoteEditor } from "@components/notes";
import { useNotesStore } from "@/stores/notes.store";
import { useBibleBootstrap } from "@/hooks/useBible";
import type { Note } from "@/types";

interface NotesProps {
  initialNoteId?: string;
}

export function Notes({ initialNoteId }: NotesProps) {
  // Ensure Bible books/translations are bootstrapped for live verse embeds
  useBibleBootstrap();

  const notes = useNotesStore((s) => s.notes);
  const currentNote = useNotesStore((s) => s.currentNote);
  const loadNotes = useNotesStore((s) => s.loadNotes);
  const loadBlocks = useNotesStore((s) => s.loadBlocks);
  const createNote = useNotesStore((s) => s.createNote);
  const selectNote = useNotesStore((s) => s.selectNote);
  const appliedInitialNoteId = useRef<string | undefined>(undefined);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  // If opened directly to a specific noteId (e.g. from global SearchBar or tab), select it
  useEffect(() => {
    if (!initialNoteId || appliedInitialNoteId.current === initialNoteId) return;
    const match = notes.find((n) => n.id === initialNoteId && !n.is_deleted);
    if (!match) return;
    appliedInitialNoteId.current = initialNoteId;
    if (currentNote?.id === match.id) return;
    selectNote(match);
    void loadBlocks(match.id);
  }, [initialNoteId, notes, currentNote?.id, selectNote, loadBlocks]);

  const handleOpenNote = useCallback(
    (note: Note) => {
      selectNote(note);
      void loadBlocks(note.id);
    },
    [selectNote, loadBlocks],
  );

  const handleCreateNote = useCallback(() => {
    void createNote("Untitled");
  }, [createNote]);

  // Cmd/Ctrl+N creates a new note cleanly
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleCreateNote();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCreateNote]);

  // Keep currentNote synced with the latest object in `notes`
  const activeNote =
    currentNote && !currentNote.is_deleted
      ? notes.find((n) => n.id === currentNote.id && !n.is_deleted) ?? null
      : null;

  if (activeNote) {
    return (
      <NoteEditor
        key={activeNote.id}
        note={activeNote}
        onBackToGallery={() => selectNote(null)}
        onOpenNote={handleOpenNote}
      />
    );
  }

  return (
    <NotesGallery
      onOpenNote={handleOpenNote}
      onCreateNote={handleCreateNote}
    />
  );
}
