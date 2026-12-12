import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import DOMPurify from "dompurify";
import { ButtonTrigger, ResourceCard, EmptyState, Loading, ToggleGroup } from "@components/primitives";
import { SelectionContainer } from "./SelectionContainer";
import { ChapterBlock } from "./ChapterBlock";
import { Icon } from "@components/primitives/Icons";
import { Commentary, CrossRef, Account, Info, Clock } from "@Icons";
import { useResourcesStore, type ResourceTab } from "@/stores/resources.store";
import { useBibleStore } from "@/stores/bible.store";
import { useReaderUIStore } from "@/stores/readerUI.store";
import { useTabsStore } from "@/stores/tabs.store";
import { fetchBookVerses, fetchChapters, fetchVerses } from "@/lib/bible.service";
import { LRUCache } from "@/lib/cache";
import type { CompareScrollController } from "@/lib/compare-scroll-sync";
import type { CrossReference, Translation, Chapter, Verse, Resource } from "@/types";

// Allowed tags and attributes for final commentary HTML sanitization
const PURIFY_CONFIG = {
  ALLOWED_TAGS: ["p", "br", "b", "strong", "em", "i", "u", "h1", "h2", "h3", "h4", "span", "sup", "div", "ul", "ol", "li", "blockquote", "a"],
  ALLOWED_ATTR: ["class", "style", "dir", "data-ref"],
} satisfies Parameters<typeof DOMPurify.sanitize>[1];

// Splits overly long <p> blocks into readable 2-sentence chunks
function splitLongParagraphs(html: string): string {
  const OPENER = [
    "For", "But", "Now", "Hence", "Therefore", "Moreover", "Indeed", "Thus",
    "Although", "Yet", "Meanwhile", "Besides", "Furthermore", "Again", "Nor",
    "Neither", "Whence", "Since", "Because", "Unless", "If", "When", "While",
    "This", "That", "These", "Those", "The", "We", "He", "She", "It", "They",
    "God", "Moses", "Aaron", "Christ", "Our", "His", "Her", "Their",
    "First", "Secondly", "Lastly", "Finally", "In", "On", "At", "By", "With",
    "Let", "So", "True", "What", "Where", "Who", "How", "As", "And", "A",
  ].join("|");
  const SPLIT = new RegExp(`(?<=\\.\\s{0,2})\\s+(?=(?:${OPENER})\\b)`, "g");

  return html.replace(/<p([^>]*)>([\s\S]*?)<\/p>/gi, (match, attrs, inner) => {
    const textLen = inner.replace(/<[^>]+>/g, "").length;
    if (textLen < 350) return match;

    const parts = inner.split(SPLIT).filter(Boolean);
    if (parts.length <= 1) return match;

    const groups: string[] = [];
    for (let i = 0; i < parts.length; i += 2) {
      const chunk = parts.slice(i, i + 2).join(" ").trim();
      if (chunk) groups.push(chunk);
    }

    return groups.map((g) => `<p${attrs}>${g}</p>`).join("");
  });
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Converts raw commentary content into transformed HTML, then ALWAYS runs
// DOMPurify.sanitize as the final step to prevent post-sanitization regex mXSS.
function prepareContent(raw: string): string {
  const isHtmlContent = /<[a-z][\s\S]*>/i.test(raw);

  let html: string;
  if (isHtmlContent) {
    html = DOMPurify.sanitize(raw, PURIFY_CONFIG);
  } else {
    const chunks = raw.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
    html = (chunks.length > 1 ? chunks : [raw.trim()])
      .map((c) => `<p>${escapeHtml(c)}</p>`)
      .join("");
  }

  return DOMPurify.sanitize(transformCommentaryHtml(html), PURIFY_CONFIG);
}

// Detects consecutive <p> blocks that look like list items and wraps them in <ol>/<ul>
function detectLists(html: string): string {
  html = html.replace(/<p([^>]*)>([\s\S]*?)<\/p>/gi, (_m: string, attrs: string, inner: string) => {
    if (!/\b1\.\s+[A-Z]/.test(inner)) return _m;

    const splitNums = [...inner.matchAll(/(?<![.\d])\b(\d+)\.\s+(?=[A-Z])/g)].map((m) => parseInt(m[1]));
    if (splitNums.length < 2) return _m;
    if (splitNums[0] !== 1 || !splitNums.every((n, i) => i === 0 || n === splitNums[i - 1] + 1)) return _m;

    const parts = inner.split(/(?<![.\d])\b\d+\.\s+(?=[A-Z])/);
    if (parts.length < 3) return _m;

    const prefix = parts[0].trim();
    const rawItems = parts.slice(1);
    if (rawItems.length < 2) return _m;

    const cleanedItems: string[] = [];
    let remainder = "";

    rawItems.forEach((item: string, i: number) => {
      const trimmed = item.trim();
      const end = trimmed.match(/^([\s\S]*?(?:;|[.!?](?=\s+[A-Z]|\s*$)))(?:\s|$)/);
      if (end) {
        cleanedItems.push(end[1].trim());
        if (i === rawItems.length - 1) remainder = trimmed.slice(end[0].length).trim();
      } else {
        cleanedItems.push(trimmed);
      }
    });

    if (cleanedItems.length < 2) return _m;
    const norm = (t: string) => t.replace(/\s+/g, " ").trim();
    const rows = cleanedItems.map((t: string, i: number) =>
      `<div style="display:flex;gap:10px;margin-bottom:4px"><span style="min-width:20px;font-weight:500;flex-shrink:0">${i + 1}.</span><span>${norm(t)}</span></div>`,
    ).join("");
    const list = `<div style="margin:8px 0 12px 0">${rows}</div>`;
    let result = prefix ? `<p${attrs}>${norm(prefix)}</p>${list}` : list;
    if (remainder) result += `<p${attrs}>${norm(remainder)}</p>`;
    return result;
  });

  html = html.replace(
    /(<p[^>]*>\s*(?:\(\d+\)|\d+[).])\s+(?:[^<]{1,300})<\/p>\s*){2,}/g,
    (match) => {
      const nums = [...match.matchAll(/<p[^>]*>\s*(?:\((\d+)\)|(\d+)[).])/g)]
        .map((m) => parseInt(m[1] ?? m[2]));
      if (nums[0] !== 1 || !nums.every((n, i) => i === 0 || n === nums[i - 1] + 1)) return match;
      const items = [...match.matchAll(/<p[^>]*>\s*(?:\(\d+\)|\d+[).])\s+([\s\S]*?)<\/p>/g)];
      if (items.length < 2) return match;
      const rows = items.map((m, i) =>
        `<div style="display:flex;gap:10px;margin-bottom:4px"><span style="min-width:20px;font-weight:500;flex-shrink:0">${i + 1}.</span><span>${m[1].replace(/\s+/g, " ").trim()}</span></div>`,
      ).join("");
      return `<div style="margin:8px 0 12px 0">${rows}</div>`;
    },
  );

  html = html.replace(
    /(<p[^>]*>\s*[–—•*]\s+(?:[^<]{1,300})<\/p>\s*){2,}/g,
    (match) => {
      const items = [...match.matchAll(/<p[^>]*>\s*[–—•*]\s+([\s\S]*?)<\/p>/g)];
      if (items.length < 2) return match;
      return `<ul>${items.map((m) => `<li>${m[1].trim()}</li>`).join("")}</ul>`;
    },
  );

  return html;
}

