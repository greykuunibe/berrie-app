import { useEffect, useRef, useState } from "react";
import { registerCompareScroll, onCompareScroll } from "@/lib/compare-scroll-sync";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import DOMPurify from "dompurify";
import { ButtonTrigger, ResourceCard, EmptyState, Loading, ToggleGroup } from "@components/primitives";
import { SelectionContainer } from "./SelectionContainer";
import { ChapterBlock } from "./ChapterBlock";
import { Icon } from "@components/primitives/Icons";
import { Commentary, CrossRef, Account, Info, Clock } from "@Icons";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useResourcesStore } from "@/stores/resources.store";
import { useBibleStore } from "@/stores/bible.store";
import { fetchChapters, fetchVerses } from "@/lib/bible.service";
import type { CrossReference, Translation, Chapter, Verse } from "@/types";
import type { Resource } from "@/types";

// Allowed tags and attributes for commentary HTML
const PURIFY_CONFIG = {
  ALLOWED_TAGS: ["p","br","b","strong","em","i","u","h1","h2","h3","h4","span","sup","div","ul","ol","li","blockquote","a"],
  ALLOWED_ATTR: ["class","style","dir"],
} satisfies Parameters<typeof DOMPurify.sanitize>[1];

// Splits overly long <p> blocks into readable 2-sentence chunks
function splitLongParagraphs(html: string): string {
  const OPENER = [
    "For","But","Now","Hence","Therefore","Moreover","Indeed","Thus",
    "Although","Yet","Meanwhile","Besides","Furthermore","Again","Nor",
    "Neither","Whence","Since","Because","Unless","If","When","While",
    "This","That","These","Those","The","We","He","She","It","They",
    "God","Moses","Aaron","Christ","Our","His","Her","Their",
    "First","Secondly","Lastly","Finally","In","On","At","By","With",
    "Let","So","True","What","Where","Who","How","As","And","A",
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

    return groups.map(g => `<p${attrs}>${g}</p>`).join("");
  });
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Converts raw commentary content (HTML or plain text) into processed HTML ready to render
function prepareContent(raw: string): string {
  const isHtmlContent = /<[a-z][\s\S]*>/i.test(raw);

  let html: string;
  if (isHtmlContent) {
    html = DOMPurify.sanitize(raw, PURIFY_CONFIG);
  } else {
    // Plain text: split on double newlines where they exist, then wrap
    const chunks = raw.split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
    html = (chunks.length > 1 ? chunks : [raw.trim()])
      .map(c => `<p>${escapeHtml(c)}</p>`)
      .join("");
  }

  return transformCommentaryHtml(html);
}

// Detects consecutive <p> blocks that look like list items and wraps them in <ol>/<ul>
function detectLists(html: string): string {
  // Inline sequential lists inside a single <p>: "1. item 2. item 3. item"
  html = html.replace(/<p([^>]*)>([\s\S]*?)<\/p>/gi, (_m: string, attrs: string, inner: string) => {
    // Must start with "1. " followed by an uppercase letter — rules out "ver. 1." etc.
    if (!/\b1\.\s+[A-Z]/.test(inner)) return _m;

    // Extract the actual numbers at each split point and verify STRICT INCREMENT
    // — verse translation pairs repeat numbers (1,1,2,2) and must not be lists
    const splitNums = [...inner.matchAll(/(?<![.\d])\b(\d+)\.\s+(?=[A-Z])/g)].map(m => parseInt(m[1]));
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
      // Terminate at:
      //   • semicolons (always a list-item boundary)
      //   • period / ! / ? only when followed by uppercase or end-of-string
      //     (prevents abbreviations like "viz." or "e.g." from ending items early)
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
      `<div style="display:flex;gap:10px;margin-bottom:4px"><span style="min-width:20px;font-weight:500;flex-shrink:0">${i + 1}.</span><span>${norm(t)}</span></div>`
    ).join("");
    const list = `<div style="margin:8px 0 12px 0">${rows}</div>`;
    let result = prefix ? `<p${attrs}>${norm(prefix)}</p>${list}` : list;
    if (remainder) result += `<p${attrs}>${norm(remainder)}</p>`;
    return result;
  });

  // Ordered: separate <p> blocks starting with (1), 1), or 1. (≤ 300 chars each)
  html = html.replace(
    /(<p[^>]*>\s*(?:\(\d+\)|\d+[\).])\s+(?:[^<]{1,300})<\/p>\s*){2,}/g,
    match => {
      const nums = [...match.matchAll(/<p[^>]*>\s*(?:\((\d+)\)|(\d+)[\).])/g)]
        .map(m => parseInt(m[1] ?? m[2]));
      // Reject repeated numbers — those are verse+translation pairs, not lists
      if (nums[0] !== 1 || !nums.every((n, i) => i === 0 || n === nums[i - 1] + 1)) return match;
      const items = [...match.matchAll(/<p[^>]*>\s*(?:\(\d+\)|\d+[\).])\s+([\s\S]*?)<\/p>/g)];
      if (items.length < 2) return match;
      const rows = items.map((m, i) =>
        `<div style="display:flex;gap:10px;margin-bottom:4px"><span style="min-width:20px;font-weight:500;flex-shrink:0">${i + 1}.</span><span>${m[1].replace(/\s+/g, " ").trim()}</span></div>`
      ).join("");
      return `<div style="margin:8px 0 12px 0">${rows}</div>`;
    }
  );

  // Unordered: paragraphs starting with –, —, •, or * (short items ≤ 300 chars)
  html = html.replace(
    /(<p[^>]*>\s*[–—•\*]\s+(?:[^<]{1,300})<\/p>\s*){2,}/g,
    match => {
      const items = [...match.matchAll(/<p[^>]*>\s*[–—•\*]\s+([\s\S]*?)<\/p>/g)];
      if (items.length < 2) return match;
      return `<ul>${items.map(m => `<li>${m[1].trim()}</li>`).join("")}</ul>`;
    }
  );

  return html;
}

