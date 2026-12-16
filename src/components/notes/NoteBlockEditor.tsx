import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import DOMPurify from "dompurify";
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
import { useSettingsStore } from "@/stores/settings.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useBibleStore } from "@/stores/bible.store";
import { fetchBooks, fetchTranslations } from "@/lib/bible.service";
import {
  parseAtVerseReference,
  resolveAtVerseReference,
  resolveVerseByIds,
  type SelectedBibleVerse,
} from "@/lib/verse-reference";
import {
  formatFileSize,
  getBlockTintStyle,
  getBlockTextColor,
  NOTE_COLOR_SWATCHES,
} from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type { BlockAlign, BlockTint, NoteBlock, NoteBlockType, Translation } from "@/types";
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

const INLINE_TEXT_TAGS = ["b", "strong", "i", "em", "u", "s", "strike", "br", "div", "p", "kbd"];
const INLINE_VERSE_KBD_CLASS =
  "px-1.5 py-0.5 rounded-md bg-surface-0 border border-border-gray-1 text-xs font-mono text-text-primary align-baseline cursor-help";

function sanitizeInlineHtml(html: string): string {
  const sanitized = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: INLINE_TEXT_TAGS,
    ALLOWED_ATTR: [
      "class",
      "contenteditable",
      "data-inline-verse",
      "data-reference",
      "data-translation",
      "data-verse-text",
    ],
  });
  const container = document.createElement("div");
  container.innerHTML = sanitized;
  container.querySelectorAll("*").forEach((element) => {
    const isInlineVerse =
      element.tagName === "KBD" &&
      element.getAttribute("data-inline-verse") === "true";
    if (isInlineVerse) return;
    [
      "class",
      "contenteditable",
      "data-inline-verse",
      "data-reference",
      "data-translation",
      "data-verse-text",
    ].forEach((attribute) => element.removeAttribute(attribute));
  });
  container.querySelectorAll("kbd").forEach((kbd) => {
    if (kbd.getAttribute("data-inline-verse") !== "true") {
      kbd.replaceWith(...Array.from(kbd.childNodes));
      return;
    }
    kbd.className = INLINE_VERSE_KBD_CLASS;
    kbd.setAttribute("contenteditable", "false");
  });
  return container.innerHTML;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getEditableHtml(content: Record<string, unknown>): string {
  if (typeof content.richHtml === "string") {
    return sanitizeInlineHtml(content.richHtml);
  }
  const text = typeof content.text === "string" ? content.text : "";
  return escapeHtml(text).replace(/\r\n?|\n/g, "<br>");
}

function createInlineVerseReferenceHtml(verse: SelectedBibleVerse): string {
  return `<kbd data-inline-verse="true" data-reference="${escapeHtml(verse.reference)}" data-translation="${escapeHtml(verse.translation)}" data-verse-text="${escapeHtml(verse.text)}" contenteditable="false" class="${INLINE_VERSE_KBD_CLASS}">${escapeHtml(verse.reference)}</kbd>`;
}

interface AtVerseToken {
  raw: string;
  start: number;
  end: number;
}

const AT_VERSE_TOKEN_PATTERN =
  /@\s*(?:[1-3]\s*)?[a-zA-Z][a-zA-Z\s.]*?[:.\s]+\s*\d+\s*[:.\s]\s*\d+(?:\s*[-–—]\s*\d+)?/g;

function findAtVerseToken(text: string, includeEnd = false): AtVerseToken | null {
  AT_VERSE_TOKEN_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = AT_VERSE_TOKEN_PATTERN.exec(text))) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;
    const terminator = text[end];
    if (!terminator ? !includeEnd : !/[\s,.;!?)]/.test(terminator)) continue;
    return { raw, start, end };
  }
  return null;
}

function getEditableText(el: HTMLElement): string {
  let text = "";

  function append(node: Node, isRoot = false) {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? "";
      return;
    }
    if (node instanceof HTMLBRElement) {
      text += "\n";
      return;
    }
    const isBlock =
      !isRoot &&
      node instanceof HTMLElement &&
      (node.tagName === "DIV" || node.tagName === "P");
    if (isBlock && text.length > 0 && !text.endsWith("\n")) text += "\n";
    node.childNodes.forEach((child) => append(child));
  }

  append(el, true);
  return text;
}

