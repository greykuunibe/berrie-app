import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FooterBlur } from "@components/primitives";
import { useNotesStore } from "@/stores/notes.store";
import { DEFAULT_NOTE_META, type BlockAlign, type BlockTint, type Note, type NoteBlockType, type NoteFont } from "@/types";
import { NoteOutlinePane } from "./NoteOutlinePane";
import { NoteBlockEditor, type NoteBlockEditorHandle } from "./NoteBlockEditor";
import { NoteInspector } from "./NoteInspector";
import type { SelectedBibleVerse } from "@/lib/verse-reference";

interface NoteEditorProps {
  note: Note;
  onBackToGallery: () => void;
  onOpenNote: (note: Note) => void;
}

const FONT_FAMILY_MAP: Record<NoteFont, string> = {
  sans: "var(--font-inter)",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

export function NoteEditor({
  note,
  onBackToGallery,
  onOpenNote,
}: NoteEditorProps) {
  const notes = useNotesStore((s) => s.notes);
  const blocks = useNotesStore((s) => s.blocksByNote[note.id] ?? s.blocks);
  const storedMeta = useNotesStore((s) => s.metaByNote[note.id]);
  const meta = useMemo(
    () => ({ ...DEFAULT_NOTE_META, ...(storedMeta ?? {}) }),
    [storedMeta],
  );

  const updateNote = useNotesStore((s) => s.updateNote);
  const updateNoteMeta = useNotesStore((s) => s.updateNoteMeta);
  const createNote = useNotesStore((s) => s.createNote);
  const updateBlock = useNotesStore((s) => s.updateBlock);
  const insertBlockAfter = useNotesStore((s) => s.insertBlockAfter);
  const undo = useNotesStore((s) => s.undo);
  const redo = useNotesStore((s) => s.redo);

  const editorRef = useRef<NoteBlockEditorHandle>(null);
  const canvasScrollRef = useRef<HTMLDivElement>(null);

  const [activeBlockId, setActiveBlockId] = useState<string | null>(
    () => blocks[0]?.id ?? null,
  );
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>("top");

  const sortedBlocks = useMemo(
    () => [...blocks].sort((a, b) => a.position - b.position),
    [blocks],
  );

  const activeBlock = useMemo(() => {
    if (activeBlockId) {
      const found = sortedBlocks.find((b) => b.id === activeBlockId);
      if (found) return found;
    }
    return sortedBlocks[0] ?? null;
  }, [activeBlockId, sortedBlocks]);

  // Parent note lookup when viewing a nested sub-page
  const parentNote = useMemo(() => {
    if (!meta.parentNoteId) return null;
    return notes.find((n) => n.id === meta.parentNoteId && !n.is_deleted) ?? null;
  }, [meta.parentNoteId, notes]);

  // Unified Undo / Redo keyboard shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, Ctrl/Cmd+Y)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          void redo(note.id);
        } else {
          void undo(note.id);
        }
      } else if (key === "y" && !e.shiftKey) {
        e.preventDefault();
        void redo(note.id);
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [note.id, redo, undo]);

  // Sync outline highlight as the user scrolls the center canvas
  useEffect(() => {
    const container = canvasScrollRef.current;
    if (!container) return;

    function onScroll() {
      if (!container) return;
      if (container.scrollTop < 48) {
        setActiveHeadingId("top");
        return;
      }
      const containerTop = container.getBoundingClientRect().top;
      const headingEls = container.querySelectorAll<HTMLElement>("[data-block-id]");
      let closestId: string | null = "top";
      for (const el of headingEls) {
        const id = el.dataset.blockId;
        if (!id) continue;
        const blk = sortedBlocks.find((b) => b.id === id);
        if (
          !blk ||
          !["title", "subtitle", "h1", "h2", "h3"].includes(blk.type)
        ) {
          continue;
        }
        const rect = el.getBoundingClientRect();
        if (rect.top - containerTop <= 140) {
          closestId = id;
        }
      }
      setActiveHeadingId(closestId);
    }

    container.addEventListener("scroll", onScroll, { passive: true });
    return () => container.removeEventListener("scroll", onScroll);
  }, [sortedBlocks]);

  const handleBack = useCallback(() => {
    if (parentNote) {
      onOpenNote(parentNote);
    } else {
      onBackToGallery();
    }
  }, [onBackToGallery, onOpenNote, parentNote]);

  const handleTitleChange = useCallback(
    (nextTitle: string) => {
      void updateNote(note.id, { title: nextTitle });
    },
    [note.id, updateNote],
  );

  const handleJumpToTop = useCallback(() => {
    setActiveHeadingId("top");
    canvasScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleJumpToBlock = useCallback((blockId: string) => {
    setActiveHeadingId(blockId);
    setActiveBlockId(blockId);
    editorRef.current?.scrollToBlock(blockId);
  }, []);

  const handleCreateSubPage = useCallback(
    async (afterBlockId: string | null) => {
      const child = await createNote("Untitled Page", {
        parentNoteId: note.id,
        folderId: meta.folderId,
      });
      if (!child) return;
      // Restore focus on the parent note and place the inline Page block
      useNotesStore.getState().selectNote(note);
      const targetId = afterBlockId ?? activeBlock?.id ?? null;
      const latestBlocks = useNotesStore.getState().blocksByNote[note.id] ?? [];
      const targetBlock = targetId
        ? latestBlocks.find((b) => b.id === targetId)
        : undefined;
      const isTargetEmptyText =
        targetBlock?.type === "text" &&
        (typeof targetBlock.content?.text !== "string" ||
          targetBlock.content.text.trim().length === 0);

      if (isTargetEmptyText && targetBlock) {
        await updateBlock(targetBlock.id, {
          type: "page",
          content: {
            childNoteId: child.id,
            title: child.title,
          },
        });
        setActiveBlockId(targetBlock.id);
        return;
      }

      const inserted = await insertBlockAfter(note.id, targetId, "page", {
        childNoteId: child.id,
        title: child.title,
      });
      if (inserted) setActiveBlockId(inserted.id);
    },
    [activeBlock?.id, createNote, insertBlockAfter, meta.folderId, note, updateBlock],
  );

  const handleOpenSubPage = useCallback(
    (childNoteId: string) => {
      const target = notes.find((n) => n.id === childNoteId && !n.is_deleted);
      if (target) onOpenNote(target);
    },
    [notes, onOpenNote],
  );

  const handleFormatBlockType = useCallback(
    (type: NoteBlockType) => {
      if (!activeBlock) return;
      void updateBlock(activeBlock.id, { type });
      editorRef.current?.focusBlock(activeBlock.id);
    },
    [activeBlock, updateBlock],
  );

  const handleToggleInlineFormat = useCallback(
    (flag: "bold" | "underline" | "italic" | "strikethrough") => {
      if (!activeBlock) return;
      void updateBlock(activeBlock.id, {
        content: {
          ...activeBlock.content,
          [flag]: !activeBlock.content?.[flag],
        },
      });
    },
    [activeBlock, updateBlock],
  );

  const handleSetBlockAlign = useCallback(
    (align: BlockAlign) => {
      if (!activeBlock) return;
      void updateBlock(activeBlock.id, {
        content: { ...activeBlock.content, align },
      });
    },
    [activeBlock, updateBlock],
  );

  const handleSetBlockTextColor = useCallback(
    (color: BlockTint) => {
      if (!activeBlock) return;
      const content: Record<string, unknown> = {
        ...activeBlock.content,
        textColor: color,
      };
      delete content.tint;
      void updateBlock(activeBlock.id, {
        content,
      });
    },
    [activeBlock, updateBlock],
  );

  const handleInsertVerseDirect = useCallback(
    (verse: SelectedBibleVerse) => {
      void editorRef.current?.insertBlockAtActive("bible_verse", { ...verse });
    },
    [],
  );

  const fontFamily = FONT_FAMILY_MAP[meta.font] ?? FONT_FAMILY_MAP.sans;

  return (
    <div className="flex flex-row h-full w-full pb-2 bg-surface-0 overflow-hidden">
      {/* Left SidePane: In-note navigation (Back + Headings Outline) */}
      <NoteOutlinePane
        noteTitle={note.title}
        backLabel={parentNote ? parentNote.title || "Parent Page" : "All Notes"}
        blocks={sortedBlocks}
        activeHeadingId={activeHeadingId}
        onBack={handleBack}
        onJumpToTop={handleJumpToTop}
        onJumpToBlock={handleJumpToBlock}
      />

      {/* Center Canvas: Paper document surface matching Figma Canvas */}
      <main className="relative flex-1 min-w-0 h-full bg-surface-1 border border-border-gray-1 rounded-2xl overflow-hidden flex flex-col">
        <div
          ref={canvasScrollRef}
          className="flex-1 overflow-y-auto pt-14 lg:pt-20 px-10 lg:px-22.5 pb-28"
          style={{ fontFamily }}
        >
          <div className="w-full max-w-180 mx-auto flex flex-col">
            {/* Document title header with bottom hairline */}
            <div className="pb-2 px-1 border-b border-border-gray-1">
              <input
                type="text"
                value={note.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    editorRef.current?.focusFirst();
                  }
                }}
                placeholder="Untitled"
                style={{ fontFamily }}
                className="w-full bg-transparent outline-none text-[32px] font-semibold leading-[42px] tracking-tight text-text-primary placeholder:text-text-muted/40"
              />
            </div>

            {/* Body blocks */}
            <div className="mt-4" style={{ fontFamily }}>
              <NoteBlockEditor
                ref={editorRef}
                noteId={note.id}
                blocks={sortedBlocks}
                activeBlockId={activeBlock?.id ?? null}
                onActiveBlockChange={setActiveBlockId}
                onOpenSubPage={handleOpenSubPage}
                onCreateSubPage={handleCreateSubPage}
              />
            </div>
          </div>
        </div>

        <FooterBlur surface={1} />
      </main>

      {/* Right SidePane: Insert | Format | References */}
      <NoteInspector
        meta={meta}
        blocks={sortedBlocks}
        activeBlock={activeBlock}
        onUpdateMeta={(updates) => updateNoteMeta(note.id, updates)}
        onInsertBlock={(type, content) =>
          void editorRef.current?.insertBlockAtActive(type, content)
        }
        onInsertTable={(rows, cols) =>
          void editorRef.current?.insertTable(rows, cols)
        }
        onOpenVersePicker={() => editorRef.current?.openVersePicker()}
        onOpenFilePicker={() => editorRef.current?.openFilePicker()}
        onCreateSubPage={() =>
          void handleCreateSubPage(activeBlock?.id ?? null)
        }
        onInsertVerseDirect={handleInsertVerseDirect}
        onFormatBlockType={handleFormatBlockType}
        onToggleInlineFormat={handleToggleInlineFormat}
        onSetBlockAlign={handleSetBlockAlign}
        onSetBlockTextColor={handleSetBlockTextColor}
        onJumpToBlock={handleJumpToBlock}
      />
    </div>
  );
}
