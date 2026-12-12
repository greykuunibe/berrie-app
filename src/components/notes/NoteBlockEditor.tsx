import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  GripVertical,
  ChevronRight,
  BookOpen,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Check,
} from "lucide-react";
import { useNotesStore } from "@/stores/notes.store";
import { useTabsStore } from "@/stores/tabs.store";
import { toast } from "@/lib/toast";
import type { BlockTint, Note, NoteBlock, NoteBlockType } from "@/types";
import { BibleVersePickerModal, type SelectedBibleVerse } from "./BibleVersePickerModal";
import { SLASH_COMMANDS, type BlockOption } from "./block-options";

const BLOCK_TINTS: Record<BlockTint, { label: string; bg: string; border: string; swatch: string }> = {
  none:    { label: "None",    bg: "transparent", border: "transparent", swatch: "#ffffff" },
  neutral: { label: "Stone",   bg: "#f5f5f4",     border: "#e6e5e2",     swatch: "#e7e5e4" },
  blue:    { label: "Sky",     bg: "#eff6ff",     border: "#bfdbfe",     swatch: "#93c5fd" },
  amber:   { label: "Amber",   bg: "#fffbeb",     border: "#fde68a",     swatch: "#fcd34d" },
  green:   { label: "Sage",    bg: "#f0fdf4",     border: "#bbf7d0",     swatch: "#86efac" },
  rose:    { label: "Rose",    bg: "#fff1f2",     border: "#fecdd3",     swatch: "#fda4af" },
  purple:  { label: "Violet",  bg: "#f5f3ff",     border: "#ddd6fe",     swatch: "#c4b5fd" },
};