function isLikelyLatin(text: string): boolean {
  const clean = text.replace(/<[^>]+>/g, " ").trim().toLowerCase();
  if (clean.length < 10) return false;

  const first = clean.split(/\s/)[0].replace(/\W/g, "");
  if (/^(but|and|the|a|we|he|she|it|they|for|now|this|that|if|when|since|however|therefore|moreover|hence|thus|although|yet|so|not|nor|our|his|her|their|its|with|by|from|to|at|on|of|is|are|was|were|been|has|have|had|do|does|did|there|here|then|than|also|only|even|still)$/.test(first)) return false;

  const latinExclusive = (clean.match(/\b\w+que\b|\b\w+(tur|ntur|amus|imus|atis|itis|untur|antur|abat|ebant|erat|erant|erit|erint|isse|andi|endi|ando|endo|unto|esto|etur|itur)\b/g) || []).length;
  const englishExclusive = (clean.match(/\b\w+(ing|tion|ness|ment|ful|less|able|ible|ward|ship|hood)\b/g) || []).length;

  if (englishExclusive > 0) return false;
  return latinExclusive >= 1;
}

function classifyParagraphs(html: string): string {
  const LATIN_STYLE = `font-family:Georgia,'Times New Roman',serif;font-style:italic;color:var(--color-text-primary);`;

  html = html.replace(
    /[“”"]([^“”"]{15,600})[“”"](?:\s*[-\u2013\u2014]\s*([^<\n]{3,80}))?/g,
    (_m: string, quoted: string, citation: string) => {
      const text = quoted.replace(/<[^>]+>/g, " ");
      if (!isLikelyLatin(text)) return _m;
      const cite = citation
        ? ` <span style="font-size:0.85em;opacity:0.7">— ${citation}</span>`
        : "";
      return `<span style="${LATIN_STYLE}display:block;margin:6px 0">${quoted}${cite}</span>`;
    },
  );

  html = html.replace(/<p([^>]*)>([\s\S]*?)<\/p>/gi, (_m, attrs, inner) => {
    const lines = inner.split(/\n/);
    if (lines.length > 1) {
      const processed = lines.map((line: string) => {
        const text = line.replace(/<[^>]+>/g, "").trim();
        if (text.length < 10) return line;
        return isLikelyLatin(text)
          ? `<span style="${LATIN_STYLE}display:block">${line}</span>`
          : line;
      });
      return `<p${attrs}>${processed.join("\n")}</p>`;
    }
    const text = inner.replace(/<[^>]+>/g, "");
    if (isLikelyLatin(text)) return `<p${attrs} style="${LATIN_STYLE}">${inner}</p>`;
    return `<p${attrs}>${inner}</p>`;
  });

  html = html.replace(
    /<p([^>]*)>\s*<sup[^>]*>\[(\d+)\]<\/sup>([\s\S]*?)<\/p>/gi,
    (_m, attrs, num, rest) =>
      `<p${attrs} class="c-footnote"><sup style="font-size:0.75em;color:var(--color-text-brand);font-weight:600">[${num}]</sup>${rest}</p>`,
  );

  html = html.replace(
    /\(Note:\s*([\s\S]*?)\)/g,
    '<span class="c-note">Note: $1</span>',
  );

  return html;
}

