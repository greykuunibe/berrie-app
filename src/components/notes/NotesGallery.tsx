import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  ContextMenuPortal,
  EmptyState,
  FeatureCover,
  FooterBlur,
  MenuDivider,
  MenuItem,
} from "@components/primitives";
import {
  Color,
  Copy,
  Delete,
  Download,
  Edit,
  Favorite,
  More,
  Notes as NotesIcon,
} from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import {
  buildNotePreview,
  exportNoteToMarkdown,
  formatRelativeTime,
} from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type { Note, NoteBackdrop } from "@/types";

interface NotesGalleryProps {
  onOpenNote: (note: Note) => void;
  onCreateNote: () => void;
}

const BACKDROP_SWATCHES: Array<{
  id: NoteBackdrop;
  label: string;
  bg: string;
  swatch: string;
  border: string;
}> = [
  { id: "white", label: "White", bg: "var(--color-surface-1)", swatch: "#FFFFFF", border: "#D6D4D0" },
  { id: "cream", label: "Cream", bg: "#FEF9EE", swatch: "#FEF3C7", border: "#E5CF47" },
  { id: "sky", label: "Sky", bg: "#EFF6FF", swatch: "#DBEAFE", border: "#93C5FD" },
  { id: "sage", label: "Sage", bg: "#F0FDF4", swatch: "#DCFCE7", border: "#86EFAC" },
  { id: "rose", label: "Rose", bg: "#FFF1F2", swatch: "#FFE4E6", border: "#FDA4AF" },
];

function getBackdropBg(backdrop?: NoteBackdrop): string | undefined {
  if (!backdrop || backdrop === "white") return undefined;
  return BACKDROP_SWATCHES.find((b) => b.id === backdrop)?.bg;
}

