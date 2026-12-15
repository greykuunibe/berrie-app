import { useEffect, useMemo, useState } from "react";
import {
  Button,
  EmptyState,
  FeatureCover,
} from "@components/primitives";
import { Notes as NotesIcon } from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import { buildNotePreview, formatRelativeTime } from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import { NoteFeatureContextMenu, getNoteBackdropBg } from "./NoteFeatureContextMenu";
import { NoteRenameDialog } from "./NoteRenameDialog";
import type { Note } from "@/types";

interface NotesGalleryProps {
  onOpenNote: (note: Note) => void;
  onCreateNote: () => void;
}

export function NotesGallery({ onOpenNote, onCreateNote }: NotesGalleryProps) {
  const notes = useNotesStore((s) => s.notes);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const notePreviewsById = useNotesStore((s) => s.notePreviewsById);
  const loadNotePreviews = useNotesStore((s) => s.loadNotePreviews);
  const [renamingNote, setRenamingNote] = useState<Note | null>(null);

  const visibleNotes = useMemo(() => {
    return notes
      .filter((n) => !n.is_deleted && !metaByNote[n.id]?.parentNoteId)
      .sort((a, b) => {
        const aStar = metaByNote[a.id]?.isStarred ? 1 : 0;
        const bStar = metaByNote[b.id]?.isStarred ? 1 : 0;
        if (aStar !== bStar) return bStar - aStar;
        return (
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        );
      });
  }, [notes, metaByNote]);

  useEffect(() => {
    void loadNotePreviews(visibleNotes.map((note) => note.id)).catch(() => {
      toast.error("Couldn't load note previews");
    });
  }, [loadNotePreviews, visibleNotes]);

  return (
    <div className="relative w-full">
      <div className="relative w-full">
        <div className="w-full">
          {/* Header row — mirrors BibleLibrary (title left, brand CTA right) */}
          <div className="flex items-center justify-between gap-4 pb-10">
            <h1 className="text-[28px] font-medium text-text-primary leading-9 tracking-tight">
              All Notes
            </h1>
            <Button variant="brand" size="md" onClick={onCreateNote}>
              New Note
            </Button>
          </div>

          {/* Notes grid */}
          {visibleNotes.length === 0 ? (
            <div className="flex items-center justify-center py-32">
              <EmptyState
                icon={NotesIcon}
                title="No notes yet"
                description="Start a clean page to write study notes and link scripture."
                action={{ label: "New Note", onClick: onCreateNote }}
              />
            </div>
          ) : (
            <div className="flex flex-wrap gap-6 pb-20">
              {visibleNotes.map((note) => {
                const meta = metaByNote[note.id];
                const noteBlocks = blocksByNote[note.id];
                const preview =
                  (noteBlocks ? buildNotePreview(noteBlocks) : "") ||
                  notePreviewsById[note.id] ||
                  "";

                return (
                  <div key={note.id} className="relative">
                    <FeatureCover
                      type="note"
                      size="md"
                      title={note.title || "Untitled"}
                      preview={preview}
                      subtitle={`Updated ${formatRelativeTime(note.updated_at)}`}
                      surfaceColor={getNoteBackdropBg(meta?.backdrop)}
                      isFavorite={Boolean(meta?.isStarred)}
                      onClick={() => onOpenNote(note)}
                      contextMenu={(close) => (
                        <NoteFeatureContextMenu
                          note={note}
                          close={close}
                          onRename={() => setRenamingNote(note)}
                        />
                      )}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      <NoteRenameDialog
        note={renamingNote}
        onClose={() => setRenamingNote(null)}
      />
    </div>
  );
}
