import { useEffect, useState } from "react";
import { Button } from "@components/primitives";
import { toast } from "@/lib/toast";
import { useNotesStore } from "@/stores/notes.store";
import type { Note } from "@/types";

interface NoteRenameDialogProps {
  note: Note | null;
  onClose: () => void;
}

export function NoteRenameDialog({ note, onClose }: NoteRenameDialogProps) {
  const updateNote = useNotesStore((state) => state.updateNote);
  const [value, setValue] = useState("");

  useEffect(() => {
    setValue(note?.title ?? "");
  }, [note?.id, note?.title]);

  if (!note) return null;

  function handleCommitRename() {
    const trimmed = value.trim();
    void updateNote(note.id, { title: trimmed || "Untitled" });
    onClose();
    toast.success("Note renamed");
  }

  return (
    <div
      className="fixed inset-0 z-1000 flex items-center justify-center p-4 bg-black/20 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex flex-col gap-4 w-full max-w-sm p-5 rounded-2xl bg-surface-1 border border-border-gray-1 card-shadow"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="text-base font-semibold text-text-primary">Rename note</h2>
        <input
          type="text"
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") handleCommitRename();
            if (event.key === "Escape") onClose();
          }}
          placeholder="Note title"
          className="w-full h-10 px-3 rounded-xl bg-surface-0 border border-border-gray-1 text-sm text-text-primary outline-none focus:border-border-brand"
        />
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="brand" size="sm" onClick={handleCommitRename}>
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
