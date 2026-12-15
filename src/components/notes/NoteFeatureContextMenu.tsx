import { useState } from "react";
import { MenuDivider, MenuItem } from "@components/primitives";
import {
  Color,
  Copy,
  Delete,
  Download,
  Edit,
  Favorite,
} from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import {
  exportNoteToMarkdown,
} from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type { Note, NoteBackdrop } from "@/types";

export const NOTE_BACKDROP_SWATCHES: Array<{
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

export function getNoteBackdropBg(backdrop?: NoteBackdrop): string | undefined {
  if (!backdrop || backdrop === "white") return undefined;
  return NOTE_BACKDROP_SWATCHES.find((swatch) => swatch.id === backdrop)?.bg;
}

interface NoteFeatureContextMenuProps {
  note: Note;
  close: () => void;
  onRename: () => void;
}

export function NoteFeatureContextMenu({
  note,
  close,
  onRename,
}: NoteFeatureContextMenuProps) {
  const meta = useNotesStore((state) => state.metaByNote[note.id]);
  const blocks = useNotesStore((state) => state.blocksByNote[note.id] ?? []);
  const updateNoteMeta = useNotesStore((state) => state.updateNoteMeta);
  const duplicateNote = useNotesStore((state) => state.duplicateNote);
  const deleteNote = useNotesStore((state) => state.deleteNote);
  const [showColorRow, setShowColorRow] = useState(false);

  function handleExportMarkdown() {
    const markdown = exportNoteToMarkdown(note.title, blocks);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(note.title || "note").replace(/[^a-z0-9-_]+/gi, "_")}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Exported Markdown");
    close();
  }

  return (
    <>
      <MenuItem icon={Download} label="Export Markdown" onClick={handleExportMarkdown} />
      <MenuItem
        icon={Color}
        label="Color"
        variant={showColorRow ? "hovered" : "ghost"}
        onClick={() => setShowColorRow((value) => !value)}
      />
      {showColorRow && (
        <div className="flex items-center justify-between gap-1.5 w-full px-1 py-1">
          {NOTE_BACKDROP_SWATCHES.map((swatch) => {
            const selected = (meta?.backdrop ?? "white") === swatch.id;
            return (
              <button
                key={swatch.id}
                type="button"
                title={swatch.label}
                aria-label={`Set cover color ${swatch.label}`}
                onClick={() => {
                  updateNoteMeta(note.id, { backdrop: swatch.id });
                  close();
                }}
                className="w-6 h-6 rounded-full cursor-pointer transition-transform hover:scale-110"
                style={{
                  backgroundColor: swatch.swatch,
                  border: `1.5px solid ${swatch.border}`,
                  outline: selected ? "2px solid var(--color-border-brand)" : undefined,
                  outlineOffset: selected ? 1 : undefined,
                }}
              />
            );
          })}
        </div>
      )}
      <MenuItem
        icon={Favorite}
        label={meta?.isStarred ? "Remove favorite" : "Add to favorites"}
        onClick={() => {
          const next = !meta?.isStarred;
          updateNoteMeta(note.id, { isStarred: next });
          toast.success(next ? "Added to favorites" : "Removed from favorites");
          close();
        }}
      />
      <MenuItem
        icon={Copy}
        label="Duplicate"
        onClick={() => {
          void duplicateNote(note.id);
          toast.success("Note duplicated");
          close();
        }}
      />
      <MenuItem
        icon={Edit}
        label="Rename"
        onClick={() => {
          onRename();
          close();
        }}
      />
      <MenuDivider />
      <MenuItem
        icon={Delete}
        label="Delete note"
        danger
        onClick={() => {
          void deleteNote(note.id);
          toast.success("Note deleted");
          close();
        }}
      />
    </>
  );
}