// Latin detection for theological commentary.
// franc cannot distinguish Latin from Romance languages (they share trigrams).
// Unicode ranges don't help (Latin shares the alphabet with English/French/etc.).
// The reliable signal is structural: Calvin's Latin verse translations always
// follow the same pattern — short numbered paragraphs that end in Latin
// inflectional endings absent from English/French/Spanish/Portuguese.
// We use the -que enclitic and verb/noun endings as a lightweight classifier.
function isLikelyLatin(text: string): boolean {
  const clean = text.replace(/<[^>]+>/g, " ").trim().toLowerCase();
  if (clean.length < 10) return false;

  // Bail immediately on clear English openers
  const first = clean.split(/\s/)[0].replace(/\W/g, "");
  if (/^(but|and|the|a|we|he|she|it|they|for|now|this|that|if|when|since|however|therefore|moreover|hence|thus|although|yet|so|not|nor|our|his|her|their|its|with|by|from|to|at|on|of|is|are|was|were|been|has|have|had|do|does|did|there|here|then|than|also|only|even|still)$/.test(first)) return false;

  // Latin-exclusive signals: -que enclitic, verb paradigm endings
  const latinExclusive = (clean.match(/\b\w+que\b|\b\w+(tur|ntur|amus|imus|atis|itis|untur|antur|abat|ebant|erat|erant|erit|erint|isse|andi|endi|ando|endo|unto|esto|etur|itur)\b/g) || []).length;

  // English-exclusive signals: derivational suffixes absent from Latin
  const englishExclusive = (clean.match(/\b\w+(ing|tion|ness|ment|ful|less|able|ible|ward|ship|hood)\b/g) || []).length;

  if (englishExclusive > 0) return false;
  return latinExclusive >= 1;
}

// Mark paragraphs as Latin, footnote definitions, or scholarly notes
function classifyParagraphs(html: string): string {
  const LATIN_STYLE = `font-family:Georgia,'Times New Roman',serif;font-style:italic;color:var(--color-text-primary);`;

  // Step 1: Detect quoted Latin FIRST so multi-line quotes are wrapped as one unit
  // before line-level processing splits them apart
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

  // Step 2: Line-level processing — each \n-separated line classified independently
  // so bilingual verse translations (English line / Latin line) get correct styling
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

  // Footnote definitions: short paragraphs starting with [N] reference
  html = html.replace(
    /<p([^>]*)>\s*<sup[^>]*>\[(\d+)\]<\/sup>([\s\S]*?)<\/p>/gi,
    (_m, attrs, num, rest) =>
      `<p${attrs} class="c-footnote"><sup style="font-size:0.75em;color:#3d89f1;font-weight:600">[${num}]</sup>${rest}</p>`,
  );

  // Parenthetical (Note: ...) blocks
  html = html.replace(
    /\(Note:\s*([\s\S]*?)\)/g,
    '<span class="c-note">Note: $1</span>',
  );

  return html;
}

