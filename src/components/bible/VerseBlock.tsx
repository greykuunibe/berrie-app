import { memo, useCallback, type ReactNode } from "react";
import { AddNoteBadge } from "./AddNoteBadge";
import { HIGHLIGHT_COLORS, type HighlightColor } from "./highlight";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface TextHighlight {
  start: number;
  end: number;
  color: HighlightColor;
}

export interface VerseNote {
  start: number;
  end: number;
  text: string;
}

export interface VerseBlockProps {
  number: number;
  text: string;
  highlights?: TextHighlight[];
  selectedRanges?: Array<{ start: number; end: number }>;
  hasNote?: boolean;
  noteTitle?: string;
  noteSubtitle?: string;
  notePreview?: string;
  noteOpen?: boolean;
  searchQuery?: string;
  searchRange?: { start: number; end: number };
  dimText?: boolean;
  /** Callback to register the verse text span with ChapterBlock for selection detection */
  onRegisterTextRef?: (el: HTMLSpanElement | null) => void;
  /** Stable ref callback keyed by verse number (avoids per-verse inline closures) */
  onRegisterVerseRef?: (verseNumber: number, el: HTMLSpanElement | null) => void;
  /** Called when the user clicks an existing highlight mark */
  onHighlightClick?: (start: number, end: number, color: HighlightColor, rect: DOMRect, verseNumber: number) => void;
}

const EMPTY_HIGHLIGHTS: TextHighlight[] = [];
const EMPTY_SELECTED_RANGES: Array<{ start: number; end: number }> = [];

// ── Render highlighted + reacted text ────────────────────────────────────────

function renderHighlightedText(
  text: string,
  highlights: TextHighlight[],
  selectedRanges: Array<{ start: number; end: number }>,
  verseNumber: number,
  onHighlightClick?: (start: number, end: number, color: HighlightColor, rect: DOMRect, verseNumber: number) => void,
  searchQuery?: string,
  searchRange?: { start: number; end: number },
) {
  const searchRanges: Array<{ start: number; end: number }> = [];
  if (searchQuery) {
    const query = searchQuery.toLowerCase();
    const lowerText = text.toLowerCase();
    let cursor = 0;
    while (cursor < text.length) {
      const start = lowerText.indexOf(query, cursor);
      if (start < 0) break;
      searchRanges.push({ start, end: start + query.length });
      cursor = start + query.length;
    }
  }
  if (!highlights.length && !selectedRanges.length && !searchRanges.length) {
    return <>{text}</>;
  }

  const pts = [
    ...new Set([
      0,
      text.length,
      ...highlights.flatMap((h) => [h.start, h.end]),
      ...selectedRanges.flatMap((range) => [range.start, range.end]),
      ...searchRanges.flatMap((range) => [range.start, range.end]),
    ]),
  ].sort((a, b) => a - b);

  const atoms = pts.slice(0, -1).map((start, i) => {
    const end = pts[i + 1];
    const hl = highlights.find((h) => h.start <= start && h.end >= end) ?? null;
    const isSelected = selectedRanges.some(
      (range) => range.start <= start && range.end >= end,
    );
    const search = searchRanges.find(
      (range) => range.start <= start && range.end >= end,
    );
    const isSearchFill =
      search !== undefined &&
      searchRange?.start === search.start &&
      searchRange.end === search.end;
    return { start, end, content: text.slice(start, end), hl, isSelected, search, isSearchFill };
  });

  const nodes: ReactNode[] = atoms.map((atom, i) =>
    atom.hl || atom.isSelected || atom.search ? (
      <mark
        key={`hl-${atom.start}-${i}`}
        style={{
          background: atom.isSelected
            ? "var(--color-selection-bg)"
            : atom.isSearchFill
              ? "var(--color-highlight-search-bg)"
              : atom.search
                ? "transparent"
                : atom.hl
                  ? HIGHLIGHT_COLORS[atom.hl.color].bg
                  : "transparent",
          color: "var(--color-text-primary)",
          border: atom.search
            ? "1.5px solid var(--color-highlight-search-border)"
            : undefined,
          borderRadius: atom.search ? 3 : 2,
          paddingInline: 1,
          cursor: atom.hl ? "pointer" : undefined,
        }}
        onClick={atom.hl ? (e) => {
          e.stopPropagation();
          onHighlightClick?.(
            atom.hl!.start,
            atom.hl!.end,
            atom.hl!.color,
            (e.currentTarget as HTMLElement).getBoundingClientRect(),
            verseNumber,
          );
        } : undefined}
      >
        {atom.content}
      </mark>
    ) : (
      <span key={`t-${atom.start}-${i}`}>{atom.content}</span>
    ),
  );

  return <>{nodes}</>;
}

// ── VerseBlock ────────────────────────────────────────────────────────────────

export const VerseBlock = memo(function VerseBlock({
  number,
  text,
  highlights = EMPTY_HIGHLIGHTS,
  selectedRanges = EMPTY_SELECTED_RANGES,
  hasNote,
  noteTitle,
  noteSubtitle,
  notePreview,
  noteOpen,
  searchQuery,
  searchRange,
  dimText,
  onRegisterTextRef,
  onRegisterVerseRef,
  onHighlightClick,
}: VerseBlockProps) {
  const handleSpanRef = useCallback(
    (el: HTMLSpanElement | null) => {
      onRegisterTextRef?.(el);
      onRegisterVerseRef?.(number, el);
    },
    [number, onRegisterTextRef, onRegisterVerseRef],
  );

  return (
    <div className="relative self-stretch flex items-baseline gap-1.5">
      <span className="text-xs font-medium leading-4 text-text-muted shrink-0 select-none cursor-default">
        {number}
      </span>

      <span
        ref={handleSpanRef}
        className={`text-base font-medium leading-6.25 grow cursor-text ${dimText ? "text-text-muted" : "text-text-primary"}`}
      >
        {renderHighlightedText(
          text,
          highlights,
          selectedRanges,
          number,
          onHighlightClick,
          searchQuery,
          searchRange,
        )}
      </span>

      {hasNote && (
        <AddNoteBadge
          title={noteTitle}
          subtitle={noteSubtitle}
          preview={notePreview}
          defaultOpen={noteOpen}
        />
      )}
    </div>
  );
});