function getSelectionOffset(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(root);
  range.setEnd(node, offset);
  const fragment = range.cloneContents();
  const holder = document.createElement("div");
  holder.append(fragment);
  return getEditableText(holder).length;
}

function getEditableSelection(el: HTMLElement): { start: number; end: number } {
  const selection = window.getSelection();
  if (
    !selection ||
    !selection.anchorNode ||
    !selection.focusNode ||
    !el.contains(selection.anchorNode) ||
    !el.contains(selection.focusNode)
  ) {
    return { start: 0, end: 0 };
  }
  const anchor = getSelectionOffset(el, selection.anchorNode, selection.anchorOffset);
  const focus = getSelectionOffset(el, selection.focusNode, selection.focusOffset);
  return { start: Math.min(anchor, focus), end: Math.max(anchor, focus) };
}

function findEditablePoint(
  root: HTMLElement,
  targetOffset: number,
): { node: Node; offset: number } {
  let currentOffset = 0;
  let endsWithLineBreak = false;
  const found: { value: { node: Node; offset: number } | null } = { value: null };

  function visit(node: Node): void {
    if (found.value) return;
    if (
      node instanceof HTMLElement &&
      node.matches('kbd[data-inline-verse="true"]')
    ) {
      const parent = node.parentNode;
      const index = parent
        ? (Array.prototype.indexOf.call(parent.childNodes, node) as number)
        : 0;
      const length = getEditableText(node).length;
      if (targetOffset <= currentOffset) {
        found.value = { node: parent ?? root, offset: index };
      } else if (targetOffset <= currentOffset + length) {
        found.value = { node: parent ?? root, offset: index + 1 };
      } else {
        currentOffset += length;
      }
      return;
    }
    const isBlock =
      node !== root &&
      node instanceof HTMLElement &&
      (node.tagName === "DIV" || node.tagName === "P");
    if (isBlock && currentOffset > 0 && !endsWithLineBreak) {
      const parent = node.parentNode;
      const index = parent ? Array.prototype.indexOf.call(parent.childNodes, node) as number : 0;
      if (targetOffset <= currentOffset + 1) {
        found.value = { node: parent ?? root, offset: index };
        return;
      }
      currentOffset += 1;
      endsWithLineBreak = true;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const length = node.textContent?.length ?? 0;
      if (targetOffset <= currentOffset + length) {
        found.value = { node, offset: Math.max(0, targetOffset - currentOffset) };
        return;
      }
      currentOffset += length;
      endsWithLineBreak = node.textContent?.endsWith("\n") ?? endsWithLineBreak;
      return;
    }
    if (node instanceof HTMLBRElement) {
      const parent = node.parentNode;
      const index = parent ? Array.prototype.indexOf.call(parent.childNodes, node) as number : 0;
      if (targetOffset <= currentOffset) {
        found.value = { node: parent ?? root, offset: index };
        return;
      }
      currentOffset += 1;
      endsWithLineBreak = true;
      if (targetOffset <= currentOffset) {
        found.value = { node: parent ?? root, offset: index + 1 };
      }
      return;
    }
    node.childNodes.forEach(visit);
  }

  visit(root);
  if (found.value) return found.value;
  return { node: root, offset: root.childNodes.length };
}