export function NotesGallery({ onOpenNote, onCreateNote }: NotesGalleryProps) {
  const notes = useNotesStore((s) => s.notes);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const notePreviewsById = useNotesStore((s) => s.notePreviewsById);
  const loadNotePreviews = useNotesStore((s) => s.loadNotePreviews);
  const updateNote = useNotesStore((s) => s.updateNote);
  const updateNoteMeta = useNotesStore((s) => s.updateNoteMeta);
  const duplicateNote = useNotesStore((s) => s.duplicateNote);
  const deleteNote = useNotesStore((s) => s.deleteNote);

  const [ctxMenu, setCtxMenu] = useState<{
    noteId: string;
    x: number;
    y: number;
  } | null>(null);
  const [showColorRow, setShowColorRow] = useState(false);
  const [renamingNote, setRenamingNote] = useState<{
    id: string;
    value: string;
  } | null>(null);

  const closeMenu = useCallback(() => {
    setCtxMenu(null);
    setShowColorRow(false);
  }, []);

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

  const activeCtxNote = useMemo(() => {
    if (!ctxMenu) return null;
    return notes.find((n) => n.id === ctxMenu.noteId && !n.is_deleted) ?? null;
  }, [ctxMenu, notes]);

  const handleExportMarkdown = useCallback(
    (note: Note) => {
      const blocks = blocksByNote[note.id] ?? [];
      const md = exportNoteToMarkdown(note.title, blocks);
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(note.title || "note").replace(/[^a-z0-9-_]+/gi, "_")}.md`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported Markdown");
      closeMenu();
    },
    [blocksByNote, closeMenu],
  );

  const handleCommitRename = useCallback(() => {
    if (!renamingNote) return;
    const trimmed = renamingNote.value.trim();
    void updateNote(renamingNote.id, { title: trimmed || "Untitled" });
    setRenamingNote(null);
    toast.success("Note renamed");
  }, [renamingNote, updateNote]);

  const activeMeta = activeCtxNote ? metaByNote[activeCtxNote.id] : undefined;

  return (
    <div className="relative h-full w-full">
      <div className="relative h-full w-full bg-surface-1  overflow-hidden">
        <div className="h-full overflow-y-auto py-14 px-12 lg:px-24">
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
                const isMenuOpen = ctxMenu?.noteId === note.id;
                const noteBlocks = blocksByNote[note.id];
                const preview =
                  noteBlocks === undefined
                    ? notePreviewsById[note.id] ?? ""
                    : buildNotePreview(noteBlocks);

                return (
                  <div
                    key={note.id}
                    className="group relative transition-transform duration-150 hover:-translate-y-0.5"
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowColorRow(false);
                      setCtxMenu({
                        noteId: note.id,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                  >
                    <FeatureCover
                      type="note"
                      size="lg"
                      title={note.title || "Untitled"}
                      preview={preview}
                      subtitle={`Updated ${formatRelativeTime(note.updated_at)}`}
                      surfaceColor={getBackdropBg(meta?.backdrop)}
                      isFavorite={Boolean(meta?.isStarred)}
                      onClick={() => onOpenNote(note)}
                    />

                    {/* Subtle hover trigger that opens the same context menu */}
                    <div
                      className={`absolute top-5 right-5 z-20 transition-opacity ${
                        isMenuOpen
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                      }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="primary"
                        size="sm"
                        icon={More}
                        iconButton
                        iconSize={16}
                        iconColor="muted"
                        aria-label="Note actions"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setShowColorRow(false);
                          setCtxMenu(
                            isMenuOpen
                              ? null
                              : {
                                  noteId: note.id,
                                  x: rect.right - 200,
                                  y: rect.bottom + 6,
                                },
                          );
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <FooterBlur />
      </div>

      {/* Right-click ContextMenu matching Figma Note FeatureCover Menu */}
      <ContextMenuPortal
        open={Boolean(ctxMenu && activeCtxNote)}
        position={{ x: ctxMenu?.x ?? 0, y: ctxMenu?.y ?? 0 }}
        onClose={closeMenu}
      >
        {activeCtxNote && (
          <>
            <MenuItem
              icon={Download}
              label="Export Markdown"
              onClick={() => handleExportMarkdown(activeCtxNote)}
            />
            <MenuItem
              icon={Color}
              label="Color"
              variant={showColorRow ? "hovered" : "ghost"}
              onClick={() => setShowColorRow((v) => !v)}
            />
            {showColorRow && (
              <div className="flex items-center justify-between gap-1.5 w-full px-1 py-1">
                {BACKDROP_SWATCHES.map((swatch) => {
                  const selected =
                    (activeMeta?.backdrop ?? "white") === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.label}
                      aria-label={`Set cover color ${swatch.label}`}
                      onClick={() => {
                        updateNoteMeta(activeCtxNote.id, {
                          backdrop: swatch.id,
                        });
                        closeMenu();
                      }}
                      className="w-6 h-6 rounded-full cursor-pointer transition-transform hover:scale-110"
                      style={{
                        backgroundColor: swatch.swatch,
                        border: `1.5px solid ${swatch.border}`,
                        outline: selected
                          ? "2px solid var(--color-border-brand)"
                          : undefined,
                        outlineOffset: selected ? 1 : undefined,
                      }}
                    />
                  );
                })}
              </div>
            )}
            <MenuItem
              icon={Favorite}
              label={
                activeMeta?.isStarred
                  ? "Remove favorite"
                  : "Add to favorites"
              }
              onClick={() => {
                const next = !activeMeta?.isStarred;
                updateNoteMeta(activeCtxNote.id, { isStarred: next });
                toast.success(
                  next ? "Added to favorites" : "Removed from favorites",
                );
                closeMenu();
              }}
            />
            <MenuItem
              icon={Copy}
              label="Duplicate"
              onClick={() => {
                void duplicateNote(activeCtxNote.id);
                toast.success("Note duplicated");
                closeMenu();
              }}
            />
            <MenuItem
              icon={Edit}
              label="Rename"
              onClick={() => {
                setRenamingNote({
                  id: activeCtxNote.id,
                  value: activeCtxNote.title,
                });
                closeMenu();
              }}
            />
            <MenuDivider />
            <MenuItem
              icon={Delete}
              label="Delete note"
              danger
              onClick={() => {
                void deleteNote(activeCtxNote.id);
                toast.success("Note deleted");
                closeMenu();
              }}
            />
          </>
        )}
      </ContextMenuPortal>

      {/* Inline Rename dialog */}
      {renamingNote && (
        <div
          className="fixed inset-0 z-1000 flex items-center justify-center p-4 bg-black/20 backdrop-blur-[2px]"
          onClick={() => setRenamingNote(null)}
        >
          <div
            className="flex flex-col gap-4 w-full max-w-sm p-5 rounded-2xl bg-surface-1 border border-border-gray-1 card-shadow"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-text-primary">
              Rename note
            </h2>
            <input
              type="text"
              autoFocus
              value={renamingNote.value}
              onChange={(e) =>
                setRenamingNote((prev) =>
                  prev ? { ...prev, value: e.target.value } : null,
                )
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCommitRename();
                if (e.key === "Escape") setRenamingNote(null);
              }}
              placeholder="Note title"
              className="w-full h-10 px-3 rounded-xl bg-surface-0 border border-border-gray-1 text-sm text-text-primary outline-none focus:border-border-brand"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRenamingNote(null)}
              >
                Cancel
              </Button>
              <Button variant="brand" size="sm" onClick={handleCommitRename}>
                Save
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