function transformCommentaryHtml(html: string): string {
  html = splitLongParagraphs(html);
  html = detectLists(html);

  html = html.replace(
    /(<p[^>]*>)\s*(Verses?\s+\d+(?:[–\-–]\d+)?(?:\s*\([^<)]+\))?)\s*(<\/p>)/gi,
    '<p style="font-size:1.1em;font-weight:600;margin-top:1.5em;color:var(--color-text-primary)">$2</p>',
  );

  html = html.replace(/<p([^>]*)>\s*([^<]{5,120})\s*<\/p>/gi, (match, attrs, text) => {
    const t = text.trim();
    const words = t.split(/\s+/);
    const capsWords = words.filter((w: string) => /^[A-Z][A-Z0-9,.'()-]*$/.test(w) && w.length > 1);
    if (capsWords.length >= 2 && capsWords.length / words.length >= 0.65) {
      return `<p${attrs} style="font-size:1em;font-weight:700;letter-spacing:0.04em;margin-top:1.5em;color:var(--color-text-primary)">${t}</p>`;
    }
    return match;
  });

  html = html.replace(
    /(<p[^>]*>)\s*(Next:\s+[^<]{1,120})\s*(<\/p>)/gi,
    '<p style="font-size:0.875em;color:var(--color-text-muted);font-style:italic;margin-top:0.25em">$2</p>',
  );

  html = html.replace(
    /\[(\d+)\]/g,
    '<sup style="font-size:0.7em;color:var(--color-text-brand);font-weight:600;cursor:default">[$1]</sup>',
  );

  html = classifyParagraphs(html);

  html = html.replace(
    /([֐-׿יִ-ﭏ]+)(\s+([a-z][a-zà-ÿ'-]{1,30}))?/g,
    function (_m: string, script: string, _ws: string, translit: string) {
      const s = '<span style="font-family:Georgia,serif;font-style:italic;color:var(--color-text-primary);direction:rtl;unicode-bidi:isolate">' + script + "</span>";
      return translit ? s + ' <span style="font-family:Georgia,serif;font-style:italic;color:var(--color-text-muted);font-size:0.9em">' + translit + "</span>" : s;
    },
  );

  html = html.replace(
    /([Ͱ-Ͽἀ-῿]+)(\s+([a-z][a-zà-ÿ'-]{1,30}))?/g,
    function (_m: string, script: string, _ws: string, translit: string) {
      const s = '<span style="font-family:Georgia,serif;font-style:italic;color:var(--color-text-primary)">' + script + "</span>";
      return translit ? s + ' <span style="font-family:Georgia,serif;font-style:italic;color:var(--color-text-muted);font-size:0.9em">' + translit + "</span>" : s;
    },
  );

  html = html.replace(
    /\b((?:\d+\s+)?[A-Z][a-z]{1,12}\.?\s+\d{1,3}:\d{1,3}(?:\s*[-–]\s*\d{1,3})?)\b/g,
    (match) => `<span class="verse-ref" data-ref="${match.replace(/"/g, "&quot;")}">${match}</span>`,
  );

  // Distinguish quoted verse text from commentary when it appears with a reference
  html = html.replace(/<p([^>]*)>([\s\S]*?)<\/p>/gi, (match, attrs: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, "");
    const quote = /[“"]([^“”"]{15,1000})[”"]/.exec(text);
    const reference = inner.match(/<span\b(?=[^>]*class=["'][^"']*\bverse-ref\b[^"']*["'])[^>]*>([\s\S]*?)<\/span>/i);
    if (!quote || !reference) {
      return match;
    }

    const surroundingText = `${text.slice(0, quote.index)} ${text.slice(quote.index + quote[0].length)}`
      .replace(reference[1].replace(/<[^>]+>/g, ""), "")
      .replace(/[\s,.;:()[\]–—-]/g, "");
    if (surroundingText) return match;

    const classAttr = attrs.match(/\sclass=(["'])(.*?)\1/i);
    const updatedAttrs = classAttr
      ? attrs.replace(classAttr[0], ` class="${classAttr[2]} c-verse-quote"`)
      : `${attrs} class="c-verse-quote"`;
    return `<p${updatedAttrs}>${inner}</p>`;
  });

  return html;
}

// ── Bounded, translation-keyed verse reference hover cache ────────────────────

const _verseRefCache = new LRUCache<string, string | null>(300);

async function lookupVerseRef(refText: string): Promise<string | null> {
  const { books, activeTranslation } = useBibleStore.getState();
  if (!activeTranslation) return null;

  const cacheKey = `${activeTranslation.id}:${refText}`;
  if (_verseRefCache.has(cacheKey)) return _verseRefCache.get(cacheKey) ?? null;

  const m = refText.match(/^((?:\d+\s+)?[A-Z][a-z.]+)\s+(\d+):(\d+)/);
  if (!m) {
    _verseRefCache.set(cacheKey, null);
    return null;
  }

  const [, bookPart, chStr, vStr] = m;
  const chNum = parseInt(chStr);
  const vNum = parseInt(vStr);
  const query = bookPart.replace(/\./g, "").trim().toLowerCase();

  const book = books.find(
    (b) =>
      b.name.toLowerCase().startsWith(query) ||
      (b.abbreviation ?? "").toLowerCase() === query,
  );
  if (!book) {
    _verseRefCache.set(cacheKey, null);
    return null;
  }

  try {
    const chapters = await fetchChapters(book.id);
    const ch = chapters.find((c) => c.number === chNum);
    if (!ch) {
      _verseRefCache.set(cacheKey, null);
      return null;
    }
    const verses = await fetchVerses(ch.id, activeTranslation.id);
    const v = verses.find((vv) => vv.number === vNum);
    const result = v?.text ?? null;
    _verseRefCache.set(cacheKey, result);
    return result;
  } catch {
    // Do NOT cache transient network failures so hovering again can retry
    return null;
  }
}

// ── Verse reference popover ───────────────────────────────────────────────────

function VerseRefPopover({
  refText, text, loading, top, left,
}: {
  refText: string; text: string | null; loading: boolean;
  top: number; left: number;
}) {
  return createPortal(
    <div
      data-verse-popover="true"
      className="fixed z-2000 bg-surface-0 border border-border-gray-1 element-box-shadow rounded-xl p-4 w-80 max-w-[90vw]"
      style={{ top, left, transform: "translate(-50%, calc(-100% - 8px))" }}
    >
      <p className="text-xs font-semibold text-text-brand mb-2">{refText}</p>
      {loading ? (
        <p className="text-xs text-text-muted">Loading…</p>
      ) : text ? (
        <p className="text-sm text-text-primary leading-relaxed">{text}</p>
      ) : (
        <p className="text-xs text-text-muted">Verse not found</p>
      )}
    </div>,
    document.body,
  );
}

// ── Tab config ────────────────────────────────────────────────────────────────

const TABS: { value: ResourceTab; label: string }[] = [
  { value: "commentary",  label: "Commentary" },
  { value: "concordance", label: "Cross-refs" },
  { value: "compare",     label: "Compare"    },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function stripSuffix(name: string): string {
  return name.replace(/\s+commentary$/i, "").trim();
}

function deriveAbbr(name: string): string {
  const words = name.split(/\s+/).filter((w) => w.length > 2);
  if (!words.length) return name.slice(0, 3).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join("").toUpperCase();
}

// ── Resource selector dropdown ────────────────────────────────────────────────

function ResourceSelectorMenu({
  items,
  selectedId,
  onSelect,
  onClose,
  pos,
}: {
  items: Resource[];
  selectedId?: number | null;
  onSelect: (id: number) => void;
  onClose: () => void;
  pos: { top: number; right: number };
}) {
  const localResourceIds = useResourcesStore((s) => s.localResourceIds);
  const downloadResource = useResourcesStore((s) => s.downloadResource);
  const removeResource = useResourcesStore((s) => s.removeResource);

  return createPortal(
    <>
      <div className="fixed inset-0 z-1000" onClick={onClose} />
      <motion.div
        className="fixed z-1001 flex flex-col gap-1 p-1 bg-surface-1 border border-border-gray-1 element-box-shadow rounded-xl w-80 max-h-80 overflow-y-auto scrollbar-none"
        initial={{ opacity: 0, scale: 0.96, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.1, ease: [0.16, 1, 0.3, 1] } }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        style={{ top: pos.top, right: pos.right }}
      >
        {items.map((r) => (
          <ResourceCard
            key={r.id}
            abbr={deriveAbbr(r.name)}
            title={stripSuffix(r.name)}
            subtitle={r.license ?? undefined}
            isSelected={r.id === selectedId}
            isLocal={localResourceIds.includes(r.id)}
            onSelect={() => { onSelect(r.id); onClose(); }}
            onDownload={() => downloadResource(r.id)}
            onRemove={() => removeResource(r.id)}
          />
        ))}
      </motion.div>
    </>,
    document.body,
  );
}

// ── Commentary content ────────────────────────────────────────────────────────

function CommentaryContent({ hasCommentaryResources }: { hasCommentaryResources: boolean }) {
  const commentaryEntries   = useResourcesStore((s) => s.commentaryEntries);
  const activeChapterId     = useResourcesStore((s) => s.activeChapterId);
  const isLoadingCommentary = useResourcesStore((s) => s.isLoadingCommentary);
  const activeCommentaryId  = useResourcesStore((s) => s.activeCommentaryId);
  const commentaries        = useResourcesStore((s) => s.commentaries);
  const resources           = useResourcesStore((s) => s.resources);
  const setVerseRanges      = useResourcesStore((s) => s.setActiveCommentaryVerseRanges);

  const contentWrapRef      = useRef<HTMLDivElement>(null);
  const entryRefs           = useRef<Map<number, HTMLElement>>(new Map());
  const closeTimerRef       = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userScrolledRef     = useRef(false);
  const resettingScrollRef  = useRef(false);

  // Memoize expensive DOMPurify + regex HTML transformations & word counts per chapter
  const preparedEntries = useMemo(
    () =>
      commentaryEntries.map((entry) => ({
        entry,
        verseLabel:
          entry.from_verse != null
            ? entry.to_verse != null && entry.to_verse !== entry.from_verse
              ? `Verses ${entry.from_verse}–${entry.to_verse}`
              : `Verse ${entry.from_verse}`
            : null,
        html: prepareContent(entry.content),
      })),
    [commentaryEntries],
  );

  const readTimeMinutes = useMemo(() => {
    const totalWords = commentaryEntries.reduce((acc, e) => {
      const text = e.content.replace(/<[^>]+>/g, " ");
      return acc + text.trim().split(/\s+/).filter(Boolean).length;
    }, 0);
    return Math.max(1, Math.ceil(totalWords / 200));
  }, [commentaryEntries]);

  // Reset commentary scroll position when switching to a new chapter's commentary
  const entriesChapterId = commentaryEntries[0]?.chapter_id ?? null;
  useEffect(() => {
    const scrollRoot = contentWrapRef.current?.parentElement ?? null;
    userScrolledRef.current = false;
    if (!scrollRoot) return;
    resettingScrollRef.current = true;
    scrollRoot.scrollTop = 0;
    const rafId = requestAnimationFrame(() => {
      resettingScrollRef.current = false;
    });
    return () => {
      cancelAnimationFrame(rafId);
      resettingScrollRef.current = false;
    };
  }, [entriesChapterId, activeCommentaryId]);

  // Track the single primary commentary entry crossing the reading focal line on scroll.
  // On initial chapter load, highlights the first entry without hijacking Reader scroll;
  // on user scroll, immediately syncs the Reader whenever the active entry changes.
  const activeVerseRanges = useResourcesStore((s) => s.activeCommentaryVerseRanges);
  const lastSyncedRangeKeyRef = useRef<string>("");

  useEffect(() => {
    if (!commentaryEntries.length) return;

    const chapterIdForEntries = commentaryEntries[0]?.chapter_id ?? null;
    // Ignore stale entries from the previous chapter while the newly selected chapter is loading
    if (chapterIdForEntries == null || (activeChapterId != null && chapterIdForEntries !== activeChapterId)) {
      return;
    }

    const scrollRoot = contentWrapRef.current?.parentElement ?? null;
    lastSyncedRangeKeyRef.current = "";

    const findFocalRange = (): { from: number; to: number } | null => {
      const rootBounds = scrollRoot?.getBoundingClientRect();
      const viewportTop = scrollRoot && rootBounds
        ? rootBounds.top + scrollRoot.clientTop
        : 0;
      const viewportHeight = scrollRoot ? scrollRoot.clientHeight : window.innerHeight;
      const focalY = viewportTop + Math.min(110, viewportHeight * 0.22);

      let chosen: { from: number; to: number } | null = null;
      let fallback: { from: number; to: number } | null = null;
      let bestAboveDist = Infinity;

      entryRefs.current.forEach((el, idx) => {
        const entry = commentaryEntries[idx];
        if (!entry || entry.from_verse == null) return;
        const range = { from: entry.from_verse, to: entry.to_verse ?? entry.from_verse };
        if (!fallback) fallback = range;

        const rect = el.getBoundingClientRect();
        // Prefer the section currently spanning the focal reading line
        if (rect.top <= focalY && rect.bottom > focalY) {
          chosen = range;
          return;
        }
        // Otherwise track the closest section whose top is at or just below the focal line
        const dist = Math.abs(rect.top - focalY);
        if (!chosen && rect.bottom > viewportTop && dist < bestAboveDist) {
          bestAboveDist = dist;
          fallback = range;
        }
      });

      return chosen ?? fallback;
    };

    const syncRange = (trigger: "init" | "scroll") => {
      const range = findFocalRange();
      const key = range ? `${range.from}:${range.to}` : "";
      if (trigger === "scroll" && key === lastSyncedRangeKeyRef.current) return;
      lastSyncedRangeKeyRef.current = key;
      setVerseRanges(range ? [range] : [], chapterIdForEntries, trigger);
    };

    // Initial highlight for the newly loaded chapter (does NOT scroll Reader)
    const initRaf = requestAnimationFrame(() => syncRange("init"));

    const markUserInteraction = () => {
      if (!resettingScrollRef.current) {
        userScrolledRef.current = true;
      }
    };

    let scrollRaf = 0;
    const onScroll = () => {
      if (resettingScrollRef.current) return;
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        if (resettingScrollRef.current) return;
        syncRange(userScrolledRef.current ? "scroll" : "init");
      });
    };

    scrollRoot?.addEventListener("wheel", markUserInteraction, { passive: true });
    scrollRoot?.addEventListener("touchstart", markUserInteraction, { passive: true });
    scrollRoot?.addEventListener("pointerdown", markUserInteraction, { passive: true });
    scrollRoot?.addEventListener("keydown", markUserInteraction, { passive: true });
    scrollRoot?.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(initRaf);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      scrollRoot?.removeEventListener("wheel", markUserInteraction);
      scrollRoot?.removeEventListener("touchstart", markUserInteraction);
      scrollRoot?.removeEventListener("pointerdown", markUserInteraction);
      scrollRoot?.removeEventListener("keydown", markUserInteraction);
      scrollRoot?.removeEventListener("scroll", onScroll);
      setVerseRanges([], null, "init");
    };
  }, [commentaryEntries, activeChapterId, setVerseRanges]);

  function handleVersePillClick(fromVerse: number, toVerse: number | null, chapterId: number | null) {
    const resolvedChapterId = chapterId ?? activeChapterId;
    if (resolvedChapterId == null) return;
    const range = { from: fromVerse, to: toVerse ?? fromVerse };
    lastSyncedRangeKeyRef.current = `${range.from}:${range.to}`;
    setVerseRanges([range], resolvedChapterId, "click");
  }

  const [popover, setPopover] = useState<{
    refText: string; text: string | null; loading: boolean; top: number; left: number;
  } | null>(null);

  // Open popover on hover over a verse-ref
  useEffect(() => {
    const el = contentWrapRef.current;
    if (!el) return;
    async function onOver(e: MouseEvent) {
      const target = (e.target as HTMLElement).closest(".verse-ref");
      if (!target) return;
      const ref = target.getAttribute("data-ref") ?? "";
      const rect = target.getBoundingClientRect();
      setPopover({ refText: ref, text: null, loading: true, top: rect.top, left: rect.left + rect.width / 2 });
      const text = await lookupVerseRef(ref);
      setPopover((p) => (p?.refText === ref ? { ...p, text, loading: false } : p));
    }
    el.addEventListener("mouseover", onOver);
    return () => el.removeEventListener("mouseover", onOver);
  }, []);

  // Close on pointer leaving both the verse-ref and the popover card, and on click/Escape outside
  useEffect(() => {
    if (!popover) return;

    function scheduleClose() {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => setPopover(null), 200);
    }
    function cancelClose() {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    }

    function onPointerMove(e: PointerEvent) {
      const t = e.target as HTMLElement;
      if (t.closest(".verse-ref") || t.closest("[data-verse-popover]")) {
        cancelClose();
      } else {
        scheduleClose();
      }
    }

    function onMouseDown(e: MouseEvent) {
      const t = e.target as HTMLElement;
      if (!t.closest(".verse-ref") && !t.closest("[data-verse-popover]")) {
        setPopover(null);
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setPopover(null);
    }

    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [popover]);

  const activeCommentary = commentaries.find((c) => c.id === activeCommentaryId);
  const activeResource   = resources.find((r) => r.id === activeCommentary?.resource_id);

  if (!hasCommentaryResources && isLoadingCommentary) {
    return <Loading />;
  }

  if (!hasCommentaryResources) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <EmptyState
          icon={Commentary}
          title="No commentary installed"
          description="Download a commentary from the All tab to read alongside scripture"
          action={{ label: "Browse", onClick: () => {} }}
        />
      </div>
    );
  }

  if (!commentaryEntries.length && isLoadingCommentary) {
    return <Loading />;
  }

  if (!commentaryEntries.length) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <EmptyState
          icon={Commentary}
          title="No commentary for this chapter"
          description="Commentary data is not available for this chapter yet"
        />
      </div>
    );
  }

  return (
    <div ref={contentWrapRef} className="flex flex-col gap-8" style={{ opacity: isLoadingCommentary ? 0.6 : 1, transition: "opacity 0.3s ease" }}>
      {popover && <VerseRefPopover {...popover} />}
      {activeResource && (
        <div className="flex flex-col pb-8 border-b-2 border-dashed border-border-gray-1">
          <p className="text-2xl py-4 mb-8 border-b border-border-gray-1 uppercase font-semibold text-text-primary leading-tight">{stripSuffix(activeResource.name)}</p>
          <div className="flex items-start divide-x divide-border-gray-1">
            {activeCommentary?.author && (
              <div className="flex flex-col gap-1 pr-4">
                <span className="text-xs font-medium text-text-muted">Author</span>
                <span className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
                  <Icon icon={Account} size={18} color="muted" />
                  {activeCommentary.author}
                </span>
              </div>
            )}
            <div className="flex flex-col gap-1 px-4">
              <span className="text-xs font-medium text-text-muted">Read time</span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
                <Icon icon={Clock} size={18} color="muted" />
                {readTimeMinutes} min
              </span>
            </div>
            {activeResource.license && (
              <div className="flex flex-col gap-1 pl-4">
                <span className="text-xs font-medium text-text-muted">License</span>
                <span className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
                  <Icon icon={Info} size={18} color="muted" />
                  {activeResource.license}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {preparedEntries.map(({ entry, verseLabel, html }, idx) => {
        const entryFrom = entry.from_verse;
        const entryTo = entry.to_verse ?? entry.from_verse;
        const isSynced =
          entryFrom != null &&
          activeVerseRanges.some((r) => r.from === entryFrom && r.to === entryTo);

        return (
          <section
            key={entry.id}
            ref={(el) => {
              if (el) entryRefs.current.set(idx, el);
              else entryRefs.current.delete(idx);
            }}
          >
            {verseLabel && entryFrom != null && (
              <button
                type="button"
                title={`Scroll Reader to ${verseLabel}`}
                onClick={() => handleVersePillClick(entryFrom, entry.to_verse, entry.chapter_id)}
                className={[
                  "inline-flex items-center gap-1.5 text-sm w-fit px-3 py-1 rounded-full font-medium mb-3 border transition-colors cursor-pointer",
                  isSynced
                    ? "bg-brand/10 text-text-brand border-brand/25 hover:bg-brand/15"
                    : "bg-surface-2 text-text-muted border-transparent hover:bg-surface-3 hover:text-text-primary",
                ].join(" ")}
              >
                {verseLabel}
              </button>
            )}
            <div
              className="commentary-content text-base font-medium text-text-primary leading-8
                [&_p]:mb-5 [&_p:last-child]:mb-0
                [&_h1]:text-lg [&_h1]:font-semibold [&_h1]:mb-3
                [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mb-2
                [&_h3]:text-base [&_h3]:font-medium [&_h3]:mb-1
                [&_strong]:font-semibold [&_b]:font-semibold
                [&_em]:italic [&_i]:italic
                [&_blockquote]:border-l-2 [&_blockquote]:border-border-gray-1 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-text-muted [&_blockquote]:my-2
                [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_ol]:space-y-2
                [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ul]:space-y-2
                [&_li]:leading-7"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </section>
        );
      })}
    </div>
  );
}

// ── Translation selector dropdown ─────────────────────────────────────────────

function TranslationSelectorMenu({
  translations,
  selectedId,
  onSelect,
  onClose,
  pos,
}: {
  translations: Translation[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onClose: () => void;
  pos: { top: number; right: number };
}) {
  const localTranslationIds = useResourcesStore((s) => s.localTranslationIds);
  const downloadTranslation = useResourcesStore((s) => s.downloadTranslation);
  const removeTranslation = useResourcesStore((s) => s.removeTranslation);

  return createPortal(
    <>
      <div className="fixed inset-0 z-1000" onClick={onClose} />
      <motion.div
        className="fixed z-1001 flex flex-col gap-1 p-1 bg-surface-1 border border-border-gray-1 element-box-shadow rounded-xl w-80 max-h-80 overflow-y-auto scrollbar-none"
        initial={{ opacity: 0, scale: 0.96, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.1, ease: [0.16, 1, 0.3, 1] } }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        style={{ top: pos.top, right: pos.right }}
      >
        {translations.map((t) => (
          <ResourceCard
            key={t.id}
            abbr={t.abbreviation}
            title={t.title}
            subtitle={t.license ?? undefined}
            isSelected={t.id === selectedId}
            isLocal={localTranslationIds.includes(t.id)}
            onSelect={() => { onSelect(t.id); onClose(); }}
            onDownload={() => downloadTranslation(t.id)}
            onRemove={() => removeTranslation(t.id)}
          />
        ))}
      </motion.div>
    </>,
    document.body,
  );
}

// ── Compare content ───────────────────────────────────────────────────────────

function CompareContent() {
  const currentBook             = useBibleStore((s) => s.currentBook);
  const chapters                = useBibleStore((s) => s.chapters);
  const translations            = useBibleStore((s) => s.translations);
  const activeTranslation       = useBibleStore((s) => s.activeTranslation);
  const compareTranslationId    = useResourcesStore((s) => s.compareTranslationId);
  const setCompareTranslationId = useResourcesStore((s) => s.setCompareTranslationId);

  const expectedKey =
    currentBook && compareTranslationId && chapters.length > 0 && chapters[0]?.book_id === currentBook.id
      ? `${currentBook.id}:${compareTranslationId}:${chapters.length}`
      : null;

  const [compareState, setCompareState] = useState<{
    key: string | null;
    data: { chapter: Chapter; verses: Verse[] }[];
  }>({ key: null, data: [] });

  const allChapterVerses = useMemo(
    () => (compareState.key === expectedKey ? compareState.data : []),
    [compareState, expectedKey],
  );
  const isLoading = Boolean(expectedKey && compareState.key !== expectedKey);

  // Auto-pick the translation immediately after the active one on first open
  useEffect(() => {
    if (compareTranslationId || !activeTranslation || !translations.length) return;
    const idx = translations.findIndex((t) => t.id === activeTranslation.id);
    const next = translations[idx + 1] ?? translations[idx - 1];
    if (next) setCompareTranslationId(next.id);
  }, [compareTranslationId, activeTranslation, translations, setCompareTranslationId]);

  // Load all chapters in the compare translation via batched queries (not 150 N+1 requests)
  useEffect(() => {
    if (!expectedKey || !compareTranslationId) return;

    const controller = new AbortController();
    let cancelled = false;

    fetchBookVerses(chapters, compareTranslationId, controller.signal)
      .then((results) => {
        if (cancelled) return;
        setCompareState({ key: expectedKey, data: results });
      })
      .catch((err) => {
        if (!cancelled && !controller.signal.aborted) {
          console.error("[compare] failed to load verses:", err);
          setCompareState({ key: expectedKey, data: [] });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [expectedKey, compareTranslationId, chapters]);

  const versesByChapterId = useMemo(() => {
    const map = new Map<number, Verse[]>();
    for (const item of allChapterVerses) map.set(item.chapter.id, item.verses);
    return map;
  }, [allChapterVerses]);

  if (!currentBook) return null;

  return (
    <div className="flex flex-col gap-8 pb-16 w-full">
      {chapters.map((chapter) => {
        const verses = versesByChapterId.get(chapter.id);
        return (
          <div key={chapter.id}>
            <ChapterBlock
              bookId={currentBook.id}
              chapterNumber={chapter.number}
              verses={verses ?? []}
              isLoading={isLoading && verses === undefined}
              isEmpty={!isLoading && verses !== undefined && verses.length === 0}
            />
          </div>
        );
      })}
    </div>
  );
}

// ── Concordance (cross-references) content ───────────────────────────────────

function ConcordanceContent() {
  const currentBook = useBibleStore((s) => s.currentBook);
  const books       = useBibleStore((s) => s.books);
  const chapterNum  = useReaderUIStore((s) => s.activeChapter);
  const openTab     = useTabsStore((s) => s.openTab);

  const refs       = useResourcesStore((s) => s.crossRefs);
  const verseTexts = useResourcesStore((s) => s.crossRefVerseTexts);
  const isLoading  = useResourcesStore((s) => s.isLoadingCrossRefs);

  const booksById = useMemo(() => {
    const map = new Map(books.map((b) => [b.id, b]));
    return map;
  }, [books]);

  const groupedEntries = useMemo(() => {
    const byVerse: Record<number, CrossReference[]> = {};
    for (const r of refs) {
      (byVerse[r.from_verse] ??= []).push(r);
    }
    return Object.entries(byVerse).sort(([a], [b]) => Number(a) - Number(b));
  }, [refs]);

  if (!currentBook) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <EmptyState icon={CrossRef} title="No book open" description="Open a book in the reader to see cross-references" />
      </div>
    );
  }

  if (isLoading) return <Loading />;

  if (!refs.length) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <EmptyState
          icon={CrossRef}
          title="No cross-references"
          description={`No cross-references found for ${currentBook.name} chapter ${chapterNum}`}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {groupedEntries.map(([verseNum, verseRefs]) => (
        <div key={verseNum}>
          <p className="text-base font-semibold text-text-primary mb-2">
            Verse {verseNum}
          </p>
          <div className="flex flex-col gap-3">
            {verseRefs.map((ref) => {
              const targetBook = booksById.get(ref.to_book_id);
              const range =
                ref.to_verse_end !== ref.to_verse_start
                  ? `${ref.to_verse_start}–${ref.to_verse_end}`
                  : `${ref.to_verse_start}`;
              const label = targetBook
                ? `${targetBook.abbreviation} ${ref.to_chapter}:${range}`
                : `${ref.to_chapter}:${range}`;
              const verseText = verseTexts[`${ref.to_book_id}:${ref.to_chapter}:${ref.to_verse_start}`];
              return (
                <button
                  key={ref.id}
                  type="button"
                  className="text-left group cursor-pointer"
                  onClick={() => {
                    localStorage.setItem(`berrie-pos-${ref.to_book_id}`, String(ref.to_chapter));
                    openTab({
                      type: "reader",
                      label: targetBook?.name ?? `Book ${ref.to_book_id}`,
                      params: { bookId: String(ref.to_book_id) },
                    });
                  }}
                >
                  <p className="text-sm font-semibold text-text-brand group-hover:underline mb-0.5">{label}</p>
                  {verseText && (
                    <p className="text-sm text-text-muted leading-relaxed line-clamp-2">{verseText}</p>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── ResourcesPanelContent ──────────────────────────────────────────────────────

export function ResourcesPanelContent({ scrollSync }: { scrollSync?: CompareScrollController }) {
  const resourcesCount = useResourcesStore((s) => s.resources.length);
  const hasCommentaryResources = useResourcesStore((s) => s.commentaries.length > 0);
  const activeTab = useResourcesStore((s) => s.activeTab);
  const loadResources = useResourcesStore((s) => s.loadResources);
  const panelScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resourcesCount === 0) void loadResources();
  }, [resourcesCount, loadResources]);

  // Register compare scroll container + bidirectional sync scoped to this Reader instance
  useEffect(() => {
    if (!scrollSync) return;
    if (activeTab !== "compare") {
      scrollSync.registerCompareScroll(null);
      return;
    }
    const el = panelScrollRef.current;
    if (!el) return;
    scrollSync.registerCompareScroll(el);
    const handler = () => scrollSync.onCompareScroll();
    el.addEventListener("scroll", handler, { passive: true });
    return () => {
      el.removeEventListener("scroll", handler);
      scrollSync.registerCompareScroll(null);
    };
  }, [activeTab, scrollSync]);

  return (
    <div className="flex flex-col px-2 pt-12 items-center overflow-visible w-full h-full">
      <SelectionContainer ref={panelScrollRef} className="flex flex-col flex-1 w-full overflow-y-auto gap-8 scrollbar-none">
        {activeTab === "commentary" && <CommentaryContent hasCommentaryResources={hasCommentaryResources} />}
        {activeTab === "concordance" && <ConcordanceContent />}
        {activeTab === "compare" && <CompareContent />}
      </SelectionContainer>
    </div>
  );
}

// ── ResourcesPanelActions — full-width header row ──────────────────────────────

export function ResourcesPanelActions() {
  const activeTab               = useResourcesStore((s) => s.activeTab);
  const setActiveTab            = useResourcesStore((s) => s.setActiveTab);
  const resources               = useResourcesStore((s) => s.resources);
  const commentaries            = useResourcesStore((s) => s.commentaries);
  const activeCommentaryId      = useResourcesStore((s) => s.activeCommentaryId);
  const setActiveCommentary     = useResourcesStore((s) => s.setActiveCommentary);
  const compareTranslationId    = useResourcesStore((s) => s.compareTranslationId);
  const setCompareTranslationId = useResourcesStore((s) => s.setCompareTranslationId);
  const translations            = useBibleStore((s) => s.translations);
  const activeTranslation       = useBibleStore((s) => s.activeTranslation);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos]   = useState({ top: 0, right: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);

  const commentaryResources = useMemo(
    () => resources.filter((r) => r.type === "commentary"),
    [resources],
  );
  const activeCommentary = commentaries.find((c) => c.id === activeCommentaryId);
  const activeResource   = resources.find((r) => r.id === activeCommentary?.resource_id);
  const activeResourceId = activeCommentary?.resource_id ?? null;
  const compareTranslation = translations.find((t) => t.id === compareTranslationId);
  const compareOptions = useMemo(
    () => translations.filter((t) => t.id !== activeTranslation?.id),
    [translations, activeTranslation?.id],
  );

  function handleTrigger() {
    if (triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setMenuPos({ top: r.bottom + 6, right: window.innerWidth - r.right });
    }
    setMenuOpen((v) => !v);
  }

  function handleSelectCommentary(resourceId: number) {
    const commentary = commentaries.find((c) => c.resource_id === resourceId);
    if (commentary) setActiveCommentary(commentary.id);
  }

  return (
    <div className="flex items-center justify-between w-full gap-2">
      <ToggleGroup
        variant="toggle"
        value={activeTab ?? "commentary"}
        onChange={(v) => { setActiveTab(v as ResourceTab); setMenuOpen(false); }}
        options={TABS.map((t) => ({ label: t.label, value: t.value }))}
      />
      {activeTab === "commentary" && commentaryResources.length > 0 && (
        <div ref={triggerRef}>
          <ButtonTrigger variant="primary" open={menuOpen} onClick={handleTrigger}>
            {activeResource ? stripSuffix(activeResource.name).slice(0, 14) : "Select"}
          </ButtonTrigger>
          <AnimatePresence>
            {menuOpen && (
              <ResourceSelectorMenu
                items={commentaryResources}
                selectedId={activeResourceId}
                onSelect={handleSelectCommentary}
                onClose={() => setMenuOpen(false)}
                pos={menuPos}
              />
            )}
          </AnimatePresence>
        </div>
      )}
      {activeTab === "compare" && compareOptions.length > 0 && (
        <div ref={triggerRef}>
          <ButtonTrigger variant="primary" open={menuOpen} onClick={handleTrigger}>
            {compareTranslation ? compareTranslation.abbreviation : "Select"}
          </ButtonTrigger>
          <AnimatePresence>
            {menuOpen && (
              <TranslationSelectorMenu
                translations={compareOptions}
                selectedId={compareTranslationId}
                onSelect={setCompareTranslationId}
                onClose={() => setMenuOpen(false)}
                pos={menuPos}
              />
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
