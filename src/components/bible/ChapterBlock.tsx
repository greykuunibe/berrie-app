import { memo, useCallback, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { VerseBlock } from "./VerseBlock";
import { TextSelectionToolbar } from "./TextSelectionToolbar";
import { EmptyState } from "@components/primitives";
import { Bible } from "@Icons";
import { useAnnotationStore, chapterKey } from "@/stores/annotation.store";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { toWords } from "@/lib/toWords";
import { toast } from "@/lib/toast";
import type { HighlightColor } from "./highlight";
import type { TextHighlight } from "./VerseBlock";
import type { StoredHighlight, StoredNote } from "@/stores/annotation.store";
import type { Verse } from "@/types";

export interface ChapterBlockProps {
  bookId: number;
  chapterNumber: number;
  verses: Verse[];
  isActive?: boolean;
  isLoading?: boolean;
  isEmpty?: boolean;
  searchQuery?: string;
  searchMatch?: { verse: number; start: number; end: number };
  commentaryVerseRanges?: { from: number; to: number }[];
  dimText?: boolean;
}

type SelectionRange = { verseNumber: number; start: number; end: number };

const EMPTY_STORED_HIGHLIGHTS: StoredHighlight[] = [];
const EMPTY_CHAPTER_NOTES: Record<number, StoredNote[]> = {};
const EMPTY_TEXT_HIGHLIGHTS: TextHighlight[] = [];

function getAbsoluteOffset(container: Node, node: Node, offset: number): number {
  let total = 0;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let current: Node | null = walker.nextNode();
  while (current) {
    if (current === node) return total + offset;
    total += current.textContent?.length ?? 0;
    current = walker.nextNode();
  }
  return total + offset;
}

export const ChapterBlock = memo(function ChapterBlock({
  bookId,
  chapterNumber,
  verses,
  isLoading,
  isEmpty,
  searchQuery,
  searchMatch,
  commentaryVerseRanges,
  dimText,
}: ChapterBlockProps) {
  const chKey = chapterKey(bookId, chapterNumber);

  // Granular per-chapter selectors — editing highlights/notes in Chapter 1 never re-renders Chapters 2–150
  const chapterHighlights = useAnnotationStore(
    (s) => s.highlights[chKey] ?? EMPTY_STORED_HIGHLIGHTS,
  );
  const chapterNotes = useAnnotationStore(
    (s) => s.notesByChapter[chKey] ?? EMPTY_CHAPTER_NOTES,
  );
  const addHighlight = useAnnotationStore((s) => s.addHighlight);
  const removeHighlight = useAnnotationStore((s) => s.removeHighlight);
  const addNote = useAnnotationStore((s) => s.addNote);
  const { user } = useCurrentUser();

  function requireAuth(action: () => void) {
    if (user) { action(); return; }
    toast.info("Sign in to save highlights and notes", {
      action: { label: "Sign in", onClick: () => { window.location.hash = "/auth"; } },
    });
  }

  const verseTextRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const skipNextMouseUp = useRef(false);

  const [activeSelection, setActiveSelection] = useState<{
    ranges: SelectionRange[];
    rect: { top: number; bottom: number; left: number; width: number };
    text: string;
  } | null>(null);

  // Scoped container mouseup listener (replaces N global document listeners + debug console.logs)
  const handleMouseUp = useCallback(() => {
    if (skipNextMouseUp.current) {
      skipNextMouseUp.current = false;
      return;
    }

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0);
    const selectedRanges: SelectionRange[] = [];
    const sortedEntries = [...verseTextRefs.current.entries()].sort((a, b) => a[0] - b[0]);

    for (const [verseNum, textEl] of sortedEntries) {
      if (!textEl || !range.intersectsNode(textEl)) continue;

      const startInVerse = textEl.contains(range.startContainer);
      const endInVerse = textEl.contains(range.endContainer);

      let start: number;
      let end: number;

      if (startInVerse && endInVerse) {
        start = getAbsoluteOffset(textEl, range.startContainer, range.startOffset);
        end = getAbsoluteOffset(textEl, range.endContainer, range.endOffset);
      } else if (startInVerse) {
        start = getAbsoluteOffset(textEl, range.startContainer, range.startOffset);
        end = textEl.textContent?.length ?? 0;
      } else if (endInVerse) {
        start = 0;
        end = getAbsoluteOffset(textEl, range.endContainer, range.endOffset);
      } else {
        start = 0;
        end = textEl.textContent?.length ?? 0;
      }

      if (start < end) selectedRanges.push({ verseNumber: verseNum, start, end });
    }

    if (!selectedRanges.length) return;

    const rect = range.getBoundingClientRect();
    setActiveSelection({
      ranges: selectedRanges,
      rect: { top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width },
      text: sel.toString(),
    });
  }, []);

  const handleRegisterVerseRef = useCallback((verseNumber: number, el: HTMLSpanElement | null) => {
    if (el) verseTextRefs.current.set(verseNumber, el);
    else verseTextRefs.current.delete(verseNumber);
  }, []);

  // Precompute per-verse highlight arrays once per chapter/highlight update so VerseBlock memo holds
  const highlightsByVerse = useMemo(() => {
    const map = new Map<number, TextHighlight[]>();
    if (!chapterHighlights.length || !verses.length) return map;

    for (const v of verses) {
      const slices: TextHighlight[] = [];
      for (const h of chapterHighlights) {
        if (h.fromVerse <= v.number && h.toVerse >= v.number) {
          const start = h.fromVerse === v.number ? h.fromOffset : 0;
          const end = h.toVerse === v.number ? h.toOffset : v.text.length;
          if (start < end) slices.push({ start, end, color: h.color });
        }
      }
      if (slices.length > 0) map.set(v.number, slices);
    }
    return map;
  }, [chapterHighlights, verses]);

  const selectedRangesByVerse = useMemo(() => {
    const map = new Map<number, Array<{ start: number; end: number }>>();
    for (const range of activeSelection?.ranges ?? []) {
      const ranges = map.get(range.verseNumber) ?? [];
      ranges.push({ start: range.start, end: range.end });
      map.set(range.verseNumber, ranges);
    }
    return map;
  }, [activeSelection]);

  const versesByNumber = useMemo(() => {
    const map = new Map<number, Verse>();
    for (const v of verses) map.set(v.number, v);
    return map;
  }, [verses]);

  const commentaryVerseSet = useMemo(() => {
    if (!commentaryVerseRanges?.length) return null;
    const set = new Set<number>();
    for (const r of commentaryVerseRanges) {
      for (let n = r.from; n <= r.to; n++) set.add(n);
    }
    return set;
  }, [commentaryVerseRanges]);

  const handleHighlightClick = useCallback(
    (start: number, end: number, color: HighlightColor, rect: DOMRect, verseNumber: number) => {
      const hl = chapterHighlights.find(
        (h) =>
          h.color === color &&
          h.fromVerse <= verseNumber &&
          h.toVerse >= verseNumber &&
          (h.fromVerse < verseNumber || h.fromOffset <= start) &&
          (h.toVerse > verseNumber || h.toOffset >= end),
      );
      if (!hl) return;

      const ranges: SelectionRange[] = [];
      for (let n = hl.fromVerse; n <= hl.toVerse; n++) {
        const verse = versesByNumber.get(n);
        if (!verse) continue;
        ranges.push({
          verseNumber: n,
          start: n === hl.fromVerse ? hl.fromOffset : 0,
          end: n === hl.toVerse ? hl.toOffset : verse.text.length,
        });
      }

      const text = ranges
        .map((r) => versesByNumber.get(r.verseNumber)?.text.slice(r.start, r.end) ?? "")
        .join(" ");

      setActiveSelection({
        ranges,
        rect: { top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width },
        text,
      });
    },
    [chapterHighlights, versesByNumber],
  );

  function dismiss() {
    setActiveSelection(null);
    window.getSelection()?.removeAllRanges();
  }

  const overlappingColor: HighlightColor | null = activeSelection
    ? (() => {
        if (!activeSelection.ranges.length) return null;
        const first = activeSelection.ranges[0];
        const last = activeSelection.ranges[activeSelection.ranges.length - 1];
        const hl = chapterHighlights.find(
          (h) =>
            h.fromVerse <= first.verseNumber &&
            h.fromOffset <= first.start &&
            h.toVerse >= last.verseNumber &&
            h.toOffset >= last.end,
        );
        return hl?.color ?? null;
      })()
    : null;

  return (
    <div
      onMouseUp={handleMouseUp}
      className={`flex flex-col items-start w-full ${isLoading ? " h-full min-h-225" : ""}`}
    >
      <span className="text-2xl w-full border-b border-border-gray-1 uppercase font-semibold py-4 mb-8 leading-tight">
        Chapter {toWords(chapterNumber)}
      </span>

      <div className="flex flex-col gap-3 w-full flex-1">
        {isLoading
          ? Array.from({ length: 30 }).map((_, i) => (
              <div
                key={i}
                className="h-4 rounded-full bg-surface-0 animate-pulse"
                style={{ width: `${55 + (i % 7) * 7}%` }}
              />
            ))
          : isEmpty
          ? (
              <div className="flex flex-1 items-center justify-center py-16">
                <EmptyState
                  icon={Bible}
                  title="No verses found"
                  description="This chapter couldn't be loaded. Try switching translations."
                />
              </div>
            )
          : verses.map((v) => {
              const isCommentaryHighlighted = commentaryVerseSet?.has(v.number) ?? false;
              const vSearchRange =
                searchMatch?.verse === v.number
                  ? { start: searchMatch.start, end: searchMatch.end }
                  : undefined;

              return (
                <div
                  key={v.id}
                  data-chapter={chapterNumber}
                  data-verse={v.number}
                  style={{
                    backgroundColor: isCommentaryHighlighted ? "var(--color-highlight-commentary)" : undefined,
                    borderRadius: "6px",
                    transition: "background-color 0.3s ease",
                  }}
                >
                  <VerseBlock
                    number={v.number}
                    text={v.text}
                    dimText={dimText}
                    highlights={highlightsByVerse.get(v.number) ?? EMPTY_TEXT_HIGHLIGHTS}
                    selectedRanges={selectedRangesByVerse.get(v.number) ?? []}
                    hasNote={(chapterNotes[v.number]?.length ?? 0) > 0}
                    notePreview={chapterNotes[v.number]?.map((note) => note.text.trim()).filter(Boolean).join(" ")}
                    searchQuery={searchQuery}
                    searchRange={vSearchRange}
                    onRegisterVerseRef={handleRegisterVerseRef}
                    onHighlightClick={handleHighlightClick}
                  />
                </div>
              );
            })}
      </div>

      {activeSelection &&
        createPortal(
          <>
            <div className="fixed inset-0 z-998" onClick={dismiss} />
            <div
              className="fixed z-999"
              data-selection-toolbar
              onMouseDown={() => { skipNextMouseUp.current = true; }}
              style={{
                top: activeSelection.rect.bottom - 200,
                left: Math.max(
                  8,
                  Math.min(
                    window.innerWidth - 322,
                    activeSelection.rect.left + activeSelection.rect.width / 2 - 157,
                  ),
                ),
              }}
            >
              <TextSelectionToolbar
                activeColor={overlappingColor}
                selectedText={activeSelection.text}
                onHighlight={(color) => {
                  const first = activeSelection.ranges[0];
                  const last = activeSelection.ranges[activeSelection.ranges.length - 1];
                  if (color === null) {
                    void removeHighlight(bookId, chapterNumber, first.verseNumber, first.start, last.verseNumber, last.end);
                    dismiss();
                  } else {
                    requireAuth(() => {
                      void addHighlight(bookId, chapterNumber, first.verseNumber, first.start, last.verseNumber, last.end, color);
                      dismiss();
                    });
                  }
                }}
                onSaveNote={(noteText) => {
                  requireAuth(() => {
                    const [r] = activeSelection.ranges;
                    void addNote(bookId, chapterNumber, r.verseNumber, r.start, r.end, noteText);
                    toast.success("Note saved");
                    dismiss();
                  });
                }}
                onClose={dismiss}
              />
            </div>
          </>,
          document.body,
        )}
    </div>
  );
});
