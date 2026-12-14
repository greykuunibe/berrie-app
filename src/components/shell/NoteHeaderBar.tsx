import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Menu, MenuItem } from "@components/primitives";
import {
  Copy,
  Download,
  Notes,
  PaperPlane,
} from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import { exportNoteToMarkdown, extractBlockPlainText } from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type { Note } from "@/types";

// ── NoteHeaderActions ─────────────────────────────────────────────────────────

interface NoteHeaderActionsProps {
  note: Note;
}

/**
 * Share actions for the active note.
 */
export function NoteHeaderActions({ note }: NoteHeaderActionsProps) {
  const [shareOpen, setShareOpen] = useState(false);

  const currentBlocks = useNotesStore(
    (s) => s.blocksByNote[note.id] ?? s.blocks,
  );

  // Close the share menu on Escape.
  useEffect(() => {
    if (!shareOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShareOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shareOpen]);

  const sortedBlocks = useMemo(
    () => [...currentBlocks].sort((a, b) => a.position - b.position),
    [currentBlocks],
  );

  const handleCopyMarkdown = useCallback(() => {
    const md = exportNoteToMarkdown(note.title, sortedBlocks);
    navigator.clipboard
      .writeText(md)
      .then(() => toast.success("Copied note as Markdown"))
      .catch(() => toast.error("Failed to copy note"));
    setShareOpen(false);
  }, [note.title, sortedBlocks]);

  const handleCopyPlainText = useCallback(() => {
    const body = sortedBlocks
      .map((b) => extractBlockPlainText(b))
      .filter(Boolean)
      .join("\n\n");
    const full = `${note.title || "Untitled"}${body ? `\n\n${body}` : ""}`;
    navigator.clipboard
      .writeText(full)
      .then(() => toast.success("Copied note text"))
      .catch(() => toast.error("Failed to copy note"));
    setShareOpen(false);
  }, [note.title, sortedBlocks]);

  const handleDownloadMarkdown = useCallback(() => {
    const md = exportNoteToMarkdown(note.title, sortedBlocks);
    const safeName = (note.title || "untitled")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName || "note"}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded Markdown file");
    setShareOpen(false);
  }, [note.title, sortedBlocks]);

  return (
    <div className="flex items-center gap-2">
      {/* Brand Share button + dropdown menu */}
      <div className="relative">
        {shareOpen && (
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShareOpen(false)}
          />
        )}
        <Button
          variant="brand"
          size="md"
          icon={PaperPlane}
          iconSize={16}
          onClick={() => setShareOpen((v) => !v)}
        >
          Share
        </Button>

        {shareOpen && (
          <div className="absolute right-0 top-[calc(100%+6px)] z-50">
            <Menu>
              <MenuItem
                icon={Copy}
                label="Copy as Markdown"
                onClick={handleCopyMarkdown}
              />
              <MenuItem
                icon={Notes}
                label="Copy plain text"
                onClick={handleCopyPlainText}
              />
              <MenuItem
                icon={Download}
                label="Download .md"
                onClick={handleDownloadMarkdown}
              />
            </Menu>
          </div>
        )}
      </div>
    </div>
  );
}
