import { Fragment, useEffect, useMemo, useState } from "react";
import {
  Button,
  EmptyState,
  FeatureCover,
  FeatureCoverGrid,
} from "@components/primitives";
import {
  AppPageHeader,
  GalleryViewTransition,
  type AppPageView,
} from "@components/shell";
import { Delete, Notes as NotesIcon, Undo } from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import { buildNotePreview, formatRelativeTime } from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import { NoteFeatureContextMenu, getNoteBackdropBg } from "./NoteFeatureContextMenu";
import { NoteRenameDialog } from "./NoteRenameDialog";
import type { Note } from "@/types";

interface NotesGalleryProps {
  onOpenNote: (note: Note) => void;
  onCreateNote: () => void;
  showDeleted?: boolean;
}

export function NotesGallery({
  onOpenNote,
  onCreateNote,
  showDeleted = false,
}: NotesGalleryProps) {
  const notes = useNotesStore((s) => s.notes);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const notePreviewsById = useNotesStore((s) => s.notePreviewsById);
  const loadNotePreviews = useNotesStore((s) => s.loadNotePreviews);
  const restoreNote = useNotesStore((s) => s.restoreNote);
  const [view, setView] = useState<AppPageView>("grid");
  const [renamingNote, setRenamingNote] = useState<Note | null>(null);

  const visibleNotes = useMemo(() => {
    return notes
      .filter((n) =>
        showDeleted
          ? n.is_deleted
          : !n.is_deleted && !metaByNote[n.id]?.parentNoteId,
      )
      .sort((a, b) => {
        if (showDeleted) {
          return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
        }
        const aStar = metaByNote[a.id]?.isStarred ? 1 : 0;
        const bStar = metaByNote[b.id]?.isStarred ? 1 : 0;
        if (aStar !== bStar) return bStar - aStar;
        return (
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
        );
      });
  }, [notes, metaByNote, showDeleted]);

  async function handleRestore(note: Note) {
    await restoreNote(note.id);
    toast.success(`Restored "${note.title || "Untitled"}"`);
  }

  useEffect(() => {
    void loadNotePreviews(visibleNotes.map((note) => note.id)).catch(() => {
      toast.error("Couldn't load note previews");
    });
  }, [loadNotePreviews, visibleNotes]);

  return (
    <div className="relative w-full">
      <div className="relative w-full">
        <div className="w-full">
          <AppPageHeader
            title={showDeleted ? "Recently Deleted" : "All Notes"}
            view={view}
            onViewChange={setView}
          />

          {/* Notes grid */}
          {visibleNotes.length === 0 ? (
            <div className="flex items-center justify-center py-32">
              <EmptyState
                icon={showDeleted ? Delete : NotesIcon}
                title={showDeleted ? "Trash is empty" : "No notes yet"}
                description={
                  showDeleted
                    ? "Deleted notes will appear here."
                    : "Start a clean page to write study notes and link scripture."
                }
                action={showDeleted ? undefined : { label: "New Note", onClick: onCreateNote }}
              />
            </div>
          ) : (
            <GalleryViewTransition view={view}>
              {view === "grid" ? (
                <FeatureCoverGrid>
                  {visibleNotes.map((note) => {
                    const meta = metaByNote[note.id];
                    const noteBlocks = blocksByNote[note.id];
                    const preview =
                      (noteBlocks ? buildNotePreview(noteBlocks) : "") ||
                      notePreviewsById[note.id] ||
                      "";

                    const cover = (
                      <FeatureCover
                        type="note"
                        size="md"
                        fluid
                        title={note.title || "Untitled"}
                        preview={preview}
                        subtitle={`${showDeleted ? "Deleted" : "Updated"} ${formatRelativeTime(note.updated_at)}`}
                        surfaceColor={getNoteBackdropBg(meta?.backdrop)}
                        isFavorite={Boolean(meta?.isStarred)}
                        onClick={showDeleted ? undefined : () => onOpenNote(note)}
                        contextMenu={
                          !showDeleted
                            ? (close) => (
                                <NoteFeatureContextMenu
                                  note={note}
                                  close={close}
                                  onRename={() => setRenamingNote(note)}
                                />
                              )
                            : undefined
                        }
                      />
                    );

                    if (!showDeleted) {
                      return <Fragment key={note.id}>{cover}</Fragment>;
                    }
                    return (
                      <div key={note.id} className="w-full max-w-[250px]">
                        {cover}
                        <div className="mt-2 flex justify-end">
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={Undo}
                            onClick={() => void handleRestore(note)}
                          >
                            Restore
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </FeatureCoverGrid>
              ) : (
            <div className="overflow-x-auto pb-20">
              <div className="min-w-[640px]">
                <div className="grid grid-cols-[minmax(240px,1fr)_180px_180px] gap-4 border-b border-border-gray-1 px-3 pb-2 text-xs font-medium text-text-muted">
                  <span>Name</span>
                  <span>{showDeleted ? "Deleted" : "Last Updated"}</span>
                  <span>{showDeleted ? "Actions" : "Created"}</span>
                </div>
                <ul className="flex flex-col">
                  {visibleNotes.map((note) => {
                    const meta = metaByNote[note.id];
                    const noteBlocks = blocksByNote[note.id];
                    const preview =
                      (noteBlocks ? buildNotePreview(noteBlocks) : "") ||
                      notePreviewsById[note.id] ||
                      "";

                    if (showDeleted) {
                      return (
                        <li key={note.id}>
                          <div className="grid grid-cols-[minmax(240px,1fr)_180px_180px] items-center gap-4 border-b border-border-gray-1 px-3 py-2 transition-colors hover:bg-surface-2">
                            <div className="flex min-w-0 items-center gap-3">
                              <FeatureCover
                                type="note"
                                size="xxs"
                                title={note.title || "Untitled"}
                                preview={preview}
                                subtitle={`Deleted ${formatRelativeTime(note.updated_at)}`}
                                surfaceColor={getNoteBackdropBg(meta?.backdrop)}
                                isFavorite={Boolean(meta?.isStarred)}
                              />
                              <span className="truncate text-sm font-medium text-text-primary">
                                {note.title || "Untitled"}
                              </span>
                            </div>
                            <span className="text-sm text-text-muted">
                              {formatRelativeTime(note.updated_at)}
                            </span>
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={Undo}
                              onClick={() => void handleRestore(note)}
                            >
                              Restore
                            </Button>
                          </div>
                        </li>
                      );
                    }

                    return (
                      <li key={note.id}>
                        <div className="grid grid-cols-[minmax(240px,1fr)_180px_180px] items-center gap-4 border-b border-border-gray-1 px-3 py-2 transition-colors hover:bg-surface-2">
                          <div className="flex min-w-0 items-center gap-3">
                            <FeatureCover
                              type="note"
                              size="xxs"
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
                            <button
                              type="button"
                              onClick={() => onOpenNote(note)}
                              className="truncate text-left text-sm font-medium text-text-primary hover:underline focus-visible:outline-none focus-visible:underline"
                            >
                              {note.title || "Untitled"}
                            </button>
                          </div>
                          <span className="text-sm text-text-muted">
                            {formatRelativeTime(note.updated_at)}
                          </span>
                          <span className="text-sm text-text-muted">
                            {formatRelativeTime(note.created_at)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
              )}
            </GalleryViewTransition>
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
