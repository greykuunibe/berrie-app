import { useEffect, useMemo, useState } from "react";
import { Button, EmptyState, FeatureCover, FooterBlur, Menu, MenuItem } from "@components/primitives";
import { Notes as NotesIcon, More, Copy, Download, Delete } from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import { exportNoteToMarkdown, formatRelativeTime } from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type { Note } from "@/types";

interface NotesGalleryProps {
  onOpenNote: (note: Note) => void;
  onCreateNote: () => void;
}

export function NotesGallery({ onOpenNote, onCreateNote }: NotesGalleryProps) {
  const notes = useNotesStore((s) => s.notes);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const duplicateNote = useNotesStore((s) => s.duplicateNote);
  const deleteNote = useNotesStore((s) => s.deleteNote);

  const [menuNoteId, setMenuNoteId] = useState<string | null>(null);

  useEffect(() => {
    if (!menuNoteId) return;
    function onDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-note-card-menu]")) {
        setMenuNoteId(null);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuNoteId]);

  const visibleNotes = useMemo(() => {
    return notes
      .filter((n) => !n.is_deleted && !metaByNote[n.id]?.parentNoteId)
      .sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
      );
  }, [notes, metaByNote]);

  function handleExportMarkdown(note: Note) {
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
    setMenuNoteId(null);
  }

  return (
    <div className="relative h-full w-full px-2 pb-2 bg-surface-0">
      <div className="relative h-full w-full bg-surface-1 border border-border-gray-1 rounded-2xl overflow-hidden">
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
                const isMenuOpen = menuNoteId === note.id;
                return (
                  <div
                    key={note.id}
                    className="group relative transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <FeatureCover
                      type="note"
                      size="lg"
                      title={note.title || "Untitled"}
                      subtitle={`Updated ${formatRelativeTime(note.updated_at)}`}
                      onClick={() => onOpenNote(note)}
                    />

                    {/* Subtle card actions button */}
                    <div
                      data-note-card-menu=""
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
                        onClick={() =>
                          setMenuNoteId(isMenuOpen ? null : note.id)
                        }
                      />

                      {isMenuOpen && (
                        <div className="absolute right-0 top-[calc(100%+6px)] z-50">
                          <Menu>
                            <MenuItem
                              icon={Copy}
                              label="Duplicate"
                              onClick={() => {
                                void duplicateNote(note.id);
                                setMenuNoteId(null);
                              }}
                            />
                            <MenuItem
                              icon={Download}
                              label="Export Markdown"
                              onClick={() => handleExportMarkdown(note)}
                            />
                            <MenuItem
                              icon={Delete}
                              label="Delete"
                              onClick={() => {
                                void deleteNote(note.id);
                                toast.success("Note deleted");
                                setMenuNoteId(null);
                              }}
                            />
                          </Menu>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <FooterBlur />
      </div>
    </div>
  );
}
