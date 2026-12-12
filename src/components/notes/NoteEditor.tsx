import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Star,
  PanelLeft,
  PanelRight,
  Folder,
  Image as ImageIcon,
  Smile,
  Copy,
  Trash2,
  MoreHorizontal,
  Download,
} from "lucide-react";
import { useNotesStore } from "@/stores/notes.store";
import {
  BACKDROP_STYLES,
  COVER_PRESETS,
  exportNoteToMarkdown,
  extractBlockPlainText,
} from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import { DEFAULT_NOTE_META, type Note, type NoteBlockType, type NoteFont } from "@/types";
import { NoteBlockEditor } from "./NoteBlockEditor";
import { NoteInspector } from "./NoteInspector";

const FONT_STACK: Record<NoteFont, string> = {
  sans: "var(--font-dm-sans)",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

interface NoteEditorProps {
  note: Note;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onBackToGallery: () => void;
  onOpenNote: (note: Note) => void;
}

export function NoteEditor({
  note,
  sidebarOpen,
  onToggleSidebar,
  onBackToGallery,
  onOpenNote,
}: NoteEditorProps) {
  const notes = useNotesStore((s) => s.notes);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const folders = useNotesStore((s) => s.folders);
  const updateNote = useNotesStore((s) => s.updateNote);
  const updateNoteMeta = useNotesStore((s) => s.updateNoteMeta);
  const duplicateNote = useNotesStore((s) => s.duplicateNote);
  const deleteNote = useNotesStore((s) => s.deleteNote);

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const focusFirstBlockRef = useRef<(() => void) | null>(null);
  const externalInsertRef = useRef<((type: NoteBlockType) => void) | null>(null);

  const blocks = useMemo(() => blocksByNote[note.id] ?? [], [blocksByNote, note.id]);
  const meta = useMemo(
    () => ({ ...DEFAULT_NOTE_META, ...(metaByNote[note.id] ?? {}) }),
    [metaByNote, note.id],
  );

  // Build ancestor breadcrumb trail for Craft nested sub-pages
  const breadcrumbs = useMemo(() => {
    const chain: Note[] = [];
    const seen = new Set<string>([note.id]);
    let curParentId = meta.parentNoteId ?? null;
    while (curParentId && !seen.has(curParentId)) {
      seen.add(curParentId);
      const parent = notes.find((n) => n.id === curParentId);
      if (!parent) break;
      chain.unshift(parent);
      curParentId = metaByNote[parent.id]?.parentNoteId ?? null;
    }
    return chain;
  }, [note.id, meta.parentNoteId, notes, metaByNote]);

  const currentFolder = meta.folderId
    ? folders.find((f) => f.id === meta.folderId)
    : undefined;

  const wordCount = useMemo(() => {
    const text = [note.title, ...blocks.map(extractBlockPlainText)].join(" ").trim();
    return text ? text.split(/\s+/).filter(Boolean).length : 0;
  }, [note.title, blocks]);

  const backdropBg = BACKDROP_STYLES[meta.backdrop]?.bg ?? "#ffffff";
  const coverGradient = meta.cover ? COVER_PRESETS[meta.cover]?.gradient : null;

  function handleJumpToBlock(blockId: string) {
    const el = scrollRef.current?.querySelector(`[data-block-id="${blockId}"]`) as HTMLElement | null;
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function handleExportMarkdown() {
    const md = exportNoteToMarkdown(note.title, blocks);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(note.title || "untitled").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported as Markdown");
  }

  return (
    <div className="flex flex-1 min-w-0 h-full bg-surface-1 border border-border-gray-1 rounded-3xl card-shadow overflow-hidden">
      {/* Main Craft floating document area */}
      <div
        className="flex flex-col flex-1 min-w-0 h-full transition-colors"
        style={{ backgroundColor: backdropBg }}
      >
        {/* Top document chrome */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-border-gray-1 bg-surface-1/85 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onToggleSidebar}
              title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
              className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-pointer"
            >
              <PanelLeft size={16} />
            </button>

            <button
              type="button"
              onClick={onBackToGallery}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft size={13} />
              All Docs
            </button>

            {breadcrumbs.map((ancestor) => (
              <div key={ancestor.id} className="flex items-center gap-1 min-w-0">
                <ChevronRight size={12} className="text-text-muted shrink-0" />
                <button
                  type="button"
                  onClick={() => onOpenNote(ancestor)}
                  className="text-xs text-text-muted hover:text-text-primary truncate max-w-36 cursor-pointer"
                >
                  {ancestor.title || "Untitled"}
                </button>
              </div>
            ))}

            <ChevronRight size={12} className="text-text-muted shrink-0" />
            <span className="text-xs font-medium text-text-primary truncate max-w-48">
              {note.title || "Untitled"}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Folder badge selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setFolderMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <Folder
                  size={13}
                  style={{ color: currentFolder?.color ?? "var(--color-text-muted)" }}
                />
                <span className="max-w-28 truncate">{currentFolder?.name ?? "No folder"}</span>
              </button>

              {folderMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setFolderMenuOpen(false)} />
                  <div className="absolute right-0 top-full mt-1 z-50 w-44 bg-surface-1 border border-border-gray-1 card-shadow rounded-xl p-1 flex flex-col gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        updateNoteMeta(note.id, { folderId: null });
                        setFolderMenuOpen(false);
                      }}
                      className="text-left px-2.5 py-1.5 rounded-lg text-xs text-text-muted hover:bg-surface-2 hover:text-text-primary cursor-pointer"
                    >
                      No folder
                    </button>
                    {folders.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          updateNoteMeta(note.id, { folderId: f.id });
                          setFolderMenuOpen(false);
                        }}
                        className="flex items-center gap-2 text-left px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: f.color }}
                        />
                        <span className="truncate">{f.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              title={meta.isStarred ? "Remove from Starred" : "Add to Starred"}
              onClick={() => updateNoteMeta(note.id, { isStarred: !meta.isStarred })}
              className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-pointer"
            >
              <Star
                size={15}
                className={meta.isStarred ? "fill-amber-400 text-amber-500" : ""}
              />
            </button>

            <button
              type="button"
              title={inspectorOpen ? "Hide inspector" : "Show Style & Insert inspector"}
              onClick={() => setInspectorOpen((v) => !v)}
              className={[
                "p-1.5 rounded-lg transition-colors cursor-pointer",
                inspectorOpen
                  ? "text-text-brand bg-surface-2"
                  : "text-text-muted hover:text-text-primary hover:bg-surface-2",
              ].join(" ")}
            >
              <PanelRight size={16} />
            </button>

            <div className="relative">
              <button
                type="button"
                title="Document actions"
                onClick={() => setMoreOpen((v) => !v)}
                className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <MoreHorizontal size={16} />
              </button>
              {moreOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMoreOpen(false)} />
                  <div className="absolute right-0 top-full mt-1 z-50 w-44 bg-surface-1 border border-border-gray-1 card-shadow rounded-xl p-1 flex flex-col gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        void duplicateNote(note.id).then((copy) => {
                          if (copy) {
                            toast.success("Document duplicated");
                            onOpenNote(copy);
                          }
                        });
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                    >
                      <Copy size={13} />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        handleExportMarkdown();
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                    >
                      <Download size={13} />
                      Export Markdown
                    </button>
                    <div className="my-0.5 border-t border-border-gray-1" />
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        void deleteNote(note.id);
                        toast.info("Moved to Trash");
                        onBackToGallery();
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-danger hover:bg-danger-surface cursor-pointer"
                    >
                      <Trash2 size={13} />
                      Move to Trash
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Craft writing sheet */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {/* Optional soft Craft gradient cover */}
          {coverGradient && (
            <div
              className="h-36 w-full border-b border-border-gray-0 shrink-0"
              style={{ background: coverGradient }}
            />
          )}

          <div
            className={[
              "mx-auto w-full px-14 pt-10 pb-20 transition-[max-width]",
              meta.width === "wide" ? "max-w-4xl" : "max-w-2xl",
            ].join(" ")}
            style={{ fontFamily: FONT_STACK[meta.font] }}
          >
            {/* Header quick controls (Add Icon / Add Cover on hover, Craft/Notion style) */}
            <div className="group/header flex flex-col gap-2 mb-6">
              <div className="flex items-center gap-2 h-6 opacity-0 group-hover/header:opacity-100 transition-opacity">
                {!meta.icon && (
                  <button
                    type="button"
                    onClick={() => updateNoteMeta(note.id, { icon: "📖" })}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs text-text-muted hover:text-text-primary hover:bg-surface-2 cursor-pointer"
                  >
                    <Smile size={12} />
                    Add icon
                  </button>
                )}
                {!meta.cover && (
                  <button
                    type="button"
                    onClick={() => updateNoteMeta(note.id, { cover: "sky" })}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs text-text-muted hover:text-text-primary hover:bg-surface-2 cursor-pointer"
                  >
                    <ImageIcon size={12} />
                    Add cover
                  </button>
                )}
              </div>

              {/* Icon + Document Title */}
              <div className="flex items-start gap-3">
                {meta.icon && (
                  <button
                    type="button"
                    title="Change icon in Style panel"
                    onClick={() => setInspectorOpen(true)}
                    className="text-4xl leading-none mt-0.5 select-none hover:scale-105 transition-transform cursor-pointer"
                  >
                    {meta.icon}
                  </button>
                )}
                <input
                  type="text"
                  value={note.title}
                  onChange={(e) => void updateNote(note.id, { title: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      focusFirstBlockRef.current?.();
                    }
                  }}
                  placeholder="Untitled"
                  className="w-full text-[34px] font-bold tracking-tight text-text-primary bg-transparent outline-none placeholder:text-text-muted/40 leading-tight"
                />
              </div>

              {/* Subtle document metadata line */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted pt-1">
                <span>
                  Updated{" "}
                  {new Date(note.updated_at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                <span>·</span>
                <span>
                  {wordCount} {wordCount === 1 ? "word" : "words"}
                </span>
                {meta.tags.length > 0 && (
                  <>
                    <span>·</span>
                    <div className="flex items-center gap-1">
                      {meta.tags.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded-md bg-surface-0 border border-border-gray-1 text-[11px]"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Block-based Craft editor */}
            <NoteBlockEditor
              noteId={note.id}
              blocks={blocks}
              onOpenSubPage={onOpenNote}
              registerFocusFirst={(fn) => {
                focusFirstBlockRef.current = fn;
              }}
              externalInsertRef={externalInsertRef}
            />
          </div>
        </div>
      </div>

      {/* Collapsible Craft right inspector */}
      {inspectorOpen && (
        <NoteInspector
          note={note}
          meta={meta}
          blocks={blocks}
          onInsertBlock={(type) => externalInsertRef.current?.(type)}
          onJumpToBlock={handleJumpToBlock}
        />
      )}
    </div>
  );
}