// Auto-growing textarea that keeps height perfectly matched to content
function AutoTextarea({
  value,
  onChange,
  onKeyDown,
  placeholder,
  className,
  style,
  inputRef,
}: {
  value: string;
  onChange: (val: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={(el) => {
        localRef.current = el;
        inputRef?.(el);
      }}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      className={`w-full bg-transparent outline-none resize-none overflow-hidden ${className ?? ""}`}
      style={style}
    />
  );
}

interface NoteBlockEditorProps {
  noteId: string;
  blocks: NoteBlock[];
  onOpenSubPage: (subNote: Note) => void;
  registerFocusFirst?: (fn: () => void) => void;
  externalInsertRef?: React.MutableRefObject<((type: NoteBlockType) => void) | null>;
}

export function NoteBlockEditor({
  noteId,
  blocks,
  onOpenSubPage,
  registerFocusFirst,
  externalInsertRef,
}: NoteBlockEditorProps) {
  const insertBlockAfter = useNotesStore((s) => s.insertBlockAfter);
  const updateBlock = useNotesStore((s) => s.updateBlock);
  const deleteBlock = useNotesStore((s) => s.deleteBlock);
  const moveBlock = useNotesStore((s) => s.moveBlock);
  const createNote = useNotesStore((s) => s.createNote);
  const allNotes = useNotesStore((s) => s.notes);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const openTab = useTabsStore((s) => s.openTab);

  const inputRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const [menuBlockId, setMenuBlockId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [versePickerBlockId, setVersePickerBlockId] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Slash command menu state
  const [slashState, setSlashState] = useState<{
    blockId: string;
    query: string;
    selectedIdx: number;
  } | null>(null);

  const filteredSlash = slashState
    ? SLASH_COMMANDS.filter((cmd) => {
        const q = slashState.query.toLowerCase();
        if (!q) return true;
        return (
          cmd.label.toLowerCase().includes(q) ||
          cmd.keywords.some((k) => k.includes(q))
        );
      })
    : [];

  // Ensure every open note has at least one editable block
  useEffect(() => {
    if (blocks.length === 0) {
      void insertBlockAfter(noteId, null, "text", { text: "" });
    }
  }, [noteId, blocks.length, insertBlockAfter]);

  // Focus newly inserted or navigated block
  useEffect(() => {
    if (!pendingFocusId) return;
    const el = inputRefs.current.get(pendingFocusId);
    if (el) {
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
      setPendingFocusId(null);
    }
  }, [pendingFocusId, blocks]);

  // Expose focusFirst to NoteEditor (e.g. pressing Enter in the document title)
  useEffect(() => {
    registerFocusFirst?.(() => {
      const first = blocks[0];
      if (!first) return;
      const el = inputRefs.current.get(first.id);
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }, [blocks, registerFocusFirst]);

  async function spawnBlock(afterBlockId: string | null, type: NoteBlockType) {
    const spec = SLASH_COMMANDS.find((c) => c.type === type);
    const defaultContent = spec ? spec.defaultContent() : { text: "" };

    if (type === "page") {
      // Create a genuine nested child Note document for Craft's signature Sub-Page Card
      const child = await createNote("Untitled Sub-Page", {
        parentNoteId: noteId,
        meta: { icon: "📑" },
      });
      if (child) {
        defaultContent.childNoteId = child.id;
        defaultContent.title = child.title;
      }
    }

    const created = await insertBlockAfter(noteId, afterBlockId, type, defaultContent);
    if (created) {
      if (type === "bible_verse") {
        setVersePickerBlockId(created.id);
      } else if (type !== "divider" && type !== "table" && type !== "page") {
        setPendingFocusId(created.id);
      }
    }
  }

  // Expose external insert trigger (for the Craft right-side Insert Inspector!)
  useEffect(() => {
    if (!externalInsertRef) return;
    externalInsertRef.current = (type: NoteBlockType) => {
      const anchor = focusedBlockId ?? blocks[blocks.length - 1]?.id ?? null;
      void spawnBlock(anchor, type);
    };
    return () => {
      externalInsertRef.current = null;
    };
  });

  async function applySlashCommand(block: NoteBlock, cmd: BlockOption) {
    setSlashState(null);
    const nextContent = cmd.defaultContent();
    if (cmd.type === "page") {
      const child = await createNote("Untitled Sub-Page", {
        parentNoteId: noteId,
        meta: { icon: "📑" },
      });
      if (child) {
        nextContent.childNoteId = child.id;
        nextContent.title = child.title;
      }
    }
    await updateBlock(block.id, { type: cmd.type, content: nextContent });
    if (cmd.type === "bible_verse") {
      setVersePickerBlockId(block.id);
    } else if (cmd.type === "divider") {
      const next = await insertBlockAfter(noteId, block.id, "text", { text: "" });
      if (next) setPendingFocusId(next.id);
    } else if (cmd.type !== "table" && cmd.type !== "page") {
      setPendingFocusId(block.id);
    }
  }

  function handleTextChange(block: NoteBlock, raw: string) {
    // Markdown auto-conversion shortcuts on plain text blocks
    if (block.type === "text") {
      if (raw === "# ") {
        void updateBlock(block.id, { type: "h1", content: { ...block.content, text: "" } });
        return;
      }
      if (raw === "## ") {
        void updateBlock(block.id, { type: "h2", content: { ...block.content, text: "" } });
        return;
      }
      if (raw === "### ") {
        void updateBlock(block.id, { type: "h3", content: { ...block.content, text: "" } });
        return;
      }
      if (raw === "- " || raw === "* ") {
        void updateBlock(block.id, { type: "bullet", content: { ...block.content, text: "" } });
        return;
      }
      if (raw === "1. ") {
        void updateBlock(block.id, { type: "numbered", content: { ...block.content, text: "" } });
        return;
      }
      if (raw === "[] " || raw === "[ ] ") {
        void updateBlock(block.id, {
          type: "todo",
          content: { ...block.content, text: "", checked: false },
        });
        return;
      }
      if (raw === "> ") {
        void updateBlock(block.id, { type: "quote", content: { ...block.content, text: "" } });
        return;
      }
      if (raw === "---") {
        void updateBlock(block.id, { type: "divider", content: {} });
        void insertBlockAfter(noteId, block.id, "text", { text: "" }).then((b) => {
          if (b) setPendingFocusId(b.id);
        });
        return;
      }
      if (raw === "```") {
        void updateBlock(block.id, { type: "code", content: { text: "", language: "plain" } });
        return;
      }
    }

    // Slash command menu detection when line starts with "/"
    if (raw.startsWith("/")) {
      setSlashState({ blockId: block.id, query: raw.slice(1), selectedIdx: 0 });
    } else if (slashState?.blockId === block.id) {
      setSlashState(null);
    }

    void updateBlock(block.id, { content: { ...block.content, text: raw } });
  }

  function handleBlockKeyDown(
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    block: NoteBlock,
    index: number,
  ) {
    // Slash menu keyboard navigation
    if (slashState && slashState.blockId === block.id) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashState((s) =>
          s ? { ...s, selectedIdx: (s.selectedIdx + 1) % Math.max(1, filteredSlash.length) } : null,
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashState((s) =>
          s
            ? {
                ...s,
                selectedIdx:
                  (s.selectedIdx - 1 + Math.max(1, filteredSlash.length)) %
                  Math.max(1, filteredSlash.length),
              }
            : null,
        );
        return;
      }
      if (e.key === "Enter" && filteredSlash.length > 0) {
        e.preventDefault();
        const chosen = filteredSlash[slashState.selectedIdx] ?? filteredSlash[0];
        void applySlashCommand(block, chosen);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setSlashState(null);
        return;
      }
    }

    // Move block up/down with Alt+Arrow
    if (e.altKey && e.key === "ArrowUp" && index > 0) {
      e.preventDefault();
      void moveBlock(noteId, index, index - 1);
      return;
    }
    if (e.altKey && e.key === "ArrowDown" && index < blocks.length - 1) {
      e.preventDefault();
      void moveBlock(noteId, index, index + 1);
      return;
    }

    const text = typeof block.content.text === "string" ? block.content.text : "";

    // Enter creates new block (Shift+Enter inserts soft newline inside block)
    if (e.key === "Enter" && !e.shiftKey && block.type !== "code") {
      e.preventDefault();
      // Empty list/quote/callout exits formatting back to plain text
      if (
        !text &&
        (block.type === "bullet" ||
          block.type === "numbered" ||
          block.type === "todo" ||
          block.type === "quote")
      ) {
        void updateBlock(block.id, { type: "text", content: { text: "" } });
        return;
      }
      const nextType: NoteBlockType =
        block.type === "bullet" || block.type === "numbered" || block.type === "todo"
          ? block.type
          : "text";
      const nextContent =
        nextType === "todo" ? { text: "", checked: false } : { text: "" };
      void insertBlockAfter(noteId, block.id, nextType, nextContent).then((created) => {
        if (created) setPendingFocusId(created.id);
      });
      return;
    }

    // Backspace on empty block
    if (e.key === "Backspace" && !text) {
      if (block.type !== "text") {
        e.preventDefault();
        void updateBlock(block.id, { type: "text", content: { text: "" } });
        return;
      }
      if (blocks.length > 1) {
        e.preventDefault();
        const prev = blocks[index - 1];
        void deleteBlock(block.id);
        if (prev) setPendingFocusId(prev.id);
        return;
      }
    }

    // Arrow navigation across blocks
    const el = e.currentTarget;
    if (e.key === "ArrowUp" && el.selectionStart === 0 && el.selectionEnd === 0 && index > 0) {
      const prev = blocks[index - 1];
      const prevEl = prev ? inputRefs.current.get(prev.id) : null;
      if (prevEl) {
        e.preventDefault();
        prevEl.focus();
      }
    }
    if (
      e.key === "ArrowDown" &&
      el.selectionStart === el.value.length &&
      index < blocks.length - 1
    ) {
      const next = blocks[index + 1];
      const nextEl = next ? inputRefs.current.get(next.id) : null;
      if (nextEl) {
        e.preventDefault();
        nextEl.focus();
      }
    }
  }

  function handleVersePicked(verse: SelectedBibleVerse) {
    if (!versePickerBlockId) return;
    void updateBlock(versePickerBlockId, {
      type: "bible_verse",
      content: { ...verse },
    });
    setVersePickerBlockId(null);
  }

  function handleOpenVerseInReader(content: Record<string, unknown>) {
    const bId = Number(content.bookId);
    const ch = Number(content.chapter) || 1;
    const bName = typeof content.bookName === "string" ? content.bookName : `Book ${bId}`;
    if (!bId) return;
    localStorage.setItem(`berrie-pos-${bId}`, String(ch));
    openTab({ type: "reader", label: bName, params: { bookId: String(bId) } });
  }

  async function handleOpenPageBlock(block: NoteBlock) {
    const childId = typeof block.content.childNoteId === "string" ? block.content.childNoteId : null;
    const existing = childId ? allNotes.find((n) => n.id === childId && !n.is_deleted) : null;
    if (existing) {
      onOpenSubPage(existing);
      return;
    }
    const title = typeof block.content.title === "string" ? block.content.title : "Untitled Sub-Page";
    const created = await createNote(title, {
      parentNoteId: noteId,
      meta: { icon: (typeof block.content.icon === "string" ? block.content.icon : "📑") },
    });
    if (created) {
      await updateBlock(block.id, {
        content: { ...block.content, childNoteId: created.id, title: created.title },
      });
      onOpenSubPage(created);
    }
  }

  // Compute sequential numbering for numbered list blocks
  const numberedIndexById = useMemo(() => {
    const map = new Map<string, number>();
    let n = 0;
    for (const blk of blocks) {
      if (blk.type === "numbered") {
        n += 1;
        map.set(blk.id, n);
      } else {
        n = 0;
      }
    }
    return map;
  }, [blocks]);

  const activeVerseBlock = versePickerBlockId
    ? blocks.find((b) => b.id === versePickerBlockId)
    : null;

  return (
    <div className="flex flex-col gap-1 pb-24">
      {blocks.map((block, index) => {
        const runningNumber = numberedIndexById.get(block.id) ?? 1;
        const text = typeof block.content.text === "string" ? block.content.text : "";
        const tintKey = (block.content.tint as BlockTint) || "none";
        const tint = BLOCK_TINTS[tintKey] ?? BLOCK_TINTS.none;
        const isDragOver = dragOverIndex === index && dragIndex !== null && dragIndex !== index;

        return (
          <div
            key={block.id}
            data-block-id={block.id}
            draggable={dragIndex === index}
            onDragOver={(e) => {
              if (dragIndex === null) return;
              e.preventDefault();
              setDragOverIndex(index);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex !== null && dragIndex !== index) {
                void moveBlock(noteId, dragIndex, index);
              }
              setDragIndex(null);
              setDragOverIndex(null);
            }}
            onDragEnd={() => {
              setDragIndex(null);
              setDragOverIndex(null);
            }}
            className={[
              "group relative flex items-start gap-1 rounded-xl transition-colors",
              isDragOver ? "ring-2 ring-border-brand" : "",
            ].join(" ")}
            style={
              block.type !== "callout" && tintKey !== "none"
                ? {
                    backgroundColor: tint.bg,
                    border: `1px solid ${tint.border}`,
                    padding: "6px 10px",
                  }
                : undefined
            }
          >
            {/* Left hover gutter: + insert & drag/menu handle */}
            <div className="flex items-center gap-0.5 -ml-12 pt-1 w-11 justify-end shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity select-none">
              <button
                type="button"
                title="Add block below"
                onClick={() => void spawnBlock(block.id, "text")}
                className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-2 cursor-pointer"
              >
                <Plus size={13} />
              </button>
              <button
                type="button"
                title="Drag to reorder or click for block menu"
                onMouseDown={() => setDragIndex(index)}
                onMouseUp={() => setDragIndex(null)}
                onClick={() => setMenuBlockId(menuBlockId === block.id ? null : block.id)}
                className="p-1 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-2 cursor-grab active:cursor-grabbing"
              >
                <GripVertical size={13} />
              </button>
            </div>

            {/* Block body */}
            <div
              className="flex-1 min-w-0 relative"
              onFocus={() => setFocusedBlockId(block.id)}
            >
              {/* ── HEADINGS & PARAGRAPH ── */}
              {(block.type === "text" ||
                block.type === "title" ||
                block.type === "h1" ||
                block.type === "h2" ||
                block.type === "h3" ||
                block.type === "h4" ||
                block.type === "h5") && (
                <AutoTextarea
                  value={text}
                  onChange={(v) => handleTextChange(block, v)}
                  onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                  inputRef={(el) => {
                    if (el) inputRefs.current.set(block.id, el);
                    else inputRefs.current.delete(block.id);
                  }}
                  placeholder={
                    block.type === "h1"
                      ? "Heading 1"
                      : block.type === "h2"
                      ? "Heading 2"
                      : block.type === "h3"
                      ? "Heading 3"
                      : index === 0
                      ? "Write something, or type '/' for commands…"
                      : "Type '/' for commands…"
                  }
                  className={
                    block.type === "h1" || block.type === "title"
                      ? "text-2xl font-bold text-text-primary leading-tight tracking-tight pt-3 pb-1 placeholder:text-text-muted/45"
                      : block.type === "h2"
                      ? "text-xl font-semibold text-text-primary leading-snug tracking-tight pt-2.5 pb-0.5 placeholder:text-text-muted/45"
                      : block.type === "h3" || block.type === "h4" || block.type === "h5"
                      ? "text-base font-semibold text-text-primary leading-snug pt-2 placeholder:text-text-muted/45"
                      : "text-[15px] text-text-primary leading-7 py-0.5 placeholder:text-text-muted/45"
                  }
                />
              )}

              {/* ── TO-DO CHECKBOX ── */}
              {block.type === "todo" && (
                <div className="flex items-start gap-2.5 py-0.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={Boolean(block.content.checked)}
                    onClick={() =>
                      void updateBlock(block.id, {
                        content: { ...block.content, checked: !block.content.checked },
                      })
                    }
                    className={[
                      "mt-1.5 w-4 h-4 rounded-[5px] shrink-0 flex items-center justify-center border transition-colors cursor-pointer",
                      block.content.checked
                        ? "bg-brand border-brand text-text-inverted"
                        : "bg-surface-1 border-border-gray-2 hover:border-border-brand",
                    ].join(" ")}
                  >
                    {Boolean(block.content.checked) && <Check size={11} strokeWidth={3} />}
                  </button>
                  <AutoTextarea
                    value={text}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                    inputRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    placeholder="To-do item…"
                    className={[
                      "text-[15px] leading-7 placeholder:text-text-muted/45",
                      block.content.checked
                        ? "line-through text-text-muted"
                        : "text-text-primary",
                    ].join(" ")}
                  />
                </div>
              )}

              {/* ── BULLET LIST ── */}
              {block.type === "bullet" && (
                <div className="flex items-start gap-2.5 py-0.5 pl-1">
                  <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-text-primary/70 shrink-0" />
                  <AutoTextarea
                    value={text}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                    inputRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    placeholder="List item…"
                    className="text-[15px] text-text-primary leading-7 placeholder:text-text-muted/45"
                  />
                </div>
              )}

              {/* ── NUMBERED LIST ── */}
              {block.type === "numbered" && (
                <div className="flex items-start gap-2 py-0.5 pl-0.5">
                  <span className="text-[15px] leading-7 font-medium text-text-muted shrink-0 min-w-5 text-right select-none">
                    {runningNumber}.
                  </span>
                  <AutoTextarea
                    value={text}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                    inputRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    placeholder="List item…"
                    className="text-[15px] text-text-primary leading-7 placeholder:text-text-muted/45"
                  />
                </div>
              )}

              {/* ── TOGGLE COLLAPSIBLE ── */}
              {block.type === "toggle" && (
                <div className="flex flex-col py-0.5">
                  <div className="flex items-start gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void updateBlock(block.id, {
                          content: { ...block.content, open: !block.content.open },
                        })
                      }
                      className="mt-1.5 p-0.5 rounded hover:bg-surface-2 text-text-muted transition-transform cursor-pointer"
                    >
                      <ChevronRight
                        size={15}
                        className={`transition-transform ${block.content.open ? "rotate-90" : ""}`}
                      />
                    </button>
                    <AutoTextarea
                      value={text}
                      onChange={(v) => handleTextChange(block, v)}
                      onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                      inputRef={(el) => {
                        if (el) inputRefs.current.set(block.id, el);
                        else inputRefs.current.delete(block.id);
                      }}
                      placeholder="Toggle heading…"
                      className="text-[15px] font-medium text-text-primary leading-7 placeholder:text-text-muted/45"
                    />
                  </div>
                  {Boolean(block.content.open) && (
                    <div className="pl-6 mt-1 ml-2 border-l-2 border-border-gray-1">
                      <AutoTextarea
                        value={typeof block.content.body === "string" ? block.content.body : ""}
                        onChange={(v) =>
                          void updateBlock(block.id, { content: { ...block.content, body: v } })
                        }
                        placeholder="Add collapsible details…"
                        className="text-sm text-text-muted leading-6 placeholder:text-text-muted/45"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ── QUOTE ── */}
              {block.type === "quote" && (
                <div className="my-1.5 pl-4 py-1 border-l-[3px] border-brand">
                  <AutoTextarea
                    value={text}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                    inputRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    placeholder="Quote…"
                    className="text-base italic text-text-primary leading-7 placeholder:text-text-muted/45"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  />
                </div>
              )}

              {/* ── CRAFT CALLOUT CARD ── */}
              {block.type === "callout" && (
                <div
                  className="my-1.5 flex items-start gap-3 px-4 py-3 rounded-2xl border"
                  style={{
                    backgroundColor:
                      (BLOCK_TINTS[(block.content.tint as BlockTint) || "blue"] ?? BLOCK_TINTS.blue)
                        .bg,
                    borderColor:
                      (BLOCK_TINTS[(block.content.tint as BlockTint) || "blue"] ?? BLOCK_TINTS.blue)
                        .border,
                  }}
                >
                  <span className="text-lg leading-7 select-none shrink-0">
                    {typeof block.content.emoji === "string" ? block.content.emoji : "💡"}
                  </span>
                  <AutoTextarea
                    value={text}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                    inputRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    placeholder="Write a focus note or insight…"
                    className="text-[15px] text-text-primary leading-7 placeholder:text-text-muted/50"
                  />
                </div>
              )}

              {/* ── CODE BLOCK ── */}
              {block.type === "code" && (
                <div className="my-2 rounded-2xl bg-surface-0 border border-border-gray-1 overflow-hidden">
                  <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-border-gray-1 text-[11px] text-text-muted">
                    <span className="font-mono uppercase tracking-wider">Code</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(text).then(() => {
                          setCopiedCodeId(block.id);
                          setTimeout(() => setCopiedCodeId(null), 1500);
                        });
                      }}
                      className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                    >
                      {copiedCodeId === block.id ? <Check size={12} /> : <Copy size={12} />}
                      {copiedCodeId === block.id ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div className="p-3.5">
                    <AutoTextarea
                      value={text}
                      onChange={(v) =>
                        void updateBlock(block.id, { content: { ...block.content, text: v } })
                      }
                      onKeyDown={(e) => handleBlockKeyDown(e, block, index)}
                      inputRef={(el) => {
                        if (el) inputRefs.current.set(block.id, el);
                        else inputRefs.current.delete(block.id);
                      }}
                      placeholder="Write code or structured notes…"
                      className="font-mono text-xs text-text-primary leading-6 placeholder:text-text-muted/45"
                    />
                  </div>
                </div>
              )}

              {/* ── DIVIDER ── */}
              {block.type === "divider" && (
                <div className="py-3 flex items-center">
                  <hr className="w-full border-t border-border-gray-1" />
                </div>
              )}

              {/* ── INTERACTIVE TABLE ── */}
              {block.type === "table" && (() => {
                const rows: string[][] = Array.isArray(block.content.rows)
                  ? (block.content.rows as string[][])
                  : [
                      ["Column 1", "Column 2"],
                      ["", ""],
                    ];
                const updateCell = (rIdx: number, cIdx: number, val: string) => {
                  const next = rows.map((row, ri) =>
                    ri === rIdx ? row.map((cell, ci) => (ci === cIdx ? val : cell)) : row,
                  );
                  void updateBlock(block.id, { content: { ...block.content, rows: next } });
                };
                const addRow = () => {
                  const colCount = rows[0]?.length ?? 2;
                  void updateBlock(block.id, {
                    content: { ...block.content, rows: [...rows, Array(colCount).fill("")] },
                  });
                };
                const addCol = () => {
                  const next = rows.map((row, ri) => [
                    ...row,
                    ri === 0 ? `Col ${row.length + 1}` : "",
                  ]);
                  void updateBlock(block.id, { content: { ...block.content, rows: next } });
                };
                return (
                  <div className="my-2 flex flex-col gap-1.5">
                    <div className="overflow-x-auto rounded-xl border border-border-gray-1 bg-surface-1">
                      <table className="w-full border-collapse text-sm">
                        <tbody>
                          {rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className={rIdx === 0 ? "bg-surface-0 font-medium" : "border-t border-border-gray-1"}
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="border-r last:border-r-0 border-border-gray-1 px-3 py-2 min-w-28"
                                >
                                  <input
                                    type="text"
                                    value={cell}
                                    onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                                    placeholder={rIdx === 0 ? "Header" : "—"}
                                    className="w-full bg-transparent outline-none text-text-primary placeholder:text-text-muted/45"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-text-muted">
                      <button
                        type="button"
                        onClick={addRow}
                        className="px-2 py-0.5 rounded-md hover:bg-surface-2 hover:text-text-primary cursor-pointer"
                      >
                        + Row
                      </button>
                      <button
                        type="button"
                        onClick={addCol}
                        className="px-2 py-0.5 rounded-md hover:bg-surface-2 hover:text-text-primary cursor-pointer"
                      >
                        + Column
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* ── LIVE BIBLE VERSE CARD ── */}
              {block.type === "bible_verse" && (
                <div className="my-2 rounded-2xl bg-surface-0/80 border border-border-gray-1 p-4 flex flex-col gap-2.5 element-box-shadow">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-1 border border-border-gray-1 text-xs font-semibold text-text-brand">
                        <BookOpen size={12} />
                        {typeof block.content.reference === "string"
                          ? block.content.reference
                          : "Scripture"}
                      </span>
                      {typeof block.content.translation === "string" && (
                        <span className="text-[11px] font-medium text-text-muted">
                          {block.content.translation}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setVersePickerBlockId(block.id)}
                        className="px-2 py-1 rounded-lg text-[11px] font-medium text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-pointer"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenVerseInReader(block.content)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-text-brand hover:bg-surface-2 transition-colors cursor-pointer"
                      >
                        Open in Reader
                        <ExternalLink size={11} />
                      </button>
                    </div>
                  </div>
                  <p
                    className="text-base italic text-text-primary leading-relaxed"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    &ldquo;{typeof block.content.text === "string" ? block.content.text : ""}&rdquo;
                  </p>
                </div>
              )}

              {/* ── CRAFT NESTED SUB-PAGE CARD ── */}
              {block.type === "page" && (() => {
                const childId =
                  typeof block.content.childNoteId === "string"
                    ? block.content.childNoteId
                    : null;
                const childNote = childId ? allNotes.find((n) => n.id === childId) : null;
                const childBlocks = childId ? blocksByNote[childId] ?? [] : [];
                const displayTitle =
                  childNote?.title ||
                  (typeof block.content.title === "string" ? block.content.title : "Sub-Page");
                return (
                  <button
                    type="button"
                    onClick={() => void handleOpenPageBlock(block)}
                    className="my-2 w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-surface-1 border border-border-gray-1 hover:border-border-brand element-box-shadow text-left transition-all cursor-pointer group/page"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-surface-0 border border-border-gray-1 flex items-center justify-center text-lg shrink-0">
                        {typeof block.content.icon === "string" ? block.content.icon : "📑"}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-text-primary group-hover/page:text-text-brand transition-colors truncate">
                          {displayTitle}
                        </p>
                        <p className="text-xs text-text-muted truncate">
                          {childBlocks.length > 0
                            ? `${childBlocks.length} ${childBlocks.length === 1 ? "block" : "blocks"} · Nested Craft page`
                            : "Click to write inside this nested page"}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      size={16}
                      className="text-text-muted group-hover/page:text-text-brand group-hover/page:translate-x-0.5 transition-all shrink-0"
                    />
                  </button>
                );
              })()}

              {/* ── SLASH COMMAND POPOVER ── */}
              {slashState && slashState.blockId === block.id && (
                <div className="absolute left-0 top-full mt-1 z-50 w-72 max-h-80 overflow-y-auto rounded-2xl bg-surface-1 border border-border-gray-1 card-shadow p-1.5 flex flex-col gap-0.5">
                  <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Insert Block
                  </p>
                  {filteredSlash.length === 0 ? (
                    <p className="px-2.5 py-2 text-xs text-text-muted">No matching block</p>
                  ) : (
                    filteredSlash.map((cmd, idx) => {
                      const CmdIcon = cmd.icon;
                      const active = idx === slashState.selectedIdx;
                      return (
                        <button
                          key={cmd.type}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            void applySlashCommand(block, cmd);
                          }}
                          className={[
                            "flex items-center gap-2.5 w-full px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer",
                            active ? "bg-surface-2" : "hover:bg-surface-0",
                          ].join(" ")}
                        >
                          <span className="w-7 h-7 rounded-lg bg-surface-0 border border-border-gray-1 flex items-center justify-center text-text-primary shrink-0">
                            <CmdIcon size={14} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-text-primary">{cmd.label}</p>
                            <p className="text-[11px] text-text-muted truncate">
                              {cmd.description}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Block action menu (Turn into, Block tint, Duplicate, Move, Delete) */}
            {menuBlockId === block.id && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuBlockId(null)} />
                <div className="absolute -left-2 top-8 z-50 w-52 bg-surface-1 border border-border-gray-1 card-shadow rounded-2xl p-1.5 flex flex-col gap-1">
                  {/* Block tint swatches (Craft style!) */}
                  <div className="px-2 py-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                      Block Tint
                    </span>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {(Object.keys(BLOCK_TINTS) as BlockTint[]).map((tKey) => (
                        <button
                          key={tKey}
                          type="button"
                          title={BLOCK_TINTS[tKey].label}
                          onClick={() => {
                            void updateBlock(block.id, {
                              content: { ...block.content, tint: tKey },
                            });
                            setMenuBlockId(null);
                          }}
                          className="w-5 h-5 rounded-full border border-border-gray-2 cursor-pointer transition-transform hover:scale-110"
                          style={{
                            backgroundColor: BLOCK_TINTS[tKey].swatch,
                            outline:
                              tintKey === tKey ? "2px solid var(--color-border-brand)" : undefined,
                            outlineOffset: 1,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-border-gray-1" />

                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => {
                      setMenuBlockId(null);
                      void moveBlock(noteId, index, index - 1);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp size={13} />
                    Move up
                  </button>
                  <button
                    type="button"
                    disabled={index === blocks.length - 1}
                    onClick={() => {
                      setMenuBlockId(null);
                      void moveBlock(noteId, index, index + 1);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown size={13} />
                    Move down
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuBlockId(null);
                      void insertBlockAfter(noteId, block.id, block.type, { ...block.content });
                      toast.success("Block duplicated");
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                  >
                    <Copy size={13} />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuBlockId(null);
                      if (blocks.length === 1) {
                        void updateBlock(block.id, { type: "text", content: { text: "" } });
                      } else {
                        void deleteBlock(block.id);
                      }
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-danger hover:bg-danger-surface cursor-pointer"
                  >
                    <Trash2 size={13} />
                    Delete block
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}

      {/* Quick click area at bottom of page to append a new paragraph */}
      <div
        onClick={() => {
          const last = blocks[blocks.length - 1];
          if (last && last.type === "text" && !last.content.text) {
            inputRefs.current.get(last.id)?.focus();
          } else {
            void spawnBlock(last?.id ?? null, "text");
          }
        }}
        className="min-h-24 cursor-text"
      />

      {versePickerBlockId && (
        <BibleVersePickerModal
          initialBookId={
            typeof activeVerseBlock?.content.bookId === "number"
              ? activeVerseBlock.content.bookId
              : undefined
          }
          initialChapter={
            typeof activeVerseBlock?.content.chapter === "number"
              ? activeVerseBlock.content.chapter
              : undefined
          }
          initialVerse={
            typeof activeVerseBlock?.content.verse === "number"
              ? activeVerseBlock.content.verse
              : undefined
          }
          onSelect={handleVersePicked}
          onClose={() => setVersePickerBlockId(null)}
        />
      )}
    </div>
  );
}
