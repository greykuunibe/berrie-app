import { useEffect, useMemo, useState } from "react";
import { Button, Icon, ToggleGroup } from "@components/primitives";
import { CVSelector } from "@components/bible/CVSelector";
import {
  Attachment,
  Bible,
  Bold,
  CenterAlign,
  Divider,
  Italic,
  JustifyText,
  LeftAlign,
  ListOrdered,
  Note as NoteIcon,
  RightAlign,
  Strikethrough,
  Text,
  Underline,
  UnorderedList,
} from "@Icons";
import { useBibleStore } from "@/stores/bible.store";
import { useTabsStore } from "@/stores/tabs.store";
import { fetchChapters, fetchVerses } from "@/lib/bible.service";
import { NOTE_COLOR_SWATCHES } from "@/lib/note-templates";
import type {
  BlockAlign,
  BlockTint,
  Chapter,
  NoteBlock,
  NoteBlockType,
  NoteFont,
  NoteMeta,
  Verse,
} from "@/types";
import type { SelectedBibleVerse } from "./BibleVersePickerModal";

type RightTab = "insert" | "format" | "references";

interface NoteInspectorProps {
  meta: NoteMeta;
  blocks: NoteBlock[];
  activeBlock: NoteBlock | null;
  onUpdateMeta: (updates: Partial<NoteMeta>) => void;
  onInsertBlock: (type: NoteBlockType, content?: Record<string, unknown>) => void;
  onInsertTable: (rows: number, cols: number) => void;
  onOpenVersePicker: () => void;
  onOpenFilePicker: () => void;
  onCreateSubPage: () => void;
  onInsertVerseDirect: (verse: SelectedBibleVerse) => void;
  onFormatBlockType: (type: NoteBlockType) => void;
  onToggleInlineFormat: (flag: "bold" | "underline" | "italic" | "strikethrough") => void;
  onSetBlockAlign: (align: BlockAlign) => void;
  onSetBlockTint: (tint: BlockTint) => void;
  onJumpToBlock: (blockId: string) => void;
}

const TAB_OPTIONS = [
  { label: "Insert", value: "insert" },
  { label: "Format", value: "format" },
  { label: "References", value: "references" },
];

const TEXT_STYLE_ROWS: Array<
  Array<{ label: string; type: NoteBlockType; weightClass: string }>
> = [
  [
    { label: "Title", type: "title", weightClass: "font-black" },
    { label: "Subtitle", type: "subtitle", weightClass: "font-extrabold" },
  ],
  [
    { label: "Heading 1", type: "h1", weightClass: "font-bold" },
    { label: "Heading 2", type: "h2", weightClass: "font-semibold" },
    { label: "Heading 3", type: "h3", weightClass: "font-medium" },
  ],
  [
    { label: "Body", type: "text", weightClass: "font-normal" },
    { label: "Caption", type: "caption", weightClass: "font-light" },
  ],
];

const FONT_OPTIONS: Array<{
  id: NoteFont;
  prefix: string;
  label: string;
  fontFamily: string;
}> = [
  { id: "sans", prefix: "Da", label: "Default", fontFamily: "var(--font-dm-sans)" },
  { id: "serif", prefix: "Se", label: "Serif", fontFamily: "Georgia, 'Times New Roman', serif" },
  {
    id: "mono",
    prefix: "Mo",
    label: "Mono",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  },
];

