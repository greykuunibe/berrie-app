import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  Button,
  Icon,
  Menu,
  MenuDivider,
  MenuItem,
  VerseCard,
} from "@components/primitives";
import {
  NoteSelectToolbar,
  type NoteToolbarSwatch,
} from "@components/bible/TextSelectionPillToolbar";
import {
  Check,
  ChevronRight,
  Copy,
  Delete,
  DragHandle,
  Edit,
  More,
} from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useBibleStore } from "@/stores/bible.store";
import { fetchBooks, fetchTranslations, fetchVersesByRef } from "@/lib/bible.service";
import {
  formatVersePreview,
  getAtVerseSuggestion,
  parseAtVerseReference,
  resolveAtVerseReference,
  resolveVerseByIds,
} from "@/lib/verse-reference";
import {
  formatFileSize,
  getBlockTintStyle,
  NOTE_COLOR_SWATCHES,
} from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type {
  BlockAlign,
  BlockTint,
  NoteBlock,
  NoteBlockType,
  Translation,
  Verse,
} from "@/types";
import { SLASH_COMMANDS, type BlockOption } from "./block-options";
import {
  DividerBlock,
  FileBlock,
  PageBlock,
  SlashMenu,
  TableBlock,
} from "./NoteBlockPrimitives";

export interface NoteBlockEditorHandle {
  focusFirst: () => void;
  focusBlock: (blockId: string) => void;
  insertBlockAtActive: (
    type: NoteBlockType,
    content?: Record<string, unknown>,
  ) => Promise<void>;
  insertTable: (rows: number, cols: number) => Promise<void>;
  openVersePicker: () => void;
  openFilePicker: () => void;
  scrollToBlock: (blockId: string) => void;
}

interface NoteBlockEditorProps {
  noteId: string;
  blocks: NoteBlock[];
  activeBlockId: string | null;
  onActiveBlockChange: (blockId: string | null) => void;
  onOpenSubPage: (childNoteId: string) => void;
  onCreateSubPage: (afterBlockId: string | null) => Promise<void>;
}

const ALIGN_CLASS: Record<BlockAlign, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
  justify: "text-justify",
};

function getTextAreaTypography(type: NoteBlockType): string {
  switch (type) {
    case "title":
      return "text-[28px] font-semibold leading-[36px] text-text-primary py-3 px-1 tracking-tight";
    case "subtitle":
    case "h1":
      return "text-[24px] font-medium leading-[31px] text-text-primary py-3.5 px-1 tracking-tight";
    case "h2":
      return "text-[20px] font-medium leading-[26px] text-text-primary py-3 px-1";
    case "h3":
    case "h4":
    case "h5":
      return "text-[18px] font-medium leading-[23px] text-text-primary py-2.5 px-1";
    case "caption":
      return "text-xs font-normal leading-4 text-text-muted py-1 px-1";
    case "bullet":
    case "numbered":
    case "todo":
      return "text-sm font-normal leading-[18px] text-text-primary py-1";
    case "quote":
    case "callout":
      return "text-sm font-normal leading-[22px] text-text-primary py-1";
    case "code":
      return "text-[13px] leading-5 font-mono text-text-primary";
    default:
      return "text-sm font-normal leading-[18px] text-text-primary py-2 px-1";
  }
}

function getInlineFormatClasses(content: Record<string, unknown>): string {
  const classes: string[] = [];
  if (content.bold) classes.push("font-bold");
  if (content.italic) classes.push("italic");
  if (content.underline && content.strikethrough) {
    classes.push("[text-decoration:underline_line-through]");
  } else if (content.underline) {
    classes.push("underline underline-offset-2");
  } else if (content.strikethrough) {
    classes.push("line-through");
  }
  const align = content.align as BlockAlign | undefined;
  if (align && ALIGN_CLASS[align]) {
    classes.push(ALIGN_CLASS[align]);
  }
  return classes.join(" ");
}

function autoResize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

interface PastedTextBlock {
  type: NoteBlockType;
  text: string;
}

function getPastedTextBlocks(html: string, plainText: string): PastedTextBlock[] {
  if (html) {
    const document = new DOMParser().parseFromString(html, "text/html");
    const blocks: PastedTextBlock[] = [];

    function getText(element: Element): string {
      const copy = element.cloneNode(true) as Element;
      copy.querySelectorAll("br").forEach((lineBreak) => lineBreak.replaceWith("\n"));
      return (copy.textContent ?? "").replace(/\u00a0/g, " ").trim();
    }

    function visit(node: Node, listType?: "bullet" | "numbered") {
      if (!(node instanceof Element)) return;
      const tag = node.tagName.toLowerCase();

      if (tag === "ul" || tag === "ol") {
        const childListType = tag === "ol" ? "numbered" : "bullet";
        node.childNodes.forEach((child) => visit(child, childListType));
        return;
      }

      if (tag === "li") {
        const copy = node.cloneNode(true) as Element;
        copy.querySelectorAll("ul, ol").forEach((nestedList) => nestedList.remove());
        const text = getText(copy);
        if (text) blocks.push({ type: listType ?? "bullet", text });
        node.querySelectorAll(":scope > ul, :scope > ol").forEach((nestedList) =>
          visit(nestedList, listType),
        );
        return;
      }

      const childBlocks = Array.from(node.children).some((child) =>
        /^(P|DIV|H[1-6]|UL|OL|BLOCKQUOTE|PRE|LI|SECTION|ARTICLE)$/.test(child.tagName),
      );
      if (childBlocks) {
        node.childNodes.forEach((child) => visit(child, listType));
        return;
      }

      const text = getText(node);
      if (!text) return;
      let type: NoteBlockType = listType ?? "text";
      if (!listType) {
        if (/^h[1-6]$/.test(tag)) {
          const level = Number(tag.slice(1));
          type = level <= 1 ? "h1" : level === 2 ? "h2" : "h3";
        } else if (tag === "blockquote") {
          type = "quote";
        } else if (tag === "pre") {
          type = "code";
        }
      }
      blocks.push({ type, text });
    }

    document.body.childNodes.forEach((node) => visit(node));
    if (blocks.length > 0) return blocks;
  }

  const lines = plainText.replace(/\r\n?/g, "\n").split(/\n+/);
  return lines
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text) => ({ type: "text" as const, text }));
}

// ── Floating Text Selection Toolbar (matches Figma Note - Open - FontChange) ──

interface FloatingToolbarState {
  blockId: string;
  top: number;
  left: number;
  selectedText: string;
}

const TOOLBAR_SWATCH_IDS: Array<Exclude<BlockTint, "none">> = [
  "green",
  "yellow",
  "purple",
];

const TOOLBAR_SWATCHES: NoteToolbarSwatch[] = TOOLBAR_SWATCH_IDS.map((id) => {
  const sw = NOTE_COLOR_SWATCHES.find((s) => s.id === id)!;
  return {
    id,
    label: sw.label,
    bg: sw.swatchBg,
    border: sw.swatchBorder,
  };
});

// ── Main NoteBlockEditor ──────────────────────────────────────────────────────

export const NoteBlockEditor = forwardRef<
  NoteBlockEditorHandle,
  NoteBlockEditorProps