function setEditableSelection(root: HTMLElement, start: number, end = start) {
  const range = document.createRange();
  const startPoint = findEditablePoint(root, start);
  const endPoint = findEditablePoint(root, end);
  range.setStart(startPoint.node, startPoint.offset);
  range.setEnd(endPoint.node, endPoint.offset);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

function getEditableHtmlSlice(root: HTMLElement, start: number, end: number): string {
  const range = document.createRange();
  const startPoint = findEditablePoint(root, start);
  const endPoint = findEditablePoint(root, end);
  range.setStart(startPoint.node, startPoint.offset);
  range.setEnd(endPoint.node, endPoint.offset);
  const holder = document.createElement("div");
  holder.append(range.cloneContents());
  return sanitizeInlineHtml(holder.innerHTML);
}

function autoResize(el: HTMLElement | null) {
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

interface InlineVersePreviewState {
  element: HTMLElement;
  reference: string;
  translation: string;
  text: string;
  top: number;
  left: number;
  placement: "above" | "below";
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
  const enterToNewLine = useSettingsStore((s) => s.enterToNewLine);
  const spellcheckerLanguage = useSettingsStore((s) => s.spellcheckerLanguage);

  const openTab = useTabsStore((s) => s.openTab);
  const books = useBibleStore((s) => s.books);
  const translations = useBibleStore((s) => s.translations);
  const activeTranslation = useBibleStore((s) => s.activeTranslation);
  const selectBook = useBibleStore((s) => s.selectBook);
  const loadChapters = useBibleStore((s) => s.loadChapters);

  const inputRefs = useRef<Map<string, HTMLDivElement>>(new Map());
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
  const [inlineVersePreview, setInlineVersePreview] = useState<InlineVersePreviewState | null>(null);
  const inlineVerseCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingInlineVerseBlocks = useRef(new Set<string>());

  const [blockMenuId, setBlockMenuId] = useState<string | null>(null);
  const [floatingToolbar, setFloatingToolbar] = useState<FloatingToolbarState | null>(null);
  const [hoveredDragHandleBlockId, setHoveredDragHandleBlockId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    blockId: string;
    fromIndex: number;
    dropIndex: number;
  } | null>(null);

  const clearInlineVerseCloseTimer = useCallback(() => {
    if (inlineVerseCloseTimerRef.current) {
      clearTimeout(inlineVerseCloseTimerRef.current);
      inlineVerseCloseTimerRef.current = null;
    }
  }, []);

  const scheduleInlineVersePreviewClose = useCallback(() => {
    clearInlineVerseCloseTimer();
    inlineVerseCloseTimerRef.current = setTimeout(() => {
      setInlineVersePreview(null);
      inlineVerseCloseTimerRef.current = null;
    }, 220);
  }, [clearInlineVerseCloseTimer]);

  const showInlineVersePreview = useCallback(
    (element: HTMLElement) => {
      clearInlineVerseCloseTimer();
      const reference = element.dataset.reference ?? element.textContent?.trim() ?? "";
      const text = element.dataset.verseText ?? "";
      if (!reference) return;
      const rect = element.getBoundingClientRect();
      const placement = rect.top >= 170 ? "above" : "below";
      const popoverWidth = Math.min(320, window.innerWidth * 0.9);
      setInlineVersePreview({
        element,
        reference,
        translation: element.dataset.translation ?? "KJV",
        text,
        top: placement === "above" ? rect.top : rect.bottom + 8,
        left: Math.min(
          Math.max(rect.left + rect.width / 2, popoverWidth / 2 + 8),
          window.innerWidth - popoverWidth / 2 - 8,
        ),
        placement,
      });
    },
    [clearInlineVerseCloseTimer],
  );

  const sortedBlocks = useMemo(
    () => [...blocks].sort((a, b) => a.position - b.position),
    [blocks],
  );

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

  // Sync editable HTML from stored block content without replacing the active
  // DOM during typing or a selection-format shortcut.
  useLayoutEffect(() => {
    for (const block of sortedBlocks) {
      const el = inputRefs.current.get(block.id);
      if (!el) continue;

      const expectedText = typeof block.content?.text === "string" ? block.content.text : "";
      const expectedHtml = sanitizeInlineHtml(getEditableHtml(block.content ?? {}));
      const currentText = getEditableText(el);
      const currentHtml = sanitizeInlineHtml(el.innerHTML);
      const isFocused = document.activeElement === el;

      if (currentText !== expectedText || currentHtml !== expectedHtml) {
        const selection = isFocused ? getEditableSelection(el) : null;
        el.innerHTML = expectedHtml;
        if (selection) {
          const max = getEditableText(el).length;
          setEditableSelection(el, Math.min(selection.start, max), Math.min(selection.end, max));
        }
      }
      autoResize(el);
    }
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

  useEffect(() => {
    if (!inlineVersePreview) return;

    function isInlineVerseTarget(target: EventTarget | null): boolean {
      return (
        target instanceof Element &&
        Boolean(
          target.closest('kbd[data-inline-verse="true"]') ||
            target.closest("[data-inline-verse-popover]")
        )
      );
    }

    function onPointerMove(event: PointerEvent) {
      if (isInlineVerseTarget(event.target)) {
        clearInlineVerseCloseTimer();
      } else {
        scheduleInlineVersePreviewClose();
      }
    }

    function onMouseDown(event: MouseEvent) {
      if (!isInlineVerseTarget(event.target)) setInlineVersePreview(null);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setInlineVersePreview(null);
    }

    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
      clearInlineVerseCloseTimer();
    };
  }, [inlineVersePreview, clearInlineVerseCloseTimer, scheduleInlineVersePreviewClose]);

  const focusBlockInput = useCallback((blockId: string, toEnd = true) => {
    requestAnimationFrame(() => {
      const el = inputRefs.current.get(blockId);
      if (el) {
        el.focus();
        if (toEnd) {
          const len = getEditableText(el).length;
          setEditableSelection(el, len);
        } else {
          setEditableSelection(el, 0);
        }
      }
    });
  }, []);

  const focusBlockAtEnd = useCallback((blockId: string) => {
    requestAnimationFrame(() => {
      const editor = inputRefs.current.get(blockId);
      if (editor) {
        editor.focus();
        setEditableSelection(editor, getEditableText(editor).length);
        return;
      }
      const blockElement = blockElRefs.current.get(blockId);
      if (blockElement) {
        blockElement.focus();
        blockElement.scrollIntoView({ block: "nearest" });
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
      opts?: {
        insertNextLine?: boolean;
        silentIfIncomplete?: boolean;
        inline?: { start: number; reference: string; text: string };
      },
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

        if (opts?.inline) {
          const editor = inputRefs.current.get(blockId);
          const liveText = editor ? getEditableText(editor) : opts.inline.text;
          const tokenStart =
            liveText.indexOf(opts.inline.reference, opts.inline.start) >= 0
              ? liveText.indexOf(opts.inline.reference, opts.inline.start)
              : liveText.lastIndexOf(opts.inline.reference);
          if (tokenStart < 0) return false;
          const tokenEnd = tokenStart + opts.inline.reference.length;
          const prefix = liveText.slice(0, tokenStart);
          const suffix = liveText.slice(tokenEnd);
          const prefixHtml = editor
            ? getEditableHtmlSlice(editor, 0, tokenStart)
            : escapeHtml(prefix);
          const suffixHtml = editor
            ? getEditableHtmlSlice(editor, tokenEnd, liveText.length)
            : escapeHtml(suffix);
          const currentBlock = useNotesStore
            .getState()
            .blocksByNote[noteId]
            ?.find((candidate) => candidate.id === blockId);
          const existingContent = currentBlock?.content ?? {};
          const hasSurroundingText = Boolean(prefix.trim() || suffix.trim());

          if (hasSurroundingText) {
            const text = `${prefix}${resolved.reference}${suffix}`;
            const richHtml = `${prefixHtml}${createInlineVerseReferenceHtml(resolved)}${suffixHtml}`;
            await updateBlock(blockId, {
              type: "text",
              content: { ...existingContent, text, richHtml },
            });

            if (opts.insertNextLine && !suffix.trim()) {
              const created = await insertBlockAfter(noteId, blockId, "text", { text: "" });
              if (created) {
                onActiveBlockChange(created.id);
                focusBlockInput(created.id, false);
              }
            } else {
              onActiveBlockChange(blockId);
            }
            return true;
          }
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
    (
      block: NoteBlock,
      nextText: string,
      el: HTMLDivElement,
      richHtml = sanitizeInlineHtml(el.innerHTML),
    ) => {
      autoResize(el);

      // Markdown shortcut auto-transforms for plain text blocks
      if (block.type === "text") {
        if (nextText === "# ") {
          void updateBlock(block.id, { type: "h1", content: { ...block.content, text: "", richHtml: undefined } });
          return;
        }
        if (nextText === "## ") {
          void updateBlock(block.id, { type: "h2", content: { ...block.content, text: "", richHtml: undefined } });
          return;
        }
        if (nextText === "### ") {
          void updateBlock(block.id, { type: "h3", content: { ...block.content, text: "", richHtml: undefined } });
          return;
        }
        if (nextText === "- " || nextText === "* ") {
          void updateBlock(block.id, { type: "bullet", content: { ...block.content, text: "", richHtml: undefined } });
          return;
        }
        if (nextText === "1. ") {
          void updateBlock(block.id, { type: "numbered", content: { ...block.content, text: "", richHtml: undefined } });
          return;
        }
        if (nextText === "[] ") {
          void updateBlock(block.id, {
            type: "todo",
            content: { ...block.content, text: "", checked: false, richHtml: undefined },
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

      // Turn a completed @reference into an inline token or a verse block.
      if (block.type === "text") {
        const token = findAtVerseToken(nextText);
        if (token && !pendingInlineVerseBlocks.current.has(block.id)) {
          pendingInlineVerseBlocks.current.add(block.id);
          void commitAtVerseReference(block.id, token.raw, {
            silentIfIncomplete: true,
            inline: { start: token.start, reference: token.raw, text: nextText },
          })
            .then((committed) => {
              if (committed) return;
              const editor = inputRefs.current.get(block.id);
              const current = useNotesStore
                .getState()
                .blocksByNote[noteId]
                ?.find((candidate) => candidate.id === block.id);
              if (editor && current) {
                void updateBlock(block.id, {
                  content: {
                    ...current.content,
                    text: getEditableText(editor),
                    richHtml: sanitizeInlineHtml(editor.innerHTML),
                  },
                });
              }
            })
            .finally(() => pendingInlineVerseBlocks.current.delete(block.id));
          return;
        }
      }

      void updateBlock(block.id, {
        content: { ...block.content, text: nextText, richHtml },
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

  const handleEditableInput = useCallback(
    (block: NoteBlock, el: HTMLDivElement) => {
      const nextText = getEditableText(el);
      handleTextChange(block, nextText, el, sanitizeInlineHtml(el.innerHTML));
    },
    [handleTextChange],
  );

  const handleTextPaste = useCallback(
    async (
      e: React.ClipboardEvent<HTMLDivElement>,
      block: NoteBlock,
    ) => {
      const pastedBlocks = getPastedTextBlocks(
        e.clipboardData.getData("text/html"),
        e.clipboardData.getData("text/plain"),
      );
      const textarea = e.currentTarget;
      if (pastedBlocks.length <= 1) {
        e.preventDefault();
        const plainText = e.clipboardData
          .getData("text/plain")
          .replace(/\r\n?/g, "\n");
        document.execCommand("insertText", false, plainText || pastedBlocks[0]?.text || "");
        handleEditableInput(block, textarea);
        return;
      }

      e.preventDefault();
      const text = getEditableText(textarea);
      const selection = getEditableSelection(textarea);
      const before = text.slice(0, selection.start);
      const after = text.slice(selection.end);
      const firstBlock = pastedBlocks[0];
      if (!firstBlock) return;

      await updateBlock(block.id, {
        type: firstBlock.type,
        content: { ...block.content, text: before + firstBlock.text, richHtml: undefined },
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
    [focusBlockInput, handleEditableInput, insertBlockAfter, noteId, onActiveBlockChange, updateBlock],
  );

  const handleTextKeyDown = useCallback(
    async (
      e: React.KeyboardEvent<HTMLDivElement>,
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
        const selection = getEditableSelection(e.currentTarget);
        const command = k === "b" ? "bold" : k === "i" ? "italic" : k === "u" ? "underline" : null;
        if (command && selection.end > selection.start) {
          e.preventDefault();
          document.execCommand("styleWithCSS", false, "false");
          document.execCommand(command, false);
          const el = e.currentTarget;
          requestAnimationFrame(() => {
            const current = useNotesStore
              .getState()
              .blocksByNote[noteId]
              ?.find((candidate) => candidate.id === block.id);
            const nextText = getEditableText(el);
            const nextHtml = sanitizeInlineHtml(el.innerHTML);
            if (
              current &&
              (current.content.text !== nextText || current.content.richHtml !== nextHtml)
            ) {
              handleEditableInput(current, el);
            }
          });
          return;
        }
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

      const el = e.currentTarget;
      const text = getEditableText(el);

      // Let the browser add a line inside the current block when requested.
      if (e.key === "Enter" && !e.shiftKey && block.type !== "code" && enterToNewLine) {
        return;
      }

      // Enter converts @reference into a VerseCard, or inserts next block
      if (e.key === "Enter" && !e.shiftKey && block.type !== "code") {
        e.preventDefault();
        if (block.type === "text") {
          const token = findAtVerseToken(text, true);
          if (token) {
            await commitAtVerseReference(block.id, token.raw, {
              insertNextLine: true,
              silentIfIncomplete: true,
              inline: { start: token.start, reference: token.raw, text },
            });
            return;
          }
        }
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

      // Backspace on an empty block moves to the previous block, whatever its type.
      if (e.key === "Backspace" && text.trim() === "") {
        const prevBlock = sortedBlocks[index - 1];
        if (prevBlock) {
          e.preventDefault();
          await deleteBlock(block.id);
          onActiveBlockChange(prevBlock.id);
          focusBlockAtEnd(prevBlock.id);
          return;
        }
        if (block.type !== "text") {
          e.preventDefault();
          await updateBlock(block.id, {
            type: "text",
            content: { ...block.content, text: "", richHtml: undefined },
          });
          return;
        }
      }

      // ArrowUp / ArrowDown block navigation
      const selection = getEditableSelection(el);
      if (e.key === "ArrowUp" && selection.start === 0 && selection.end === 0 && index > 0) {
        const prevBlock = sortedBlocks[index - 1];
        if (prevBlock && inputRefs.current.has(prevBlock.id)) {
          e.preventDefault();
          onActiveBlockChange(prevBlock.id);
          focusBlockInput(prevBlock.id, true);
        }
      } else if (
        e.key === "ArrowDown" &&
        selection.start === text.length &&
        selection.end === text.length &&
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
      applySlashCommand,
      commitAtVerseReference,
      deleteBlock,
      filteredSlashCommands,
      focusBlockAtEnd,
      focusBlockInput,
      handleEditableInput,
      insertBlockAfter,
      noteId,
      onActiveBlockChange,
      slashMenu,
      sortedBlocks,
      updateBlock,
      enterToNewLine,
    ],
  );

  // Show floating formatting toolbar when user selects text inside a block
  const handleEditableSelect = useCallback(
    (blockId: string, el: HTMLDivElement) => {
      const { start, end } = getEditableSelection(el);
      if (end - start <= 0) {
        setFloatingToolbar((prev) => (prev?.blockId === blockId ? null : prev));
        return;
      }
      const selected = getEditableText(el).slice(start, end);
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

      {inlineVersePreview &&
        createPortal(
          <div
            data-inline-verse-popover=""
            className="fixed z-2000 w-80 max-w-[90vw]"
            style={{
              top: inlineVersePreview.top,
              left: inlineVersePreview.left,
              transform:
                inlineVersePreview.placement === "above"
                  ? "translate(-50%, calc(-100% - 8px))"
                  : "translateX(-50%)",
            }}
            onPointerEnter={clearInlineVerseCloseTimer}
            onPointerLeave={scheduleInlineVersePreviewClose}
          >
            <VerseCard
              fullWidth
              reference={inlineVersePreview.reference}
              translation={inlineVersePreview.translation}
              text={inlineVersePreview.text}
            />
          </div>,
          document.body,
        )}

      {sortedBlocks.map((block, idx) => {
        const isActive = activeBlockId === block.id;
        const c = block.content ?? {};
        const tintStyle = getBlockTintStyle(
          typeof c.tint === "string" ? c.tint : undefined,
        );
        const blockTextColor = getBlockTextColor(
          typeof c.textColor === "string"
            ? c.textColor
            : typeof c.tint === "string"
              ? c.tint
              : undefined,
        );
        const inlineClasses = getInlineFormatClasses(c);
        const isMenuOpen = blockMenuId === block.id;
        const isDraggedBlock = dragState?.blockId === block.id;
        const showDropBefore =
          dragState !== null &&
          dragState.dropIndex === idx &&
          dragState.fromIndex !== idx &&
          dragState.fromIndex !== idx - 1;
        const textValue = typeof c.text === "string" ? c.text : "";
        const placeholder =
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
                        : "";

        return (
          <div
            key={block.id}
            data-block-id={block.id}
            tabIndex={-1}
            ref={(el) => {
              if (el) blockElRefs.current.set(block.id, el);
              else blockElRefs.current.delete(block.id);
            }}
            onClick={() => onActiveBlockChange(block.id)}
            onKeyDown={(event) => {
              if (
                event.key !== "Backspace" ||
                event.defaultPrevented ||
                event.target !== event.currentTarget
              ) {
                return;
              }
              const previousBlock = sortedBlocks[idx - 1];
              if (!previousBlock) return;
              event.preventDefault();
              onActiveBlockChange(previousBlock.id);
              focusBlockAtEnd(previousBlock.id);
            }}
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
                    textColor={blockTextColor ?? undefined}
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
                    <span className="select-none pl-2 pt-1.5 text-sm leading-4.5 text-text-primary shrink-0">
                      &bull;
                    </span>
                  )}
                  {block.type === "numbered" && (
                    <span className="select-none pl-2 pt-1 text-sm leading-4.5 text-text-primary tabular-nums shrink-0 min-w-5">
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
                      className={`mt-1.5 ml-1 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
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
                    {!textValue && placeholder && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 select-none ${getTextAreaTypography(block.type)} text-text-muted/50`}
                      >
                        {placeholder}
                      </div>
                    )}
                    {block.type === "text" && c.text === "@" && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none select-none absolute inset-0 overflow-hidden whitespace-nowrap truncate ${getTextAreaTypography(
                          block.type,
                        )}`}
                      >
                        <span className="invisible">@</span>
                        <span className="ml-1 text-text-muted/45">
                          Type a verse like @matthew:1:4 or @john 3:16 and press Enter
                        </span>
                      </div>
                    )}
                    <div
                      ref={(el) => {
                        if (el) {
                          inputRefs.current.set(block.id, el);
                          if (el.dataset.initialized !== block.id) {
                            el.innerHTML = sanitizeInlineHtml(getEditableHtml(c));
                            el.dataset.initialized = block.id;
                          }
                          autoResize(el);
                        } else {
                          inputRefs.current.delete(block.id);
                        }
                      }}
                      contentEditable
                      spellCheck
                      lang={spellcheckerLanguage}
                      suppressContentEditableWarning
                      role="textbox"
                      aria-multiline="true"
                      aria-label={placeholder || "Note text"}
                      onFocus={() => onActiveBlockChange(block.id)}
                      onSelect={(e) =>
                        handleEditableSelect(block.id, e.currentTarget)
                      }
                      onMouseOver={(event) => {
                        const target = event.target;
                        if (!(target instanceof Element)) return;
                        const inlineReference = target.closest<HTMLElement>(
                          'kbd[data-inline-verse="true"]',
                        );
                        if (inlineReference) showInlineVersePreview(inlineReference);
                      }}
                      onMouseLeave={() => {
                        if (inlineVersePreview) scheduleInlineVersePreviewClose();
                      }}
                      onPaste={(e) => void handleTextPaste(e, block)}
                      onInput={(e) =>
                        handleEditableInput(block, e.currentTarget)
                      }
                      onKeyDown={(e) => void handleTextKeyDown(e, block, idx)}
                      className={`w-full whitespace-pre-wrap wrap-break-word bg-transparent outline-none overflow-hidden ${getTextAreaTypography(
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
                      style={blockTextColor ? { color: blockTextColor } : undefined}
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
              className="max-h-75 overflow-y-auto"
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
          className="ml-6 bg-transparent outline-none resize-none text-sm leading-4.5 text-text-primary placeholder:text-text-muted/50"
        />
      )}
    </div>
  );
}