export function NoteInspector({
  meta,
  blocks,
  activeBlock,
  onUpdateMeta,
  onInsertBlock,
  onInsertTable,
  onOpenVersePicker,
  onOpenFilePicker,
  onCreateSubPage,
  onInsertVerseDirect,
  onFormatBlockType,
  onToggleInlineFormat,
  onSetBlockAlign,
  onSetBlockTint,
  onJumpToBlock,
}: NoteInspectorProps) {
  const [tab, setTab] = useState<RightTab>("insert");
  const [hoverTable, setHoverTable] = useState<{ r: number; c: number } | null>(null);

  const activeContent = activeBlock?.content ?? {};
  const activeType = activeBlock?.type ?? "text";
  const activeAlign = (activeContent.align as BlockAlign | undefined) ?? "left";
  const activeTint = (activeContent.tint as BlockTint | undefined) ?? "none";

  const citedVerses = useMemo(
    () => blocks.filter((b) => b.type === "bible_verse"),
    [blocks],
  );

  return (
    <aside
      aria-label="Note inspector"
      className="w-[308px] max-w-[320px] shrink-0 h-full bg-surface-0 px-2 py-4 flex flex-col items-start gap-8 overflow-y-auto"
    >
      {/* Top tab toggle (reuses shared ToggleGroup) */}
      <div className="w-full">
        <ToggleGroup
          variant="toggle"
          stretch
          value={tab}
          onChange={(v) => setTab(v as RightTab)}
          options={TAB_OPTIONS}
        />
      </div>

      {/* ── INSERT TAB ── */}
      {tab === "insert" && (
        <>
          <div className="w-full flex flex-col gap-2">
            <Button
              variant="primary"
              size="md"
              isFullWidth
              icon={Text}
              iconSize={16}
              iconColor="muted"
              className="justify-start font-normal"
              onClick={() => onInsertBlock("text")}
            >
              Text
            </Button>
            <Button
              variant="primary"
              size="md"
              isFullWidth
              icon={Bible}
              iconSize={16}
              iconColor="muted"
              className="justify-start font-normal"
              onClick={onOpenVersePicker}
            >
              Bible Verse
            </Button>
            <Button
              variant="primary"
              size="md"
              isFullWidth
              icon={NoteIcon}
              iconSize={16}
              iconColor="muted"
              className="justify-start font-normal"
              onClick={onCreateSubPage}
            >
              Page
            </Button>
            <Button
              variant="primary"
              size="md"
              isFullWidth
              icon={Attachment}
              iconSize={16}
              iconColor="muted"
              className="justify-start font-normal"
              onClick={onOpenFilePicker}
            >
              File Attachment
            </Button>
            <Button
              variant="primary"
              size="md"
              isFullWidth
              icon={Divider}
              iconSize={16}
              iconColor="muted"
              className="justify-start font-normal"
              onClick={() => onInsertBlock("divider")}
            >
              Divider
            </Button>
          </div>

          {/* Interactive 6x4 Table Dimension Picker (matches Figma Note - Open.png) */}
          <div className="w-full flex flex-col items-start gap-2">
            <span className="text-sm font-normal leading-[18px] text-text-primary px-0.5">
              {hoverTable
                ? `Insert ${hoverTable.r} × ${hoverTable.c} table`
                : "Insert a table with highlighted rows and cols"}
            </span>
            <div
              className="w-full p-1 flex flex-col gap-2"
              onMouseLeave={() => setHoverTable(null)}
            >
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="flex items-center gap-2 w-full">
                  {[1, 2, 3, 4, 5, 6].map((col) => {
                    const highlighted =
                      hoverTable !== null &&
                      row <= hoverTable.r &&
                      col <= hoverTable.c;
                    return (
                      <button
                        key={`${row}-${col}`}
                        type="button"
                        aria-label={`Insert ${row} by ${col} table`}
                        onMouseEnter={() => setHoverTable({ r: row, c: col })}
                        onClick={() => {
                          onInsertTable(row, col);
                          setHoverTable(null);
                        }}
                        className={`w-10 h-10 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                          highlighted
                            ? "brand-gradient border-border-brand"
                            : "bg-surface-2 border-border-gray-1 hover:bg-surface-3"
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── FORMAT TAB ── */}
      {tab === "format" && (
        <>
          {/* TEXT style pills */}
          <div className="w-full flex flex-col items-start gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-text-primary px-0.5">
              TEXT
            </span>
            {TEXT_STYLE_ROWS.map((row, rowIdx) => (
              <div key={rowIdx} className="flex items-center gap-2 flex-wrap">
                {row.map((item) => {
                  const isCurrent = activeType === item.type;
                  return (
                    <Button
                      key={item.type}
                      variant={isCurrent ? "secondary" : "primary"}
                      size="md"
                      className={`min-w-[92px] ${item.weightClass} ${
                        isCurrent ? "border-border-brand" : ""
                      }`}
                      onClick={() => onFormatBlockType(item.type)}
                    >
                      {item.label}
                    </Button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Inline formatting & list/alignment pill toolbars */}
          <div className="w-full flex flex-col gap-2">
            {/* Bar 1: Bold, Underline, Italic, Strikethrough */}
            <div className="w-full h-10 p-0.5 gap-0.5 flex items-center bg-surface-1 border border-border-gray-1 element-box-shadow rounded-full">
              {(
                [
                  { flag: "bold", icon: Bold, label: "Bold" },
                  { flag: "underline", icon: Underline, label: "Underline" },
                  { flag: "italic", icon: Italic, label: "Italic" },
                  { flag: "strikethrough", icon: Strikethrough, label: "Strikethrough" },
                ] as const
              ).map(({ flag, icon, label }) => {
                const active = Boolean(activeContent[flag]);
                return (
                  <button
                    key={flag}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={active}
                    onClick={() => onToggleInlineFormat(flag)}
                    className={`flex-1 h-full rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      active ? "bg-surface-2" : "hover:bg-surface-2/70"
                    }`}
                  >
                    <Icon
                      icon={icon}
                      size={16}
                      color={active ? "primary" : "muted"}
                    />
                  </button>
                );
              })}
            </div>

            {/* Bar 2: UnorderedList, OrderedList, Left, Center, Right, Justify */}
            <div className="w-full h-10 p-0.5 gap-0.5 flex items-center bg-surface-1 border border-border-gray-1 element-box-shadow rounded-full">
              <button
                type="button"
                title="Bullet list"
                aria-label="Bullet list"
                aria-pressed={activeType === "bullet"}
                onClick={() =>
                  onFormatBlockType(activeType === "bullet" ? "text" : "bullet")
                }
                className={`flex-1 h-full rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  activeType === "bullet" ? "bg-surface-2" : "hover:bg-surface-2/70"
                }`}
              >
                <Icon
                  icon={UnorderedList}
                  size={16}
                  color={activeType === "bullet" ? "primary" : "muted"}
                />
              </button>
              <button
                type="button"
                title="Numbered list"
                aria-label="Numbered list"
                aria-pressed={activeType === "numbered"}
                onClick={() =>
                  onFormatBlockType(activeType === "numbered" ? "text" : "numbered")
                }
                className={`flex-1 h-full rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  activeType === "numbered" ? "bg-surface-2" : "hover:bg-surface-2/70"
                }`}
              >
                <Icon
                  icon={ListOrdered}
                  size={16}
                  color={activeType === "numbered" ? "primary" : "muted"}
                />
              </button>
              {(
                [
                  { align: "left", icon: LeftAlign, label: "Align left" },
                  { align: "center", icon: CenterAlign, label: "Align center" },
                  { align: "right", icon: RightAlign, label: "Align right" },
                  { align: "justify", icon: JustifyText, label: "Justify" },
                ] as const
              ).map(({ align, icon, label }) => {
                const active = activeAlign === align;
                return (
                  <button
                    key={align}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={active}
                    onClick={() => onSetBlockAlign(align)}
                    className={`flex-1 h-full rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      active ? "bg-surface-2" : "hover:bg-surface-2/70"
                    }`}
                  >
                    <Icon
                      icon={icon}
                      size={16}
                      color={active ? "primary" : "muted"}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* COLOR swatches (6 circular 40x40 buttons matching Figma) */}
          <div className="w-full flex flex-col items-start gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-text-primary px-0.5">
              COLOR
            </span>
            <div className="flex items-center gap-2">
              {NOTE_COLOR_SWATCHES.map((swatch) => {
                const isSelected = activeTint === swatch.id;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    title={isSelected ? `Clear ${swatch.label}` : swatch.label}
                    aria-label={swatch.label}
                    aria-pressed={isSelected}
                    onClick={() =>
                      onSetBlockTint(isSelected ? "none" : swatch.id)
                    }
                    className="w-10 h-10 rounded-full shrink-0 transition-transform hover:scale-105 cursor-pointer"
                    style={{
                      backgroundColor: swatch.swatchBg,
                      border: `1.2px solid ${swatch.swatchBorder}`,
                      outline: isSelected
                        ? "2px solid var(--color-border-brand)"
                        : undefined,
                      outlineOffset: isSelected ? 2 : undefined,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* FONT selector pills (Default, Serif, Mono) */}
          <div className="w-full flex flex-col items-start gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-text-primary px-0.5">
              FONT
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {FONT_OPTIONS.map((f) => {
                const active = meta.font === f.id;
                return (
                  <Button
                    key={f.id}
                    variant={active ? "brand" : "secondary"}
                    size="md"
                    onClick={() => onUpdateMeta({ font: f.id })}
                    className="font-normal"
                  >
                    <span
                      className={active ? "opacity-85" : "text-text-muted"}
                      style={{ fontFamily: f.fontFamily }}
                    >
                      {f.prefix}
                    </span>
                    <span style={{ fontFamily: f.fontFamily }}>{f.label}</span>
                  </Button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* ── REFERENCES TAB ── */}
      {tab === "references" && (
        <ReferencesTabContent
          citedVerses={citedVerses}
          onJumpToBlock={onJumpToBlock}
          onInsertVerseDirect={onInsertVerseDirect}
        />
      )}
    </aside>
  );
}

// ── References Tab (Cited passages + inline CVSelector Bible picker) ──────────

function ReferencesTabContent({
  citedVerses,
  onJumpToBlock,
  onInsertVerseDirect,
}: {
  citedVerses: NoteBlock[];
  onJumpToBlock: (blockId: string) => void;
  onInsertVerseDirect: (verse: SelectedBibleVerse) => void;
}) {
  const books = useBibleStore((s) => s.books);
  const activeTranslation = useBibleStore((s) => s.activeTranslation);
  const selectBook = useBibleStore((s) => s.selectBook);
  const loadChapters = useBibleStore((s) => s.loadChapters);
  const openTab = useTabsStore((s) => s.openTab);

  const [selectedBookId, setSelectedBookId] = useState<number>(books[0]?.id ?? 1);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterNum, setChapterNum] = useState<number>(1);
  const [versesState, setVersesState] = useState<{ key: string | null; list: Verse[] }>({
    key: null,
    list: [],
  });
  const [verseNum, setVerseNum] = useState<number>(1);

  const bookId =
    books.length > 0 && !books.some((b) => b.id === selectedBookId)
      ? books[0].id
      : selectedBookId;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetchChapters(bookId, controller.signal)
      .then((chs) => {
        if (!active) return;
        setChapters(chs);
        if (chs.length > 0 && !chs.some((c) => c.number === chapterNum)) {
          setChapterNum(chs[0].number);
        }
      })
      .catch(() => {
        if (active) setChapters([]);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [bookId, chapterNum]);

  const currentChapterObj = chapters.find((c) => c.number === chapterNum) ?? chapters[0];
  const expectedKey =
    currentChapterObj && activeTranslation
      ? `${currentChapterObj.id}:${activeTranslation.id}`
      : null;

  useEffect(() => {
    if (!currentChapterObj || !activeTranslation || !expectedKey) return;
    let active = true;
    const controller = new AbortController();
    fetchVerses(currentChapterObj.id, activeTranslation.id, controller.signal)
      .then((vs) => {
        if (!active) return;
        setVersesState({ key: expectedKey, list: vs });
        if (vs.length > 0 && !vs.some((v) => v.number === verseNum)) {
          setVerseNum(vs[0].number);
        }
      })
      .catch(() => {
        if (active) setVersesState({ key: expectedKey, list: [] });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [currentChapterObj, activeTranslation, expectedKey, verseNum]);

  const verses = useMemo(
    () => (versesState.key === expectedKey ? versesState.list : []),
    [versesState.key, versesState.list, expectedKey],
  );
  const bookObj = books.find((b) => b.id === bookId);
  const selectedVerseObj = verses.find((v) => v.number === verseNum) ?? verses[0];
  const verseNumbers = useMemo(() => verses.map((v) => v.number), [verses]);

  function handleOpenInReader(bId: number, bName: string, ch: number) {
    const match = books.find((b) => b.id === bId);
    if (match) {
      selectBook(match);
      void loadChapters(match.id);
    }
    localStorage.setItem(`berrie-pos-${bId}`, String(ch));
    openTab({
      type: "reader",
      label: bName,
      params: { bookId: String(bId) },
    });
  }

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Cited passages in this note */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-text-primary px-0.5">
          In this note ({citedVerses.length})
        </span>
        {citedVerses.length === 0 ? (
          <p className="text-xs text-text-muted px-0.5">
            No Bible verses referenced yet. Pick a verse below to insert one.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {citedVerses.map((vb) => {
              const c = vb.content ?? {};
              const refText =
                typeof c.reference === "string" ? c.reference : "Scripture";
              const bId = typeof c.bookId === "number" ? c.bookId : 43;
              const bName = typeof c.bookName === "string" ? c.bookName : "John";
              const ch = typeof c.chapter === "number" ? c.chapter : 1;
              return (
                <div
                  key={vb.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-1 border border-border-gray-1 element-box-shadow"
                >
                  <button
                    type="button"
                    onClick={() => onJumpToBlock(vb.id)}
                    className="text-sm font-medium text-text-primary hover:text-text-brand truncate text-left cursor-pointer"
                  >
                    {refText}
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Bible}
                    iconButton
                    iconSize={15}
                    iconColor="muted"
                    title="Open in Reader"
                    onClick={() => handleOpenInReader(bId, bName, ch)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Scripture Picker reusing CVSelector */}
      <div className="flex flex-col gap-2.5">
        <span className="text-xs font-medium uppercase tracking-wider text-text-primary px-0.5">
          Quick Insert Verse
        </span>
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Bible book"
            value={bookId}
            onChange={(e) => {
              setSelectedBookId(Number(e.target.value));
              setChapterNum(1);
              setVerseNum(1);
            }}
            className="h-9 px-2.5 rounded-full bg-surface-1 border border-border-gray-1 element-box-shadow text-sm text-text-primary outline-none focus:border-border-brand"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Bible chapter"
            value={chapterNum}
            onChange={(e) => {
              setChapterNum(Number(e.target.value));
              setVerseNum(1);
            }}
            className="h-9 px-2.5 rounded-full bg-surface-1 border border-border-gray-1 element-box-shadow text-sm text-text-primary outline-none focus:border-border-brand"
          >
            {chapters.map((c) => (
              <option key={c.id} value={c.number}>
                Chapter {c.number}
              </option>
            ))}
          </select>
        </div>

        {verseNumbers.length > 0 && (
          <CVSelector
            title="Verses"
            variant="md"
            plain
            className="!bg-transparent !p-0"
            items={verseNumbers}
            selected={verseNum}
            pageSize={24}
            onSelect={(n) => setVerseNum(n)}
          />
        )}

        {selectedVerseObj && bookObj && (
          <div className="rounded-xl bg-surface-1 border border-border-gray-1 p-3 flex flex-col gap-2">
            <p
              className="text-xs leading-relaxed text-text-primary italic line-clamp-3"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              &ldquo;{selectedVerseObj.text}&rdquo;
            </p>
            <Button
              variant="brand"
              size="sm"
              isFullWidth
              onClick={() =>
                onInsertVerseDirect({
                  bookId: bookObj.id,
                  bookName: bookObj.name,
                  chapter: chapterNum,
                  verse: selectedVerseObj.number,
                  reference: `${bookObj.name} ${chapterNum}:${selectedVerseObj.number}`,
                  translation: activeTranslation?.abbreviation ?? "KJV",
                  text: selectedVerseObj.text,
                })
              }
            >
              Insert {bookObj.name} {chapterNum}:{selectedVerseObj.number}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