>(function NoteBlockEditor(
  {
    noteId,
    blocks,
    activeBlockId,
    onActiveBlockChange,
    onOpenSubPage,
    onCreateSubPage,
  },
  ref,
) {
  const notes = useNotesStore((s) => s.notes);
  const insertBlockAfter = useNotesStore((s) => s.insertBlockAfter);
  const updateBlock = useNotesStore((s) => s.updateBlock);
  const deleteBlock = useNotesStore((s) => s.deleteBlock);
  const moveBlock = useNotesStore((s) => s.moveBlock);

  const openTab = useTabsStore((s) => s.openTab);
  const books = useBibleStore((s) => s.books);
  const translations = useBibleStore((s) => s.translations);
  const activeTranslation = useBibleStore((s) => s.activeTranslation);
  const selectBook = useBibleStore((s) => s.selectBook);
  const loadChapters = useBibleStore((s) => s.loadChapters);
  const loadBooks = useBibleStore((s) => s.loadBooks);
  const loadTranslations = useBibleStore((s) => s.loadTranslations);

  useEffect(() => {
    if (books.length === 0) void loadBooks();
    if (translations.length === 0) void loadTranslations();
  }, [books.length, loadBooks, loadTranslations, translations.length]);

  const inputRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const blockElRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingFileTargetRef = useRef<{ mode: "insert" | "replace"; blockId: string | null }>({
    mode: "insert",
    blockId: null,
  });

  const [slashMenu, setSlashMenu] = useState<{
    blockId: string;
    query: string;
    top: number;
    left: number;
    selectedIndex: number;
  } | null>(null);

  const [translationMenuBlockId, setTranslationMenuBlockId] = useState<string | null>(null);
  const [resolvingVerseBlockId, setResolvingVerseBlockId] = useState<string | null>(null);
  const [atCandidateState, setAtCandidateState] = useState<{
    blockId: string;
    text: string;
    index: number;
  } | null>(null);
  const [dismissedAtKey, setDismissedAtKey] = useState<string | null>(null);
  const [atChapterVerses, setAtChapterVerses] = useState<{
    key: string;
    verses: Verse[];
  } | null>(null);

  const [blockMenuId, setBlockMenuId] = useState<string | null>(null);
  const [floatingToolbar, setFloatingToolbar] = useState<FloatingToolbarState | null>(null);
  const [hoveredDragHandleBlockId, setHoveredDragHandleBlockId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    blockId: string;
    fromIndex: number;
    dropIndex: number;
  } | null>(null);

  const sortedBlocks = useMemo(
    () => [...blocks].sort((a, b) => a.position - b.position),
    [blocks],
  );

  // Active block inline `@verse` completion suggestion + live verse preview
  const activeAtContext = useMemo(() => {
    if (!activeBlockId) return null;
    const block = sortedBlocks.find((b) => b.id === activeBlockId);
    if (!block || block.type !== "text") return null;
    const text = typeof block.content?.text === "string" ? block.content.text : "";
    if (!text.startsWith("@") || text.includes("\n")) return null;
    const align = typeof block.content?.align === "string" ? block.content.align : "left";
    if (align === "center" || align === "right") return null;

    const dismissKey = `${block.id}:${text}`;
    if (dismissedAtKey === dismissKey) return null;

    const candidateIndex =
      atCandidateState &&
      atCandidateState.blockId === block.id &&
      atCandidateState.text === text
        ? atCandidateState.index
        : 0;

    const base = getAtVerseSuggestion(text, books, { candidateIndex });
    if (!base) return null;

    const translationId = activeTranslation?.id ?? translations[0]?.id ?? null;
    const chapterKey =
      base.book && base.chapter && translationId
        ? `${base.book.id}:${base.chapter}:${translationId}`
        : null;
    const matchedVerses =
      chapterKey && atChapterVerses?.key === chapterKey
        ? atChapterVerses.verses
        : null;

    const suggestion = matchedVerses
      ? (getAtVerseSuggestion(text, books, {
          candidateIndex,
          verseCount: matchedVerses.length,
        }) ?? base)
      : base;

    const ghostSuffix =
      suggestion.stage === "complete" && suggestion.parsed && matchedVerses
        ? (formatVersePreview(
            matchedVerses,
            suggestion.parsed.verse,
            suggestion.parsed.endVerse,
          ) ?? "")
        : suggestion.ghostSuffix;

    return {
      blockId: block.id,
      text,
      suggestion,
      ghostSuffix,
      spaced: Boolean(suggestion.spaced),
      chapterKey,
      prefetchBookId: suggestion.book?.id ?? null,
      prefetchBookChapters: suggestion.book?.chapter_count ?? 0,
      prefetchChapter: suggestion.chapter ?? null,
      translationId,
    };
  }, [
    activeBlockId,
    activeTranslation?.id,
    atCandidateState,
    atChapterVerses,
    books,
    dismissedAtKey,
    sortedBlocks,
    translations,
  ]);

  // Warm chapter verses in the background as soon as `@Book Chapter` is recognized
  const prefetchChapterKey = activeAtContext?.chapterKey ?? null;
  const prefetchBookId = activeAtContext?.prefetchBookId ?? null;
  const prefetchBookChapters = activeAtContext?.prefetchBookChapters ?? 0;
  const prefetchChapter = activeAtContext?.prefetchChapter ?? null;
  const prefetchTranslationId = activeAtContext?.translationId ?? null;

  useEffect(() => {
    if (
      !prefetchChapterKey ||
      !prefetchBookId ||
      !prefetchChapter ||
      !prefetchTranslationId ||
      prefetchChapter < 1 ||
      prefetchChapter > prefetchBookChapters
    ) {
      return;
    }
    if (atChapterVerses?.key === prefetchChapterKey) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void fetchVersesByRef(
        prefetchBookId,
        prefetchChapter,
        prefetchTranslationId,
      )
        .then((verses) => {
          if (!cancelled) {
            setAtChapterVerses({ key: prefetchChapterKey, verses });
          }
        })
        .catch(() => {});
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    atChapterVerses?.key,
    prefetchBookChapters,
    prefetchBookId,
    prefetchChapter,
    prefetchChapterKey,
    prefetchTranslationId,
  ]);

  // Pointer-based drag-and-drop for block reordering (works reliably in browsers & Tauri webviews)
  const dragStateRef = useRef(dragState);
  useEffect(() => {
    dragStateRef.current = dragState;
  }, [dragState]);

  const isDragging = dragState !== null;
  useEffect(() => {
    if (!isDragging) return;
    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";

    function computeDropIndex(clientY: number): number {
      let target = sortedBlocks.length;
      for (let i = 0; i < sortedBlocks.length; i++) {
        const el = blockElRefs.current.get(sortedBlocks[i].id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2) {
          target = i;
          break;
        }
      }
      return target;
    }

    function handlePointerMove(e: PointerEvent) {
      const nextDrop = computeDropIndex(e.clientY);
      setDragState((prev) =>
        prev && prev.dropIndex !== nextDrop
          ? { ...prev, dropIndex: nextDrop }
          : prev,
      );
    }

    function handlePointerUp() {
      const current = dragStateRef.current;
      setDragState(null);
      if (!current) return;
      const rawTarget = current.dropIndex;
      const finalIndex =
        rawTarget > current.fromIndex ? rawTarget - 1 : rawTarget;
      const clamped = Math.max(0, Math.min(sortedBlocks.length - 1, finalIndex));
      if (clamped !== current.fromIndex) {
        void moveBlock(noteId, current.fromIndex, clamped);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDragState(null);
      }
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDragging, moveBlock, noteId, sortedBlocks]);

  // Numbered-list indices computed via memo so render stays pure
  const numberedIndices = useMemo(() => {
    const map = new Map<string, number>();
    let run = 0;
    for (const blk of sortedBlocks) {
      if (blk.type === "numbered") {
        run += 1;
        map.set(blk.id, run);
      } else {
        run = 0;
      }
    }
    return map;
  }, [sortedBlocks]);

  // Auto-resize all textareas whenever block list or text updates
  useEffect(() => {
    inputRefs.current.forEach((el) => autoResize(el));
  }, [sortedBlocks]);

  // Close block action menu, slash menu, floating toolbar, or translation menu on outside click
  useEffect(() => {
    if (!blockMenuId && !slashMenu && !floatingToolbar && !translationMenuBlockId) return;
    function onDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (blockMenuId && !target.closest("[data-block-menu]")) {
        setBlockMenuId(null);
      }
      if (slashMenu && !target.closest("[data-slash-menu]")) {
        setSlashMenu(null);
      }
      if (floatingToolbar && !target.closest("[data-note-selection-toolbar]")) {
        setFloatingToolbar(null);
      }
      if (translationMenuBlockId && !target.closest("[data-verse-translation-menu]")) {
        setTranslationMenuBlockId(null);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [blockMenuId, slashMenu, floatingToolbar, translationMenuBlockId]);

  const focusBlockInput = useCallback((blockId: string, toEnd = true) => {
    requestAnimationFrame(() => {
      const el = inputRefs.current.get(blockId);
      if (el) {
        el.focus();
        if (toEnd) {
          const len = el.value.length;
          el.setSelectionRange(len, len);
        }
      }
    });
  }, []);

  const triggerFilePicker = useCallback((mode: "insert" | "replace", blockId: string | null) => {
    pendingFileTargetRef.current = { mode, blockId };
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  }, []);

  const handleFileSelected = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const ext = file.name.includes(".")
        ? file.name.split(".").pop()?.toUpperCase().slice(0, 4) || "FILE"
        : "FILE";

      // Read small files (< 2 MB) as data URL so Download works offline
      let dataUrl: string | undefined;
      if (file.size <= 2 * 1024 * 1024) {
        dataUrl = await new Promise<string | undefined>((resolve) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve(typeof reader.result === "string" ? reader.result : undefined);
          reader.onerror = () => resolve(undefined);
          reader.readAsDataURL(file);
        });
      }

      const content: Record<string, unknown> = {
        name: file.name,
        ext,
        size: file.size,
        mimeType: file.type,
        dataUrl,
      };

      const target = pendingFileTargetRef.current;
      if (target.mode === "replace" && target.blockId) {
        await updateBlock(target.blockId, { type: "file", content });
      } else {
        const afterId =
          target.blockId ?? activeBlockId ?? sortedBlocks[sortedBlocks.length - 1]?.id ?? null;
        const created = await insertBlockAfter(noteId, afterId, "file", content);
        if (created) onActiveBlockChange(created.id);
      }
      toast.success(`Attached ${file.name}`);
    },
    [activeBlockId, insertBlockAfter, noteId, onActiveBlockChange, sortedBlocks, updateBlock],
  );

  const isEmptyTextBlock = useCallback(
    (block: NoteBlock | undefined | null): boolean => {
      if (!block || block.type !== "text") return false;
      const text =
        typeof block.content?.text === "string" ? block.content.text.trim() : "";
      return text.length === 0;
    },
    [],
  );

  const getActiveBlock = useCallback((): NoteBlock | undefined => {
    if (activeBlockId) {
      const found = sortedBlocks.find((b) => b.id === activeBlockId);
      if (found) return found;
    }
    return sortedBlocks[sortedBlocks.length - 1];
  }, [activeBlockId, sortedBlocks]);

  const handleInsertTable = useCallback(
    async (rows: number, cols: number) => {
      const safeRows = Math.max(1, Math.min(8, rows));
      const safeCols = Math.max(1, Math.min(8, cols));
      const grid = Array.from({ length: safeRows }, () =>
        Array.from({ length: safeCols }, () => ""),
      );
      const target = getActiveBlock();
      if (target && isEmptyTextBlock(target)) {
        await updateBlock(target.id, { type: "table", content: { rows: grid } });
        onActiveBlockChange(target.id);
        return;
      }
      const afterId = target?.id ?? null;
      const created = await insertBlockAfter(noteId, afterId, "table", { rows: grid });
      if (created) onActiveBlockChange(created.id);
    },
    [
      getActiveBlock,
      insertBlockAfter,
      isEmptyTextBlock,
      noteId,
      onActiveBlockChange,
      updateBlock,
    ],
  );

  const startAtVerseInput = useCallback(
    async (explicitBlockId?: string | null) => {
      const target = explicitBlockId
        ? sortedBlocks.find((b) => b.id === explicitBlockId)
        : getActiveBlock();
      if (target && (explicitBlockId || isEmptyTextBlock(target))) {
        await updateBlock(target.id, { type: "text", content: { text: "@" } });
        onActiveBlockChange(target.id);
        focusBlockInput(target.id, true);
        return;
      }
      const created = await insertBlockAfter(
        noteId,
        target?.id ?? null,
        "text",
        { text: "@" },
      );
      if (created) {
        onActiveBlockChange(created.id);
        focusBlockInput(created.id, true);
      }
    },
    [
      focusBlockInput,
      getActiveBlock,
      insertBlockAfter,
      isEmptyTextBlock,
      noteId,
      onActiveBlockChange,
      sortedBlocks,
      updateBlock,
    ],
  );

  const commitAtVerseReference = useCallback(
    async (
      blockId: string,
      rawText: string,
      opts?: { insertNextLine?: boolean; silentIfIncomplete?: boolean },
    ): Promise<boolean> => {
      const availableBooks = books.length > 0 ? books : await fetchBooks();
      const parsed = parseAtVerseReference(rawText, availableBooks);
      if (!parsed) {
        if (!opts?.silentIfIncomplete && /\d/.test(rawText)) {
          toast.error(`Could not parse verse "${rawText.trim()}" (try @matthew:1:4)`);
        }
        return false;
      }

      const availableTranslations =
        translations.length > 0 ? translations : await fetchTranslations();
      const translation = activeTranslation ?? availableTranslations[0];
      if (!translation) {
        toast.error("No Bible translation available");
        return false;
      }

      setResolvingVerseBlockId(blockId);
      try {
        const resolved = await resolveAtVerseReference(parsed, translation);
        if (!resolved) {
          toast.error(`${parsed.reference} was not found in ${translation.abbreviation}`);
          return false;
        }
        await updateBlock(blockId, {
          type: "bible_verse",
          content: { ...resolved },
        });
        if (opts?.insertNextLine) {
          const created = await insertBlockAfter(noteId, blockId, "text", { text: "" });
          if (created) {
            onActiveBlockChange(created.id);
            focusBlockInput(created.id, false);
          }
        } else {
          onActiveBlockChange(blockId);
        }
        return true;
      } catch {
        toast.error(`Failed to load ${parsed.reference}`);
        return false;
      } finally {
        setResolvingVerseBlockId((cur) => (cur === blockId ? null : cur));
      }
    },
    [
      activeTranslation,
      books,
      focusBlockInput,
      insertBlockAfter,
      noteId,
      onActiveBlockChange,
      translations,
      updateBlock,
    ],
  );

  useImperativeHandle(
    ref,
    () => ({
      focusFirst() {
        const first = sortedBlocks[0];
        if (first) {
          onActiveBlockChange(first.id);
          focusBlockInput(first.id, false);
        }
      },
      focusBlock(blockId: string) {
        onActiveBlockChange(blockId);
        focusBlockInput(blockId, true);
      },
      async insertBlockAtActive(type: NoteBlockType, content?: Record<string, unknown>) {
        const target = getActiveBlock();
        const afterId = target?.id ?? null;
        const replaceInPlace = Boolean(target && isEmptyTextBlock(target));

        if (type === "bible_verse" && !content) {
          await startAtVerseInput();
          return;
        }
        if (type === "file" && !content) {
          triggerFilePicker(
            replaceInPlace && target ? "replace" : "insert",
            replaceInPlace && target ? target.id : afterId,
          );
          return;
        }
        if (type === "page" && !content) {
          await onCreateSubPage(afterId);
          return;
        }

        const opt = SLASH_COMMANDS.find((c) => c.type === type);
        const payload = content ?? opt?.defaultContent() ?? { text: "" };

        if (replaceInPlace && target) {
          // If already on an empty text line and clicking Text, keep focus on that same line
          if (type === "text" && !content) {
            onActiveBlockChange(target.id);
            focusBlockInput(target.id, false);
            return;
          }
          await updateBlock(target.id, { type, content: payload });
          onActiveBlockChange(target.id);
          focusBlockInput(target.id, false);
          return;
        }

        const created = await insertBlockAfter(noteId, afterId, type, payload);
        if (created) {
          onActiveBlockChange(created.id);
          focusBlockInput(created.id, false);
        }
      },
      async insertTable(rows: number, cols: number) {
        await handleInsertTable(rows, cols);
      },
      openVersePicker() {
        void startAtVerseInput();
      },
      openFilePicker() {
        const target = getActiveBlock();
        if (target && isEmptyTextBlock(target)) {
          triggerFilePicker("replace", target.id);
        } else {
          triggerFilePicker("insert", target?.id ?? null);
        }
      },
      scrollToBlock(blockId: string) {
        const el = blockElRefs.current.get(blockId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      },
    }),
    [
      focusBlockInput,
      getActiveBlock,
      handleInsertTable,
      insertBlockAfter,
      isEmptyTextBlock,
      noteId,
      onActiveBlockChange,
      onCreateSubPage,
      sortedBlocks,
      startAtVerseInput,
      triggerFilePicker,
      updateBlock,
    ],
  );

  // Filtered slash menu entries
  const filteredSlashCommands = useMemo(() => {
    if (!slashMenu) return [];
    const q = slashMenu.query.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.keywords.some((kw) => kw.includes(q)),
    );
  }, [slashMenu]);

  const applySlashCommand = useCallback(
    async (blockId: string, option: BlockOption) => {
      setSlashMenu(null);
      if (option.type === "bible_verse") {
        await startAtVerseInput(blockId);
        return;
      }
      if (option.type === "file") {
        await updateBlock(blockId, { content: { text: "" } });
        triggerFilePicker("replace", blockId);
        return;
      }
      if (option.type === "page") {
        await updateBlock(blockId, { type: "text", content: { text: "" } });
        await onCreateSubPage(blockId);
        return;
      }
      await updateBlock(blockId, {
        type: option.type,
        content: option.defaultContent(),
      });
      onActiveBlockChange(blockId);
      focusBlockInput(blockId, false);
    },
    [
      focusBlockInput,
      onActiveBlockChange,
      onCreateSubPage,
      startAtVerseInput,
      triggerFilePicker,
      updateBlock,
    ],
  );

  const handleTextChange = useCallback(
    (block: NoteBlock, nextText: string, el: HTMLTextAreaElement) => {
      autoResize(el);

      // Markdown shortcut auto-transforms for plain text blocks
      if (block.type === "text") {
        if (nextText === "# ") {
          void updateBlock(block.id, { type: "h1", content: { ...block.content, text: "" } });
          return;
        }
        if (nextText === "## ") {
          void updateBlock(block.id, { type: "h2", content: { ...block.content, text: "" } });
          return;
        }
        if (nextText === "### ") {
          void updateBlock(block.id, { type: "h3", content: { ...block.content, text: "" } });
          return;
        }
        if (nextText === "- " || nextText === "* ") {
          void updateBlock(block.id, { type: "bullet", content: { ...block.content, text: "" } });
          return;
        }
        if (nextText === "1. ") {
          void updateBlock(block.id, { type: "numbered", content: { ...block.content, text: "" } });
          return;
        }
        if (nextText === "[] ") {
          void updateBlock(block.id, {
            type: "todo",
            content: { ...block.content, text: "", checked: false },
          });
          return;
        }
        if (nextText === "---") {
          void updateBlock(block.id, { type: "divider", content: {} });
          void insertBlockAfter(noteId, block.id, "text", { text: "" }).then((created) => {
            if (created) {
              onActiveBlockChange(created.id);
              focusBlockInput(created.id, false);
            }
          });
          return;
        }
      }

      // Auto-format `@book:chapter:verse ` on trailing space into a VerseCard
      if (
        block.type === "text" &&
        nextText.startsWith("@") &&
        nextText.endsWith(" ") &&
        nextText.trim().length > 3
      ) {
        const parsed = parseAtVerseReference(nextText.trim(), books);
        if (parsed) {
          void updateBlock(block.id, {
            content: { ...block.content, text: nextText.trim() },
          });
          void commitAtVerseReference(block.id, nextText.trim(), {
            insertNextLine: false,
            silentIfIncomplete: true,
          });
          return;
        }
      }

      void updateBlock(block.id, {
        content: { ...block.content, text: nextText },
      });

      // Open or filter slash menu when line starts with "/"
      if (nextText.startsWith("/") && !nextText.includes(" ")) {
        const rect = el.getBoundingClientRect();
        setSlashMenu({
          blockId: block.id,
          query: nextText.slice(1),
          top: Math.min(rect.bottom + 6, window.innerHeight - 310),
          left: Math.min(rect.left, window.innerWidth - 220),
          selectedIndex: 0,
        });
      } else if (slashMenu?.blockId === block.id) {
        setSlashMenu(null);
      }
    },
    [
      books,
      commitAtVerseReference,
      focusBlockInput,
      insertBlockAfter,
      noteId,
      onActiveBlockChange,
      slashMenu?.blockId,
      updateBlock,
    ],
  );

  const handleTextPaste = useCallback(
    async (
      e: React.ClipboardEvent<HTMLTextAreaElement>,
      block: NoteBlock,
    ) => {
      const pastedBlocks = getPastedTextBlocks(
        e.clipboardData.getData("text/html"),
        e.clipboardData.getData("text/plain"),
      );
      if (pastedBlocks.length <= 1) return;

      e.preventDefault();
      const textarea = e.currentTarget;
      const before = textarea.value.slice(0, textarea.selectionStart);
      const after = textarea.value.slice(textarea.selectionEnd);
      const firstBlock = pastedBlocks[0];
      if (!firstBlock) return;

      await updateBlock(block.id, {
        type: firstBlock.type,
        content: { ...block.content, text: before + firstBlock.text },
      });

      let previousBlockId = block.id;
      let lastBlockId = block.id;
      for (let pastedIndex = 1; pastedIndex < pastedBlocks.length; pastedIndex++) {
        const pastedBlock = pastedBlocks[pastedIndex];
        if (!pastedBlock) continue;
        const text =
          pastedIndex === pastedBlocks.length - 1
            ? pastedBlock.text + after
            : pastedBlock.text;
        const created = await insertBlockAfter(noteId, previousBlockId, pastedBlock.type, {
          text,
        });
        if (created) {
          previousBlockId = created.id;
          lastBlockId = created.id;
        }
      }

      onActiveBlockChange(lastBlockId);
      focusBlockInput(lastBlockId);
    },
    [focusBlockInput, insertBlockAfter, noteId, onActiveBlockChange, updateBlock],
  );

  const handleTextKeyDown = useCallback(
    async (
      e: React.KeyboardEvent<HTMLTextAreaElement>,
      block: NoteBlock,
      index: number,
    ) => {
      // Slash menu keyboard navigation
      if (slashMenu && slashMenu.blockId === block.id) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSlashMenu((m) =>
            m
              ? {
                  ...m,
                  selectedIndex:
                    filteredSlashCommands.length > 0
                      ? (m.selectedIndex + 1) % filteredSlashCommands.length
                      : 0,
                }
              : null,
          );
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSlashMenu((m) =>
            m
              ? {
                  ...m,
                  selectedIndex:
                    filteredSlashCommands.length > 0
                      ? (m.selectedIndex - 1 + filteredSlashCommands.length) %
                        filteredSlashCommands.length
                      : 0,
                }
              : null,
          );
          return;
        }
        if (e.key === "Enter" && filteredSlashCommands.length > 0) {
          e.preventDefault();
          const chosen =
            filteredSlashCommands[slashMenu.selectedIndex] ?? filteredSlashCommands[0];
          if (chosen) await applySlashCommand(block.id, chosen);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setSlashMenu(null);
          return;
        }
      }

      // Inline formatting keyboard shortcuts (Cmd/Ctrl + B / I / U)
      if (e.metaKey || e.ctrlKey) {
        const k = e.key.toLowerCase();
        if (k === "b") {
          e.preventDefault();
          await updateBlock(block.id, {
            content: { ...block.content, bold: !block.content.bold },
          });
          return;
        }
        if (k === "i") {
          e.preventDefault();
          await updateBlock(block.id, {
            content: { ...block.content, italic: !block.content.italic },
          });
          return;
        }
        if (k === "u") {
          e.preventDefault();
          await updateBlock(block.id, {
            content: { ...block.content, underline: !block.content.underline },
          });
          return;
        }
      }

      const text = typeof block.content?.text === "string" ? block.content.text : "";
      const el = e.currentTarget;

      // Inline `@verse` completion keyboard controls (Tab / ArrowRight accept, Up/Down cycle books, Escape dismiss)
      if (
        block.type === "text" &&
        activeAtContext &&
        activeAtContext.blockId === block.id
      ) {
        const { suggestion } = activeAtContext;
        const atEnd =
          el.selectionStart === el.value.length &&
          el.selectionEnd === el.value.length;

        if (
          suggestion.acceptedText &&
          (e.key === "Tab" || (e.key === "ArrowRight" && atEnd))
        ) {
          e.preventDefault();
          const accepted = suggestion.acceptedText;
          setAtCandidateState(null);
          setDismissedAtKey(null);
          await updateBlock(block.id, {
            content: { ...block.content, text: accepted },
          });
          requestAnimationFrame(() => {
            const input = inputRefs.current.get(block.id);
            if (input) {
              autoResize(input);
              input.focus();
              input.setSelectionRange(accepted.length, accepted.length);
            }
          });
          return;
        }

        if (
          suggestion.stage === "book" &&
          (suggestion.candidateCount ?? 0) > 1 &&
          (e.key === "ArrowDown" || e.key === "ArrowUp")
        ) {
          e.preventDefault();
          const total = suggestion.candidateCount ?? 1;
          const delta = e.key === "ArrowDown" ? 1 : -1;
          setAtCandidateState((prev) => {
            const currentIdx =
              prev && prev.blockId === block.id && prev.text === text
                ? prev.index
                : 0;
            return {
              blockId: block.id,
              text,
              index: (currentIdx + delta + total) % total,
            };
          });
          return;
        }

        if (e.key === "Escape") {
          e.preventDefault();
          setDismissedAtKey(`${block.id}:${text}`);
          return;
        }
      }

      // Enter converts @reference into a VerseCard, or inserts next block
      if (e.key === "Enter" && !e.shiftKey && block.type !== "code") {
        e.preventDefault();
        if (block.type === "text" && text.trim().startsWith("@") && text.trim().length > 1) {
          const ok = await commitAtVerseReference(block.id, text.trim(), {
            insertNextLine: true,
          });
          if (ok) return;
          // If the user typed a partial @reference with numbers, keep cursor here to fix it
          if (/\d/.test(text)) return;
        }
        // Empty list item exits back to plain text
        if (
          text === "" &&
          (block.type === "bullet" || block.type === "numbered" || block.type === "todo")
        ) {
          await updateBlock(block.id, { type: "text", content: { text: "" } });
          return;
        }
        const nextType: NoteBlockType =
          block.type === "bullet" || block.type === "numbered" || block.type === "todo"
            ? block.type
            : "text";
        const nextContent =
          nextType === "todo" ? { text: "", checked: false } : { text: "" };
        const created = await insertBlockAfter(noteId, block.id, nextType, nextContent);
        if (created) {
          onActiveBlockChange(created.id);
          focusBlockInput(created.id, false);
        }
        return;
      }

      // Backspace on empty block reverts to text or deletes block
      if (e.key === "Backspace" && text === "") {
        if (block.type !== "text") {
          e.preventDefault();
          await updateBlock(block.id, { type: "text", content: { text: "" } });
          return;
        }
        if (sortedBlocks.length > 1) {
          e.preventDefault();
          const prevBlock = sortedBlocks[index - 1];
          await deleteBlock(block.id);
          if (prevBlock) {
            onActiveBlockChange(prevBlock.id);
            focusBlockInput(prevBlock.id, true);
          }
          return;
        }
      }

      // ArrowUp / ArrowDown block navigation
      if (e.key === "ArrowUp" && el.selectionStart === 0 && index > 0) {
        const prevBlock = sortedBlocks[index - 1];
        if (prevBlock && inputRefs.current.has(prevBlock.id)) {
          e.preventDefault();
          onActiveBlockChange(prevBlock.id);
          focusBlockInput(prevBlock.id, true);
        }
      } else if (
        e.key === "ArrowDown" &&
        el.selectionEnd === el.value.length &&
        index < sortedBlocks.length - 1
      ) {
        const nextBlock = sortedBlocks[index + 1];
        if (nextBlock && inputRefs.current.has(nextBlock.id)) {
          e.preventDefault();
          onActiveBlockChange(nextBlock.id);
          focusBlockInput(nextBlock.id, false);
        }
      }
    },
    [
      activeAtContext,
      applySlashCommand,
      commitAtVerseReference,
      deleteBlock,
      filteredSlashCommands,
      focusBlockInput,
      insertBlockAfter,
      noteId,
      onActiveBlockChange,
      slashMenu,
      sortedBlocks,
      updateBlock,
    ],
  );

  // Show floating formatting toolbar when user selects text inside a block
  const handleTextareaSelect = useCallback(
    (blockId: string, el: HTMLTextAreaElement) => {
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? 0;
      if (end - start <= 0) {
        setFloatingToolbar((prev) => (prev?.blockId === blockId ? null : prev));
        return;
      }
      const selected = el.value.slice(start, end);
      const rect = el.getBoundingClientRect();
      setFloatingToolbar({
        blockId,
        top: Math.max(16, rect.top - 48),
        left: Math.min(Math.max(rect.left + rect.width / 2, 160), window.innerWidth - 180),
        selectedText: selected,
      });
    },
    [],
  );

  const handleSwitchVerseTranslation = useCallback(
    async (block: NoteBlock, nextTranslation: Translation) => {
      setTranslationMenuBlockId(null);
      const c = block.content ?? {};
      const bookId = typeof c.bookId === "number" ? c.bookId : 43;
      const bookName = typeof c.bookName === "string" ? c.bookName : "John";
      const chapter = typeof c.chapter === "number" ? c.chapter : 3;
      const verse = typeof c.verse === "number" ? c.verse : 16;
      const endVerse = typeof c.endVerse === "number" ? c.endVerse : undefined;

      setResolvingVerseBlockId(block.id);
      try {
        const resolved = await resolveVerseByIds(
          bookId,
          bookName,
          chapter,
          verse,
          endVerse,
          nextTranslation,
        );
        if (!resolved) {
          toast.error(`Passage unavailable in ${nextTranslation.abbreviation}`);
          return;
        }
        await updateBlock(block.id, {
          type: "bible_verse",
          content: { ...resolved },
        });
      } catch {
        toast.error(`Failed to switch to ${nextTranslation.abbreviation}`);
      } finally {
        setResolvingVerseBlockId((cur) => (cur === block.id ? null : cur));
      }
    },
    [updateBlock],
  );

  const handleOpenVerseInReader = useCallback(
    (bookId: number, bookName: string, chapter: number) => {
      const match = books.find((b) => b.id === bookId);
      if (match) {
        selectBook(match);
        void loadChapters(match.id);
      }
      localStorage.setItem(`berrie-pos-${bookId}`, String(chapter));
      openTab({
        type: "reader",
        label: bookName,
        params: { bookId: String(bookId) },
      });
    },
    [books, loadChapters, openTab, selectBook],
  );

  const activeToolbarBlock = floatingToolbar
    ? sortedBlocks.find((b) => b.id === floatingToolbar.blockId) ?? null
    : null;

  return (
    <div className="flex flex-col gap-1.5 relative">
      {/* Hidden native file input for File Attachment blocks */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => void handleFileSelected(e)}
      />

      {sortedBlocks.map((block, idx) => {
        const isActive = activeBlockId === block.id;
        const c = block.content ?? {};
        const tintStyle = getBlockTintStyle(
          typeof c.tint === "string" ? c.tint : undefined,
        );
        const inlineClasses = getInlineFormatClasses(c);
        const isMenuOpen = blockMenuId === block.id;
        const isDraggedBlock = dragState?.blockId === block.id;
        const showDropBefore =
          dragState !== null &&
          dragState.dropIndex === idx &&
          dragState.fromIndex !== idx &&
          dragState.fromIndex !== idx - 1;

        return (
          <div
            key={block.id}
            data-block-id={block.id}
            ref={(el) => {
              if (el) blockElRefs.current.set(block.id, el);
              else blockElRefs.current.delete(block.id);
            }}
            onClick={() => onActiveBlockChange(block.id)}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const isNearBlockStart =
                e.clientX >= rect.left - 28 &&
                e.clientX <= rect.left + rect.width * 0.1;
              setHoveredDragHandleBlockId(isNearBlockStart ? block.id : null);
            }}
            onPointerLeave={() => setHoveredDragHandleBlockId(null)}
            className={`group/block relative flex items-start rounded-lg transition-all ${
              isDraggedBlock ? "opacity-40 bg-surface-0" : ""
            }`}
            style={
              tintStyle
                ? {
                    backgroundColor: tintStyle.bg,
                    border: `1px solid ${tintStyle.border}`,
                    paddingLeft: 8,
                    paddingRight: 8,
                  }
                : undefined
            }
          >
            {/* Drop target indicator line above block */}
            {showDropBefore && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-1 left-0 right-0 h-0.5 rounded-full bg-brand z-20"
              />
            )}

            {/* Left hover gutter: drag handle button for block reordering */}
            <div
              className={`absolute -left-7 top-1.5 flex items-center transition-opacity ${
                hoveredDragHandleBlockId === block.id || isDraggedBlock
                  ? "opacity-100"
                  : "opacity-0"
              }`}
            >
              <button
                type="button"
                title="Drag to reorder block"
                aria-label="Drag to reorder block"
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setBlockMenuId(null);
                  setSlashMenu(null);
                  setHoveredDragHandleBlockId(block.id);
                  onActiveBlockChange(block.id);
                  setDragState({
                    blockId: block.id,
                    fromIndex: idx,
                    dropIndex: idx,
                  });
                }}
                className="w-6 h-6 flex items-center justify-center rounded-md text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-grab active:cursor-grabbing touch-none select-none"
              >
                <Icon icon={DragHandle} size={14} color="muted" />
              </button>
            </div>

            {/* Right hover gutter: primary-variant horizontal More action menu */}
            <div
              data-block-menu=""
              className={`absolute -right-9 top-1 flex items-center transition-opacity ${
                isMenuOpen
                  ? "opacity-100"
                  : "opacity-0 group-hover/block:opacity-100"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                variant="primary"
                size="sm"
                icon={More}
                iconButton
                iconSize={14}
                iconColor="muted"
                title="Block actions"
                aria-label="Block actions"
                onClick={() => setBlockMenuId(isMenuOpen ? null : block.id)}
                className="w-7! h-7!"
              />

              {isMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+4px)] z-50">
                  <Menu>
                    {idx > 0 && (
                      <MenuItem
                        label="Move up"
                        onClick={() => {
                          void moveBlock(noteId, idx, idx - 1);
                          setBlockMenuId(null);
                        }}
                      />
                    )}
                    {idx < sortedBlocks.length - 1 && (
                      <MenuItem
                        label="Move down"
                        onClick={() => {
                          void moveBlock(noteId, idx, idx + 1);
                          setBlockMenuId(null);
                        }}
                      />
                    )}
                    <MenuItem
                      icon={Copy}
                      label="Duplicate"
                      onClick={() => {
                        void insertBlockAfter(noteId, block.id, block.type, {
                          ...block.content,
                        });
                        setBlockMenuId(null);
                      }}
                    />
                    <MenuItem
                      icon={Delete}
                      label="Delete"
                      danger
                      onClick={() => {
                        if (sortedBlocks.length <= 1) {
                          void updateBlock(block.id, {
                            type: "text",
                            content: { text: "" },
                          });
                        } else {
                          void deleteBlock(block.id);
                        }
                        setBlockMenuId(null);
                      }}
                    />
                  </Menu>
                </div>
              )}
            </div>

            {/* ── Block content renderers ── */}
            <div className="flex-1 min-w-0">
              {block.type === "divider" ? (
                <DividerBlock className="py-3 px-1" />
              ) : block.type === "bible_verse" ? (
                <div
                  data-verse-translation-menu=""
                  className="relative py-1.5"
                >
                  <VerseCard
                    fullWidth
                    reference={
                      typeof c.reference === "string" && c.reference
                        ? c.reference
                        : "John 3:16"
                    }
                    translation={
                      typeof c.translation === "string" ? c.translation : "KJV"
                    }
                    text={
                      resolvingVerseBlockId === block.id
                        ? "Loading verse..."
                        : typeof c.text === "string"
                          ? c.text
                          : ""
                    }
                    onReferenceClick={() =>
                      handleOpenVerseInReader(
                        typeof c.bookId === "number" ? c.bookId : 43,
                        typeof c.bookName === "string" ? c.bookName : "John",
                        typeof c.chapter === "number" ? c.chapter : 3,
                      )
                    }
                    onTranslationClick={() =>
                      setTranslationMenuBlockId((cur) =>
                        cur === block.id ? null : block.id,
                      )
                    }
                  />
                  {translationMenuBlockId === block.id && (
                    <div
                      className="absolute right-4 top-13 z-50"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Menu size="sm">
                        {translations.map((t) => (
                          <MenuItem
                            key={t.id}
                            label={t.abbreviation}
                            selected={
                              (typeof c.translation === "string"
                                ? c.translation
                                : "KJV") === t.abbreviation
                            }
                            onClick={() =>
                              void handleSwitchVerseTranslation(block, t)
                            }
                          />
                        ))}
                        {translations.length > 0 && <MenuDivider />}
                        <MenuItem
                          icon={Edit}
                          label="Edit reference"
                          onClick={() => {
                            setTranslationMenuBlockId(null);
                            const bookName =
                              typeof c.bookName === "string" ? c.bookName : "John";
                            const chapter =
                              typeof c.chapter === "number" ? c.chapter : 3;
                            const verse =
                              typeof c.verse === "number" ? c.verse : 16;
                            const endVerse =
                              typeof c.endVerse === "number"
                                ? `-${c.endVerse}`
                                : "";
                            const inlineRef = `@${bookName}:${chapter}:${verse}${endVerse}`;
                            void updateBlock(block.id, {
                              type: "text",
                              content: { text: inlineRef },
                            });
                            onActiveBlockChange(block.id);
                            focusBlockInput(block.id, true);
                          }}
                        />
                      </Menu>
                    </div>
                  )}
                </div>
              ) : block.type === "page" ? (
                <PageBlock
                  variant="inline"
                  title={
                    (typeof c.childNoteId === "string"
                      ? notes.find((n) => n.id === c.childNoteId)?.title
                      : undefined) ||
                    (typeof c.title === "string" && c.title
                      ? c.title
                      : "Untitled Page")
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    if (typeof c.childNoteId === "string") {
                      onOpenSubPage(c.childNoteId);
                    }
                  }}
                />
              ) : block.type === "file" ? (
                <FileBlock
                  fileName={typeof c.name === "string" ? c.name : ""}
                  fileType={
                    typeof c.ext === "string" && c.ext ? c.ext : "FILE"
                  }
                  fileSize={formatFileSize(
                    typeof c.size === "number" ? c.size : 0,
                  )}
                  onPickFile={() => triggerFilePicker("replace", block.id)}
                  onReplace={() => triggerFilePicker("replace", block.id)}
                  onDownload={
                    typeof c.dataUrl === "string"
                      ? () => {
                          const a = document.createElement("a");
                          a.href = c.dataUrl as string;
                          a.download =
                            typeof c.name === "string" ? c.name : "attachment";
                          a.click();
                        }
                      : undefined
                  }
                />
              ) : block.type === "table" ? (
                <TableBlock
                  editable
                  rows={Array.isArray(c.rows) ? (c.rows as string[][]) : []}
                  onChangeRows={(rows) =>
                    void updateBlock(block.id, { content: { ...c, rows } })
                  }
                />
              ) : block.type === "toggle" ? (
                <ToggleBlockView
                  block={block}
                  onUpdate={(patch) =>
                    void updateBlock(block.id, { content: { ...c, ...patch } })
                  }
                />
              ) : (
                <div className="flex items-start gap-2">
                  {/* List prefix markers */}
                  {block.type === "bullet" && (
                    <span className="select-none pl-2 pt-1.5 text-sm leading-[18px] text-text-primary shrink-0">
                      &bull;
                    </span>
                  )}
                  {block.type === "numbered" && (
                    <span className="select-none pl-2 pt-1 text-sm leading-[18px] text-text-primary tabular-nums shrink-0 min-w-5">
                      {numberedIndices.get(block.id) ?? 1}.
                    </span>
                  )}
                  {block.type === "todo" && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void updateBlock(block.id, {
                          content: { ...c, checked: !c.checked },
                        });
                      }}
                      className={`mt-1.5 ml-1 w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        c.checked
                          ? "brand-gradient border-border-brand text-text-inverted"
                          : "bg-surface-1 border-border-gray-2 hover:border-border-brand"
                      }`}
                    >
                      {Boolean(c.checked) && (
                        <Icon icon={Check} size={11} color="white" />
                      )}
                    </button>
                  )}

                  <div className="relative flex-1 min-w-0">
                    {activeAtContext &&
                      activeAtContext.blockId === block.id &&
                      activeAtContext.ghostSuffix && (
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none select-none absolute inset-0 overflow-hidden text-ellipsis whitespace-nowrap ${getTextAreaTypography(
                            block.type,
                          )}`}
                        >
                          <span className={`invisible whitespace-pre ${inlineClasses}`}>
                            {activeAtContext.text}
                          </span>
                          <span
                            className={`whitespace-pre no-underline not-italic font-normal text-text-muted/45 ${
                              activeAtContext.spaced ? "ml-1.5" : ""
                            }`}
                          >
                            {activeAtContext.ghostSuffix}
                          </span>
                        </div>
                      )}
                    <textarea
                      ref={(el) => {
                        if (el) {
                          inputRefs.current.set(block.id, el);
                          autoResize(el);
                        } else {
                          inputRefs.current.delete(block.id);
                        }
                      }}
                      rows={1}
                      value={typeof c.text === "string" ? c.text : ""}
                      onFocus={() => onActiveBlockChange(block.id)}
                      onSelect={(e) =>
                        handleTextareaSelect(block.id, e.currentTarget)
                      }
                      onPaste={(e) => void handleTextPaste(e, block)}
                      onChange={(e) =>
                        handleTextChange(block, e.target.value, e.currentTarget)
                      }
                      onKeyDown={(e) => void handleTextKeyDown(e, block, idx)}
                      placeholder={
                        block.type === "h1" || block.type === "title"
                          ? "Heading 1"
                          : block.type === "subtitle"
                            ? "Subtitle"
                            : block.type === "h2"
                              ? "Heading 2"
                              : block.type === "h3"
                                ? "Heading 3"
                                : block.type === "caption"
                                  ? "Caption"
                                  : block.type === "bullet" ||
                                      block.type === "numbered" ||
                                      block.type === "todo"
                                    ? "List item"
                                    : isActive || sortedBlocks.length === 1
                                      ? "Type '/' for commands or '@matthew:1:4' for a verse..."
                                      : ""
                      }
                      className={`w-full bg-transparent outline-none resize-none overflow-hidden placeholder:text-text-muted/50 ${getTextAreaTypography(
                        block.type,
                      )} ${inlineClasses} ${
                        block.type === "todo" && c.checked
                          ? "line-through text-text-muted"
                          : ""
                      } ${
                        block.type === "quote"
                          ? "border-l-2 border-border-brand pl-3 italic"
                          : ""
                      } ${
                        block.type === "code"
                          ? "bg-surface-0 border border-border-gray-1 rounded-lg p-3"
                          : ""
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Drop target indicator line below last block */}
      {dragState !== null &&
        dragState.dropIndex === sortedBlocks.length &&
        dragState.fromIndex !== sortedBlocks.length - 1 && (
          <div
            aria-hidden="true"
            className="pointer-events-none h-0.5 w-full rounded-full bg-brand my-1"
          />
        )}

      {/* Clicking empty space below the last block focuses or creates a text block */}
      <div
        className="min-h-28 cursor-text"
        onClick={() => {
          const last = sortedBlocks[sortedBlocks.length - 1];
          if (
            last &&
            last.type === "text" &&
            (typeof last.content?.text !== "string" || last.content.text === "")
          ) {
            onActiveBlockChange(last.id);
            focusBlockInput(last.id, true);
          } else {
            void insertBlockAfter(noteId, last?.id ?? null, "text", {
              text: "",
            }).then((created) => {
              if (created) {
                onActiveBlockChange(created.id);
                focusBlockInput(created.id, false);
              }
            });
          }
        }}
      />

      {/* ── Compact Slash Menu (reuses shared SlashMenu primitive) ── */}
      {slashMenu &&
        createPortal(
          <div
            data-slash-menu=""
            className="fixed z-1000"
            style={{ top: slashMenu.top, left: slashMenu.left }}
          >
            <SlashMenu
              commands={filteredSlashCommands}
              activeIndex={slashMenu.selectedIndex}
              onHoverIndex={(idx) =>
                setSlashMenu((m) => (m ? { ...m, selectedIndex: idx } : null))
              }
              selectOnMouseDown
              onSelect={(_type, _idx, cmd) => {
                void applySlashCommand(slashMenu.blockId, cmd);
              }}
              className="max-h-[300px] overflow-y-auto"
            />
          </div>,
          document.body,
        )}

      {/* ── Floating Text Selection Toolbar (reuses shared NoteSelectToolbar) ── */}
      {floatingToolbar &&
        activeToolbarBlock &&
        createPortal(
          <div
            data-note-selection-toolbar=""
            onMouseDown={(e) => e.preventDefault()}
            className="fixed z-1000 -translate-x-1/2"
            style={{ top: floatingToolbar.top, left: floatingToolbar.left }}
          >
            <NoteSelectToolbar
              swatches={TOOLBAR_SWATCHES}
              activeSwatchId={
                typeof activeToolbarBlock.content?.tint === "string" &&
                activeToolbarBlock.content.tint !== "none"
                  ? activeToolbarBlock.content.tint
                  : null
              }
              onSelectSwatch={(id) => {
                const current = activeToolbarBlock.content?.tint;
                const nextTint: BlockTint =
                  !id || current === id ? "none" : (id as BlockTint);
                void updateBlock(activeToolbarBlock.id, {
                  content: { ...activeToolbarBlock.content, tint: nextTint },
                });
              }}
              bold={Boolean(activeToolbarBlock.content?.bold)}
              underline={Boolean(activeToolbarBlock.content?.underline)}
              italic={Boolean(activeToolbarBlock.content?.italic)}
              onCopy={() => {
                navigator.clipboard
                  .writeText(floatingToolbar.selectedText)
                  .then(() => toast.success("Copied"))
                  .catch(() => toast.error("Failed to copy"));
                setFloatingToolbar(null);
              }}
              onToggleBold={() =>
                void updateBlock(activeToolbarBlock.id, {
                  content: {
                    ...activeToolbarBlock.content,
                    bold: !activeToolbarBlock.content?.bold,
                  },
                })
              }
              onToggleUnderline={() =>
                void updateBlock(activeToolbarBlock.id, {
                  content: {
                    ...activeToolbarBlock.content,
                    underline: !activeToolbarBlock.content?.underline,
                  },
                })
              }
              onToggleItalic={() =>
                void updateBlock(activeToolbarBlock.id, {
                  content: {
                    ...activeToolbarBlock.content,
                    italic: !activeToolbarBlock.content?.italic,
                  },
                })
              }
              onShare={() => {
                navigator.clipboard
                  .writeText(floatingToolbar.selectedText)
                  .then(() => toast.success("Copied quote to share"))
                  .catch(() => toast.error("Failed to copy"));
                setFloatingToolbar(null);
              }}
            />
          </div>,
          document.body,
        )}
    </div>
  );
});

// ── Toggle Block (Clean collapsible, no emojis) ───────────────────────────────

function ToggleBlockView({
  block,
  onUpdate,
}: {
  block: NoteBlock;
  onUpdate: (patch: Record<string, unknown>) => void;
}) {
  const c = block.content ?? {};
  const open = c.open !== false;
  const title = typeof c.text === "string" ? c.text : "";
  const body = typeof c.body === "string" ? c.body : "";

  return (
    <div className="py-1 px-1 flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUpdate({ open: !open });
          }}
          className="w-5 h-5 rounded flex items-center justify-center hover:bg-surface-2 cursor-pointer shrink-0"
        >
          <Icon
            icon={ChevronRight}
            size={14}
            color="muted"
            className={`transition-transform ${open ? "rotate-90" : ""}`}
          />
        </button>
        <input
          type="text"
          value={title}
          onChange={(e) => onUpdate({ text: e.target.value })}
          placeholder="Toggle heading"
          className="flex-1 bg-transparent outline-none text-sm font-medium text-text-primary placeholder:text-text-muted/50"
        />
      </div>
      {open && (
        <textarea
          rows={1}
          value={body}
          onChange={(e) => {
            autoResize(e.currentTarget);
            onUpdate({ body: e.target.value });
          }}
          placeholder="Write collapsible details..."
          className="ml-6 bg-transparent outline-none resize-none text-sm leading-[18px] text-text-primary placeholder:text-text-muted/50"
        />
      )}
    </div>
  );
}
