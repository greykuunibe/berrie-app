import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  NotesSidebar,
  NotesGallery,
  NoteEditor,
  type NotesFilterView,
} from "@components/notes";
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
  const openOrCreateDailyNote = useNotesStore((s) => s.openOrCreateDailyNote);
  const selectNote = useNotesStore((s) => s.selectNote);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeView, setActiveView] = useState<NotesFilterView>({ kind: "all" });
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  // If opened directly to a specific noteId (e.g. from global SearchBar or tab), select it
  useEffect(() => {
    if (!initialNoteId) return;
    const match = notes.find((n) => n.id === initialNoteId && !n.is_deleted);
    if (match && currentNote?.id !== match.id) {
      selectNote(match);
      void loadBlocks(match.id);
    }
  }, [initialNoteId, notes, currentNote?.id, selectNote, loadBlocks]);

  const handleOpenNote = useCallback(
    (note: Note) => {
      selectNote(note);
      void loadBlocks(note.id);
    },
    [selectNote, loadBlocks],
  );

  const handleCreateNote = useCallback(
    (templateId?: string) => {
      const folderId = activeView.kind === "folder" ? activeView.folderId : null;
      void createNote(undefined, { templateId: templateId ?? "blank", folderId });
    },
    [activeView, createNote],
  );

  const handleOpenDailyNote = useCallback(() => {
    setActiveView({ kind: "daily" });
    void openOrCreateDailyNote();
  }, [openOrCreateDailyNote]);

  const handleSelectView = useCallback(
    (view: NotesFilterView) => {
      setActiveView(view);
      selectNote(null);
    },
    [selectNote],
  );

  // Keyboard shortcuts: Cmd/Ctrl+N creates a new note, Cmd/Ctrl+\ toggles sidebar
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleCreateNote("blank");
      } else if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setSidebarOpen((v) => !v);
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

  return (
    <div className="flex h-full w-full bg-surface-0 pb-2 pr-2 overflow-hidden">
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.div
            key="notes-sidebar"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: "16rem", opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", duration: 0.3, bounce: 0 }}
            className="shrink-0 overflow-hidden h-full"
          >
            <NotesSidebar
              activeView={activeView}
              onSelectView={handleSelectView}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onCreateNote={handleCreateNote}
              onOpenDailyNote={handleOpenDailyNote}
              onSelectNote={handleOpenNote}
              activeNoteId={activeNote?.id ?? null}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`flex flex-1 min-w-0 h-full ${sidebarOpen ? "" : "pl-2"}`}>
        {activeNote ? (
          <NoteEditor
            key={activeNote.id}
            note={activeNote}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
            onBackToGallery={() => selectNote(null)}
            onOpenNote={handleOpenNote}
          />
        ) : (
          <NotesGallery
            activeView={activeView}
            searchQuery={searchQuery}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
            onOpenNote={handleOpenNote}
            onCreateNote={handleCreateNote}
            onOpenDailyNote={handleOpenDailyNote}
          />
        )}
      </div>
    </div>
  );
}