// Post-sanitization transformer — adds presentational markup the raw content lacks
function transformCommentaryHtml(html: string): string {
  // 0. Break large paragraph blocks into readable 2-sentence chunks
  html = splitLongParagraphs(html);

  // 0b. Convert list-like paragraph sequences to proper <ol>/<ul>
  html = detectLists(html);

  // 1a. Section headers — standalone <p> matching "Verses X–Y" or "Verse X [...]"
  html = html.replace(
    /(<p[^>]*>)\s*(Verses?\s+\d+(?:[–\-–]\d+)?(?:\s*\([^<)]+\))?)\s*(<\/p>)/gi,
    '<p style="font-size:1.1em;font-weight:600;margin-top:1.5em;color:var(--color-text-primary)">$2</p>',
  );

  // 1b. All-caps section headings: "THE INCONVENIENCE OF THE INHERITANCE. (Num 36:1-13)"
  html = html.replace(/<p([^>]*)>\s*([^<]{5,120})\s*<\/p>/gi, (match, attrs, text) => {
    const t = text.trim();
    const words = t.split(/\s+/);
    const capsWords = words.filter((w: string) => /^[A-Z][A-Z0-9,.'()-]*$/.test(w) && w.length > 1);
    if (capsWords.length >= 2 && capsWords.length / words.length >= 0.65) {
      return `<p${attrs} style="font-size:1em;font-weight:700;letter-spacing:0.04em;margin-top:1.5em;color:var(--color-text-primary)">${t}</p>`;
    }
    return match;
  });

  // 1c. Navigation / cross-reference lines: "Next: Deuteronomy Introduction"
  html = html.replace(
    /(<p[^>]*>)\s*(Next:\s+[^<]{1,120})\s*(<\/p>)/gi,
    '<p style="font-size:0.875em;color:var(--color-text-muted);font-style:italic;margin-top:0.25em">$2</p>',
  );

  // 2. Footnote inline refs: [271] → styled superscript
  html = html.replace(
    /\[(\d+)\]/g,
    '<sup style="font-size:0.7em;color:#3d89f1;font-weight:600;cursor:default">[$1]</sup>',
  );

  // 3. Classify paragraphs: Latin, footnote definitions, scholarly notes
  html = classifyParagraphs(html);

  // 5. Hebrew: serif italic, text-primary; transliteration muted italic
  html = html.replace(
    /([֐-׿יִ-ﭏ]+)(\s+([a-z][a-zà-ÿ'-]{1,30}))?/g,
    function(_m: string, script: string, _ws: string, translit: string) {
      var s = '<span style="font-family:Georgia,serif;font-style:italic;color:var(--color-text-primary);direction:rtl;unicode-bidi:isolate">' + script + '</span>';
      return translit ? s + ' <span style="font-family:Georgia,serif;font-style:italic;color:var(--color-text-muted);font-size:0.9em">' + translit + '</span>' : s;
    }
  );

  // 6. Greek: serif italic, text-primary; transliteration muted italic
  html = html.replace(
    /([Ͱ-Ͽἀ-῿]+)(\s+([a-z][a-zà-ÿ'-]{1,30}))?/g,
    function(_m: string, script: string, _ws: string, translit: string) {
      var s = '<span style="font-family:Georgia,serif;font-style:italic;color:var(--color-text-primary)">' + script + '</span>';
      return translit ? s + ' <span style="font-family:Georgia,serif;font-style:italic;color:var(--color-text-muted);font-size:0.9em">' + translit + '</span>' : s;
    }
  );

  // 7. Verse references → dotted underline + data-ref for hover lookup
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
      .replace(/[\s,.;:()\[\]–—-]/g, "");
    if (surroundingText) return match;

    const classAttr = attrs.match(/\sclass=(["'])(.*?)\1/i);
    const updatedAttrs = classAttr
      ? attrs.replace(classAttr[0], ` class="${classAttr[2]} c-verse-quote"`)
      : `${attrs} class="c-verse-quote"`;
    return `<p${updatedAttrs}>${inner}</p>`;
  });

  return html;
}

// ── Verse reference hover lookup ──────────────────────────────────────────────

const _verseCache = new Map<string, string | null>();

async function lookupVerseRef(refText: string): Promise<string | null> {
  if (_verseCache.has(refText)) return _verseCache.get(refText)!;

  const m = refText.match(/^((?:\d+\s+)?[A-Z][a-z.]+)\s+(\d+):(\d+)/);
  if (!m) { _verseCache.set(refText, null); return null; }

  const [, bookPart, chStr, vStr] = m;
  const chNum = parseInt(chStr);
  const vNum  = parseInt(vStr);
  const query = bookPart.replace(/\./g, "").trim().toLowerCase();

  const { books, activeTranslation } = useBibleStore.getState();
  const book = books.find(b =>
    b.name.toLowerCase().startsWith(query) ||
    (b.abbreviation ?? "").toLowerCase() === query,
  );
  if (!book || !activeTranslation) { _verseCache.set(refText, null); return null; }

  try {
    const chapters = await fetchChapters(book.id);
    const ch = chapters.find(c => c.number === chNum);
    if (!ch) { _verseCache.set(refText, null); return null; }
    const verses = await fetchVerses(ch.id, activeTranslation.id);
    const v = verses.find(vv => vv.number === vNum);
    const result = v?.text ?? null;
    _verseCache.set(refText, result);
    return result;
  } catch {
    _verseCache.set(refText, null);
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

type PanelTab = "commentary" | "concordance" | "compare";

const TABS: { value: PanelTab; label: string }[] = [
  { value: "commentary",  label: "Commentary" },
  { value: "concordance", label: "Cross-refs"  },
  { value: "compare",     label: "Compare"     },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function stripSuffix(name: string): string {
  return name.replace(/\s+commentary$/i, "").trim();
}

function deriveAbbr(name: string): string {
  const words = name.split(/\s+/).filter(w => w.length > 2);
  if (!words.length) return name.slice(0, 3).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map(w => w[0]).join("").toUpperCase();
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
  const { isResourceLocal, downloadResource, removeResource } = useResourcesStore();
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
        {items.map(r => (
          <ResourceCard
            key={r.id}
            abbr={deriveAbbr(r.name)}
            title={stripSuffix(r.name)}
            subtitle={r.license ?? undefined}
            isSelected={r.id === selectedId}
            isLocal={isResourceLocal(r.id)}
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
  const commentaryEntries  = useResourcesStore(s => s.commentaryEntries);
  const isLoadingCommentary = useResourcesStore(s => s.isLoadingCommentary);
  const activeCommentaryId = useResourcesStore(s => s.activeCommentaryId);
  const commentaries       = useResourcesStore(s => s.commentaries);
  const resources          = useResourcesStore(s => s.resources);
  const setVerseRanges     = useResourcesStore(s => s.setActiveCommentaryVerseRanges);

  const contentWrapRef = useRef<HTMLDivElement>(null);
  const entryRefs      = useRef<Map<number, HTMLElement>>(new Map());
  const closeTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Track all commentary entries currently visible and expose their verse ranges
  useEffect(() => {
    if (!entryRefs.current.size) return;

    const scrollRoot = contentWrapRef.current?.parentElement ?? null;
    const observer = new IntersectionObserver(
      () => {
        const rootBounds = scrollRoot?.getBoundingClientRect();
        const viewportTop = scrollRoot && rootBounds
          ? rootBounds.top + scrollRoot.clientTop
          : 0;
        const viewportBottom = scrollRoot
          ? viewportTop + scrollRoot.clientHeight
          : window.innerHeight;
        const visible: { from: number; to: number }[] = [];
        entryRefs.current.forEach((el, idx) => {
          const entry = commentaryEntries[idx];
          if (!entry || entry.from_verse == null) return;
          const rect = el.getBoundingClientRect();
          if (rect.top < viewportBottom && rect.bottom > viewportTop) {
            visible.push({ from: entry.from_verse, to: entry.to_verse ?? entry.from_verse });
          }
        });
        setVerseRanges(visible);
      },
      { root: scrollRoot, threshold: 0 }
    );

    entryRefs.current.forEach(el => observer.observe(el));
    return () => { observer.disconnect(); setVerseRanges([]); };
  }, [commentaryEntries, setVerseRanges]);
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
      setPopover(p => p?.refText === ref ? { ...p, text, loading: false } : p);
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

  const activeCommentary = commentaries.find(c => c.id === activeCommentaryId);
  const activeResource   = resources.find(r => r.id === activeCommentary?.resource_id);

  // Show spinner while commentaries metadata is still being fetched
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

  // Full spinner when loading with no stale content to show
  if (!commentaryEntries.length && isLoadingCommentary) {
    return <Loading />;
  }

  // Not loading and nothing returned — chapter has no commentary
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

  // -- Render commentary content with metadata header and verse-ref popovers --

  return (
    <div ref={contentWrapRef} className="flex flex-col gap-8" style={{ opacity: isLoadingCommentary ? 0.6 : 1, transition: "opacity 0.3s ease" }}>
      {popover && (
        <VerseRefPopover {...popover} />
      )}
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
            {(() => {
              const totalWords = commentaryEntries.reduce((acc, e) => {
                const text = e.content.replace(/<[^>]+>/g, " ");
                return acc + text.trim().split(/\s+/).filter(Boolean).length;
              }, 0);
              const minutes = Math.max(1, Math.ceil(totalWords / 200));
              return (
                <div className="flex flex-col gap-1 px-4">
                  <span className="text-xs font-medium text-text-muted">Read time</span>
                  <span className="flex items-center gap-1.5 text-sm font-medium text-text-primary">
                    <Icon icon={Clock} size={18} color="muted" />
                    {minutes} min
                  </span>
                </div>
              );
            })()}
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

      {commentaryEntries.map((entry, idx) => {
        const verseLabel = entry.from_verse != null
          ? entry.to_verse != null && entry.to_verse !== entry.from_verse
            ? `Verses ${entry.from_verse}–${entry.to_verse}`
            : `Verse ${entry.from_verse}`
          : null;

        const processed = prepareContent(entry.content);

        return (
          <section key={entry.id} ref={el => { if (el) entryRefs.current.set(idx, el); else entryRefs.current.delete(idx); }}>
            {verseLabel && (
              <p className="text-sm bg-surface-2 w-fit px-3 py-1 rounded-full font-medium text-text-muted mb-3">
                {verseLabel}
              </p>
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
              dangerouslySetInnerHTML={{ __html: processed }}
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
  const { isTranslationLocal, downloadTranslation, removeTranslation } = useResourcesStore();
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
        {translations.map(t => (
          <ResourceCard
            key={t.id}
            abbr={t.abbreviation}
            title={t.title}
            subtitle={t.license ?? undefined}
            isSelected={t.id === selectedId}
            isLocal={isTranslationLocal(t.id)}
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
  const currentBook          = useBibleStore(s => s.currentBook);
  const chapters             = useBibleStore(s => s.chapters);
  const translations         = useBibleStore(s => s.translations);
  const activeTranslation    = useBibleStore(s => s.activeTranslation);
  const compareTranslationId = useResourcesStore(s => s.compareTranslationId);
  const setCompareTranslationId = useResourcesStore(s => s.setCompareTranslationId);

  const [allChapterVerses, setAllChapterVerses] = useState<{ chapter: Chapter; verses: Verse[] }[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Auto-pick the translation immediately after the active one on first open
  useEffect(() => {
    if (compareTranslationId || !activeTranslation || !translations.length) return;
    const idx = translations.findIndex(t => t.id === activeTranslation.id);
    const next = translations[idx + 1] ?? translations[idx - 1];
    if (next) setCompareTranslationId(next.id);
  }, [compareTranslationId, activeTranslation?.id, translations.length]);

  // Load all chapters in the compare translation — mirrors what the main reader does
  useEffect(() => {
    if (!currentBook || !compareTranslationId || !chapters.length) return;
    let cancelled = false;
    setIsLoading(true);
    Promise.all(
      chapters.map(ch => fetchVerses(ch.id, compareTranslationId).then(verses => ({ chapter: ch, verses })))
    ).then(results => {
      if (cancelled) return;
      setAllChapterVerses(results.sort((a, b) => a.chapter.number - b.chapter.number));
    }).finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [currentBook?.id, compareTranslationId, chapters.length]);

  if (!currentBook) return null;

  return (
    <div className="flex flex-col gap-8 pb-16 w-full">
      {chapters.map(chapter => {
        const found = allChapterVerses.find(acv => acv.chapter.id === chapter.id);
        return (
          <ChapterBlock
            key={chapter.id}
            bookId={currentBook.id}
            chapterNumber={chapter.number}
            verses={found?.verses ?? []}
            isLoading={isLoading && !found}
            isEmpty={!isLoading && !!found && found.verses.length === 0}
          />
        );
      })}
    </div>
  );
}

// ── Concordance (cross-references) content ───────────────────────────────────

function ConcordanceContent() {
  const currentBook  = useBibleStore(s => s.currentBook);
  const books        = useBibleStore(s => s.books);
  const [searchParams] = useSearchParams();
  const navigate     = useNavigate();
  const chapterNum   = parseInt(searchParams.get("ch") ?? "1");

  const refs        = useResourcesStore(s => s.crossRefs);
  const verseTexts  = useResourcesStore(s => s.crossRefVerseTexts);
  const isLoading   = useResourcesStore(s => s.isLoadingCrossRefs);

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
        <EmptyState icon={CrossRef} title="No cross-references" description={`No cross-references found for ${currentBook.name} chapter ${chapterNum}`} />
      </div>
    );
  }

  // Group by source verse
  const byVerse = refs.reduce<Record<number, CrossReference[]>>((acc, r) => {
    (acc[r.from_verse] ??= []).push(r);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-6">
      {Object.entries(byVerse)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([verseNum, verseRefs]) => (
          <div key={verseNum}>
            <p className="text-base font-semibold text-text-primary mb-2">
              Verse {verseNum}
            </p>
            <div className="flex flex-col gap-3">
              {verseRefs.map(ref => {
                const targetBook = books.find(b => b.id === ref.to_book_id);
                const range = ref.to_verse_end !== ref.to_verse_start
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
                    className="text-left group"
                    onClick={() => navigate(`/app/reader/${ref.to_book_id}?ch=${ref.to_chapter}&v=${ref.to_verse_start}`)}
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

export function ResourcesPanelContent() {
  const { resources, commentaries, activeTab: activeTabRaw, loadResources } = useResourcesStore();
  const panelScrollRef = useRef<HTMLDivElement>(null);

  const hasCommentaryResources = commentaries.length > 0;
  const activeTab = (activeTabRaw as PanelTab) ?? "commentary";

  useEffect(() => {
    if (!resources.length) loadResources();
  }, []);

  // Register compare scroll container + bidirectional sync with main reader
  useEffect(() => {
    if (activeTab !== "compare") {
      registerCompareScroll(null);
      return;
    }
    const el = panelScrollRef.current;
    if (!el) return;
    registerCompareScroll(el);
    el.addEventListener("scroll", onCompareScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onCompareScroll);
      registerCompareScroll(null);
    };
  }, [activeTab]);

  return (
    <div className="flex flex-col px-2 pt-12 items-center overflow-visible w-full h-full">
      <SelectionContainer ref={panelScrollRef} className="flex flex-col flex-1 w-full overflow-y-auto gap-8 scrollbar-none">
        {activeTab === "commentary"  && <CommentaryContent hasCommentaryResources={hasCommentaryResources} />}
        {activeTab === "concordance" && <ConcordanceContent />}
        {activeTab === "compare"     && <CompareContent />}
      </SelectionContainer>
    </div>
  );
}

// ── ResourcesPanelActions — full-width header row ──────────────────────────────

export function ResourcesPanelActions() {
  const { activeTab, setActiveTab, resources, commentaries, activeCommentaryId, setActiveCommentary, compareTranslationId, setCompareTranslationId } = useResourcesStore();
  const translations      = useBibleStore(s => s.translations);
  const activeTranslation = useBibleStore(s => s.activeTranslation);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos]   = useState({ top: 0, right: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);

  const commentaryResources    = resources.filter(r => r.type === "commentary");
  const activeCommentary       = commentaries.find(c => c.id === activeCommentaryId);
  const activeResource         = resources.find(r => r.id === activeCommentary?.resource_id);
  const activeResourceId       = activeCommentary?.resource_id ?? null;
  const compareTranslation     = translations.find(t => t.id === compareTranslationId);
  const compareOptions         = translations.filter(t => t.id !== activeTranslation?.id);

  function handleTrigger() {
    if (triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setMenuPos({ top: r.bottom + 6, right: window.innerWidth - r.right });
    }
    setMenuOpen(v => !v);
  }

  function handleSelectCommentary(resourceId: number) {
    const commentary = commentaries.find(c => c.resource_id === resourceId);
    if (commentary) setActiveCommentary(commentary.id);
  }

  return (
    <div className="flex items-center justify-between w-full gap-2">
      <ToggleGroup
        variant="toggle"
        value={activeTab ?? "commentary"}
        onChange={(v) => { setActiveTab(v as any); setMenuOpen(false); }}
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
