import { useMemo, useState } from "react";
import {
  Palette,
  PlusSquare,
  Info,
  Hash,
  X,
  Copy,
  Download,
  BookOpen,
} from "lucide-react";
import { useNotesStore } from "@/stores/notes.store";
import {
  BACKDROP_STYLES,
  COVER_PRESETS,
  exportNoteToMarkdown,
  extractBlockPlainText,
} from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type { Note, NoteBlock, NoteBlockType, NoteCoverPreset, NoteFont, NoteMeta } from "@/types";
import { SLASH_COMMANDS } from "./block-options";

type InspectorTab = "insert" | "style" | "info";

const QUICK_ICONS = ["📄", "📖", "✍️", "🙏", "💡", "☀️", "🌿", "⭐", "🎙️", "📌", "🕊️", "🔥"];

interface NoteInspectorProps {
  note: Note;
  meta: NoteMeta;
  blocks: NoteBlock[];
  onInsertBlock: (type: NoteBlockType) => void;
  onJumpToBlock: (blockId: string) => void;
}

export function NoteInspector({
  note,
  meta,
  blocks,
  onInsertBlock,
  onJumpToBlock,
}: NoteInspectorProps) {
  const updateNoteMeta = useNotesStore((s) => s.updateNoteMeta);
  const [tab, setTab] = useState<InspectorTab>("style");
  const [newTag, setNewTag] = useState("");

  const stats = useMemo(() => {
    const allText = [note.title, ...blocks.map(extractBlockPlainText)].join(" ").trim();
    const words = allText ? allText.split(/\s+/).filter(Boolean).length : 0;
    const chars = allText.length;
    const readMins = Math.max(1, Math.ceil(words / 200));
    return { words, chars, readMins, blockCount: blocks.length };
  }, [note.title, blocks]);

  const headings = useMemo(
    () =>
      blocks.filter(
        (b) =>
          (b.type === "h1" || b.type === "h2" || b.type === "h3") &&
          typeof b.content.text === "string" &&
          b.content.text.trim().length > 0,
      ),
    [blocks],
  );

  const embeddedVerses = useMemo(
    () => blocks.filter((b) => b.type === "bible_verse"),
    [blocks],
  );

  function handleAddTag(e: React.FormEvent) {
    e.preventDefault();
    const clean = newTag.trim().replace(/^#/, "").toLowerCase();
    if (!clean) return;
    if (!meta.tags.includes(clean)) {
      updateNoteMeta(note.id, { tags: [...meta.tags, clean] });
    }
    setNewTag("");
  }

  function handleCopyMarkdown() {
    const md = exportNoteToMarkdown(note.title, blocks);
    navigator.clipboard
      .writeText(md)
      .then(() => toast.success("Copied Markdown to clipboard"))
      .catch(() => toast.error("Failed to copy"));
  }

  function handleDownloadMarkdown() {
    const md = exportNoteToMarkdown(note.title, blocks);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(note.title || "untitled").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded .md file");
  }

  return (
    <aside className="flex flex-col w-64 shrink-0 h-full bg-surface-1 border-l border-border-gray-1 overflow-hidden select-none">
      {/* Craft-style 3-tab segmented control */}
      <div className="p-2.5 border-b border-border-gray-1">
        <div className="grid grid-cols-3 p-0.5 rounded-xl bg-surface-2 gap-0.5">
          {(
            [
              { id: "insert", label: "Insert", icon: PlusSquare },
              { id: "style", label: "Style", icon: Palette },
              { id: "info", label: "Info", icon: Info },
            ] as const
          ).map(({ id, label, icon: TabIcon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={[
                "flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer",
                tab === id
                  ? "bg-surface-1 text-text-primary element-box-shadow"
                  : "text-text-muted hover:text-text-primary",
              ].join(" ")}
            >
              <TabIcon size={13} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-5">
        {tab === "insert" && (
          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Add Block
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {SLASH_COMMANDS.map((cmd) => {
                const CmdIcon = cmd.icon;
                return (
                  <button
                    key={cmd.type}
                    type="button"
                    onClick={() => onInsertBlock(cmd.type)}
                    className="flex flex-col items-start gap-1.5 p-2.5 rounded-xl bg-surface-0 hover:bg-surface-2 border border-border-gray-1 text-left transition-colors cursor-pointer"
                  >
                    <CmdIcon size={15} className="text-text-brand" />
                    <span className="text-xs font-medium text-text-primary leading-tight">
                      {cmd.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "style" && (
          <>
            {/* Font family */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Typography
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "sans", label: "Sans", sample: "Ag", family: "var(--font-dm-sans)" },
                    { id: "serif", label: "Serif", sample: "Ag", family: "Georgia, serif" },
                    { id: "mono", label: "Mono", sample: "Ag", family: "ui-monospace, monospace" },
                  ] as Array<{ id: NoteFont; label: string; sample: string; family: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => updateNoteMeta(note.id, { font: f.id })}
                    className={[
                      "flex flex-col items-center gap-0.5 py-2 rounded-xl border transition-colors cursor-pointer",
                      meta.font === f.id
                        ? "bg-surface-0 border-border-brand text-text-brand"
                        : "bg-surface-1 border-border-gray-1 text-text-primary hover:bg-surface-0",
                    ].join(" ")}
                  >
                    <span className="text-base font-semibold" style={{ fontFamily: f.family }}>
                      {f.sample}
                    </span>
                    <span className="text-[11px]">{f.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Paper Backdrop */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Document Backdrop
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {(Object.keys(BACKDROP_STYLES) as Array<NoteMeta["backdrop"]>).map((bKey) => (
                  <button
                    key={bKey}
                    type="button"
                    title={BACKDROP_STYLES[bKey].label}
                    onClick={() => updateNoteMeta(note.id, { backdrop: bKey })}
                    className="h-8 rounded-xl border border-border-gray-2 cursor-pointer transition-transform hover:scale-105"
                    style={{
                      backgroundColor: BACKDROP_STYLES[bKey].swatch,
                      outline:
                        meta.backdrop === bKey ? "2px solid var(--color-border-brand)" : undefined,
                      outlineOffset: 1,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Cover Banner */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Cover Banner
                </span>
                {meta.cover && (
                  <button
                    type="button"
                    onClick={() => updateNoteMeta(note.id, { cover: null })}
                    className="text-[11px] text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(COVER_PRESETS) as NoteCoverPreset[]).map((cKey) => (
                  <button
                    key={cKey}
                    type="button"
                    title={COVER_PRESETS[cKey].label}
                    onClick={() => updateNoteMeta(note.id, { cover: cKey })}
                    className="h-9 rounded-xl border border-border-gray-1 cursor-pointer transition-transform hover:scale-[1.03]"
                    style={{
                      background: COVER_PRESETS[cKey].gradient,
                      outline:
                        meta.cover === cKey ? "2px solid var(--color-border-brand)" : undefined,
                      outlineOffset: 1,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Page Width */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Page Width
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(["standard", "wide"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => updateNoteMeta(note.id, { width: w })}
                    className={[
                      "py-1.5 rounded-xl border text-xs font-medium capitalize transition-colors cursor-pointer",
                      meta.width === w
                        ? "bg-surface-0 border-border-brand text-text-brand"
                        : "bg-surface-1 border-border-gray-1 text-text-muted hover:text-text-primary",
                    ].join(" ")}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            {/* Page Icon */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Page Icon
                </span>
                {meta.icon && (
                  <button
                    type="button"
                    onClick={() => updateNoteMeta(note.id, { icon: null })}
                    className="text-[11px] text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="grid grid-cols-6 gap-1">
                {QUICK_ICONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => updateNoteMeta(note.id, { icon: emoji })}
                    className={[
                      "h-8 rounded-lg flex items-center justify-center text-base hover:bg-surface-2 transition-colors cursor-pointer",
                      meta.icon === emoji ? "bg-surface-2 ring-1 ring-border-brand" : "",
                    ].join(" ")}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "info" && (
          <>
            {/* Outline / TOC */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Table of Contents
              </span>
              {headings.length === 0 ? (
                <p className="text-xs text-text-muted">
                  Add H1–H3 headings to build a live outline.
                </p>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {headings.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => onJumpToBlock(h.id)}
                      className={[
                        "text-left text-xs text-text-primary hover:text-text-brand hover:bg-surface-0 px-2 py-1 rounded-lg truncate transition-colors cursor-pointer",
                        h.type === "h2" ? "pl-4" : h.type === "h3" ? "pl-6 text-text-muted" : "font-medium",
                      ].join(" ")}
                    >
                      {String(h.content.text)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Embedded Scripture */}
            {embeddedVerses.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Scripture Cited
                </span>
                <div className="flex flex-col gap-1">
                  {embeddedVerses.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onJumpToBlock(v.id)}
                      className="flex items-center gap-1.5 text-left px-2 py-1 rounded-lg bg-surface-0 hover:bg-surface-2 text-xs text-text-brand font-medium cursor-pointer"
                    >
                      <BookOpen size={12} />
                      <span className="truncate">
                        {typeof v.content.reference === "string" ? v.content.reference : "Verse"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Tags */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Tags
              </span>
              <div className="flex flex-wrap gap-1">
                {meta.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-0 border border-border-gray-1 text-xs text-text-primary"
                  >
                    <Hash size={10} className="text-text-muted" />
                    {tag}
                    <button
                      type="button"
                      onClick={() =>
                        updateNoteMeta(note.id, { tags: meta.tags.filter((t) => t !== tag) })
                      }
                      className="text-text-muted hover:text-danger cursor-pointer"
                    >
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddTag}>
                <input
                  type="text"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  placeholder="Add tag + Enter…"
                  className="w-full h-8 px-2.5 rounded-lg bg-surface-0 border border-border-gray-1 text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-border-brand"
                />
              </form>
            </div>

            {/* Stats */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-border-gray-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Statistics
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-xl bg-surface-0">
                  <p className="text-text-muted text-[11px]">Words</p>
                  <p className="font-semibold text-text-primary">{stats.words}</p>
                </div>
                <div className="p-2 rounded-xl bg-surface-0">
                  <p className="text-text-muted text-[11px]">Read Time</p>
                  <p className="font-semibold text-text-primary">{stats.readMins} min</p>
                </div>
                <div className="p-2 rounded-xl bg-surface-0">
                  <p className="text-text-muted text-[11px]">Blocks</p>
                  <p className="font-semibold text-text-primary">{stats.blockCount}</p>
                </div>
                <div className="p-2 rounded-xl bg-surface-0">
                  <p className="text-text-muted text-[11px]">Characters</p>
                  <p className="font-semibold text-text-primary">{stats.chars}</p>
                </div>
              </div>
            </div>

            {/* Export */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-border-gray-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Export
              </span>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="flex items-center gap-2 w-full px-3 py-2 rounded-xl bg-surface-0 hover:bg-surface-2 text-xs font-medium text-text-primary transition-colors cursor-pointer"
              >
                <Copy size={13} />
                Copy as Markdown
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="flex items-center gap-2 w-full px-3 py-2 rounded-xl bg-surface-0 hover:bg-surface-2 text-xs font-medium text-text-primary transition-colors cursor-pointer"
              >
                <Download size={13} />
                Download .md
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
