import { useMemo, useState } from "react";
import {
  LayoutGrid,
  List,
  Star,
  MoreHorizontal,
  Copy,
  Trash2,
  RotateCcw,
  Download,
  FolderInput,
  Plus,
  PanelLeft,
  Calendar,
} from "lucide-react";
import { Button, EmptyState } from "@components/primitives";
import { Notes as NotesIcon } from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import {
  COVER_PRESETS,
  NOTE_TEMPLATES,
  exportNoteToMarkdown,
  extractBlockPlainText,
} from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type { Note } from "@/types";
import type { NotesFilterView } from "./NotesSidebar";

type SortMode = "updated" | "created" | "title";

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

interface NotesGalleryProps {
  activeView: NotesFilterView;
  searchQuery: string;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenNote: (note: Note) => void;
  onCreateNote: (templateId?: string) => void;
  onOpenDailyNote: () => void;
}

export function NotesGallery({
  activeView,
  searchQuery,
  sidebarOpen,
  onToggleSidebar,
  onOpenNote,
  onCreateNote,
  onOpenDailyNote,
}: NotesGalleryProps) {
  const notes = useNotesStore((s) => s.notes);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const folders = useNotesStore((s) => s.folders);
  const updateNoteMeta = useNotesStore((s) => s.updateNoteMeta);
  const duplicateNote = useNotesStore((s) => s.duplicateNote);
  const deleteNote = useNotesStore((s) => s.deleteNote);
  const restoreNote = useNotesStore((s) => s.restoreNote);
  const permanentlyDeleteNote = useNotesStore((s) => s.permanentlyDeleteNote);
  const emptyTrash = useNotesStore((s) => s.emptyTrash);

  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState<SortMode>("updated");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [folderSubmenuId, setFolderSubmenuId] = useState<string | null>(null);

  const viewTitle = useMemo(() => {
    switch (activeView.kind) {
      case "all":
        return "All Documents";
      case "daily":
        return "Daily Notes";
      case "starred":
        return "Starred";
      case "trash":
        return "Trash";
      case "tag":
        return `#${activeView.tag}`;
      case "folder":
        return folders.find((f) => f.id === activeView.folderId)?.name ?? "Folder";
    }
  }, [activeView, folders]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = notes.filter((note) => {
      const meta = metaByNote[note.id];
      // Sub-pages live inside their parent Craft document, not top-level gallery
      if (meta?.parentNoteId) return false;

      if (activeView.kind === "trash") {
        if (!note.is_deleted) return false;
      } else {
        if (note.is_deleted) return false;
        if (activeView.kind === "starred" && !meta?.isStarred) return false;
        if (activeView.kind === "daily" && !meta?.isDailyNote) return false;
        if (activeView.kind === "folder" && meta?.folderId !== activeView.folderId) return false;
        if (activeView.kind === "tag" && !(meta?.tags ?? []).includes(activeView.tag)) return false;
      }

      if (!q) return true;
      if (note.title.toLowerCase().includes(q)) return true;
      if ((meta?.tags ?? []).some((t) => t.toLowerCase().includes(q))) return true;
      const blocks = blocksByNote[note.id] ?? [];
      return blocks.some((b) => extractBlockPlainText(b).toLowerCase().includes(q));
    });

    return [...list].sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "created") {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [notes, metaByNote, blocksByNote, activeView, searchQuery, sortBy]);

  function handleExportMarkdown(note: Note) {
    const blocks = blocksByNote[note.id] ?? [];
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
    <div className="flex flex-col flex-1 min-w-0 h-full bg-surface-1 border border-border-gray-1 rounded-3xl card-shadow overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-border-gray-1 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-pointer"
          >
            <PanelLeft size={17} />
          </button>
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-xl font-semibold text-text-primary truncate">{viewTitle}</h1>
            <span className="text-xs font-medium text-text-muted">
              {filteredNotes.length} {filteredNotes.length === 1 ? "doc" : "docs"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeView.kind === "trash" && filteredNotes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                void emptyTrash();
                toast.info("Trash emptied");
              }}
              className="px-3 py-1.5 rounded-full text-xs font-medium text-danger bg-danger-surface hover:opacity-85 transition-opacity cursor-pointer"
            >
              Empty Trash
            </button>
          )}

          {activeView.kind === "daily" && (
            <Button variant="brand" size="sm" icon={Calendar} onClick={onOpenDailyNote}>
              Today&apos;s Note
            </Button>
          )}

          {/* Sort selector */}
          <select
            aria-label="Sort notes"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="h-8 px-2.5 rounded-lg bg-surface-0 border border-border-gray-1 text-xs font-medium text-text-primary outline-none focus:border-border-brand cursor-pointer"
          >
            <option value="updated">Last Edited</option>
            <option value="created">Date Created</option>
            <option value="title">Title A–Z</option>
          </select>

          {/* View toggle */}
          <div className="flex items-center p-0.5 rounded-lg bg-surface-2">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setLayout("grid")}
              className={[
                "p-1.5 rounded-md transition-colors cursor-pointer",
                layout === "grid"
                  ? "bg-surface-1 text-text-primary element-box-shadow"
                  : "text-text-muted hover:text-text-primary",
              ].join(" ")}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setLayout("list")}
              className={[
                "p-1.5 rounded-md transition-colors cursor-pointer",
                layout === "list"
                  ? "bg-surface-1 text-text-primary element-box-shadow"
                  : "text-text-muted hover:text-text-primary",
              ].join(" ")}
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-8 py-6 flex flex-col gap-8">
        {/* Quick-start Craft template strip */}
        {activeView.kind !== "trash" && !searchQuery && (
          <section className="flex flex-col gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Start Writing
            </span>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {NOTE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onCreateNote(tpl.id)}
                  className="group flex items-center gap-3 p-3 rounded-2xl bg-surface-0/70 hover:bg-surface-1 border border-border-gray-1 hover:border-border-gray-2 element-box-shadow text-left transition-all cursor-pointer"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 border border-border-gray-1"
                    style={{
                      background: tpl.cover
                        ? COVER_PRESETS[tpl.cover].gradient
                        : "var(--color-surface-1)",
                    }}
                  >
                    {tpl.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text-primary truncate group-hover:text-text-brand transition-colors">
                      {tpl.name}
                    </p>
                    <p className="text-[11px] text-text-muted truncate">{tpl.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Documents grid / list */}
        {filteredNotes.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-12">
            <EmptyState
              icon={NotesIcon}
              title={
                activeView.kind === "trash"
                  ? "Trash is empty"
                  : searchQuery
                  ? `No notes matching "${searchQuery}"`
                  : "No documents yet"
              }
              action={
                activeView.kind !== "trash"
                  ? { label: "Create a note", onClick: () => onCreateNote("blank") }
                  : undefined
              }
            />
          </div>
        ) : layout === "grid" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 pb-10">
            {filteredNotes.map((note) => {
              const meta = metaByNote[note.id];
              const blocks = blocksByNote[note.id] ?? [];
              const previewLines = blocks
                .map((b) => extractBlockPlainText(b))
                .filter(Boolean)
                .slice(0, 3);
              const folder = meta?.folderId
                ? folders.find((f) => f.id === meta.folderId)
                : undefined;
              const coverGrad = meta?.cover ? COVER_PRESETS[meta.cover]?.gradient : undefined;

              return (
                <div
                  key={note.id}
                  onClick={() => {
                    if (activeView.kind !== "trash") onOpenNote(note);
                  }}
                  className={[
                    "group relative flex flex-col rounded-2xl bg-surface-1 border border-border-gray-1 element-box-shadow hover:border-border-gray-2 transition-all overflow-visible",
                    activeView.kind !== "trash" ? "cursor-pointer hover:-translate-y-0.5" : "",
                  ].join(" ")}
                >
                  {/* Soft Craft card cover strip */}
                  <div
                    className="h-20 rounded-t-2xl px-4 pt-3 flex items-start justify-between border-b border-border-gray-0"
                    style={{
                      background: coverGrad ?? "linear-gradient(180deg, #fafaf9 0%, #ffffff 100%)",
                    }}
                  >
                    <span className="text-2xl leading-none select-none">
                      {meta?.icon || "📄"}
                    </span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {activeView.kind !== "trash" && (
                        <button
                          type="button"
                          title={meta?.isStarred ? "Unstar" : "Star"}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateNoteMeta(note.id, { isStarred: !meta?.isStarred });
                          }}
                          className="p-1.5 rounded-lg bg-surface-1/90 border border-border-gray-1 text-text-muted hover:text-text-primary cursor-pointer"
                        >
                          <Star
                            size={13}
                            className={meta?.isStarred ? "fill-amber-400 text-amber-500" : ""}
                          />
                        </button>
                      )}
                      <button
                        type="button"
                        title="More actions"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFolderSubmenuId(null);
                          setOpenMenuId(openMenuId === note.id ? null : note.id);
                        }}
                        className="p-1.5 rounded-lg bg-surface-1/90 border border-border-gray-1 text-text-muted hover:text-text-primary cursor-pointer"
                      >
                        <MoreHorizontal size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Card body preview */}
                  <div className="flex flex-col flex-1 p-4 gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-text-primary line-clamp-1">
                        {note.title || "Untitled"}
                      </h3>
                      {meta?.isStarred && (
                        <Star size={12} className="shrink-0 fill-amber-400 text-amber-500 mt-0.5" />
                      )}
                    </div>

                    <div className="flex-1 min-h-12">
                      {previewLines.length > 0 ? (
                        <p className="text-xs text-text-muted leading-relaxed line-clamp-3">
                          {previewLines.join(" · ")}
                        </p>
                      ) : (
                        <p className="text-xs text-text-muted/60 italic">Empty document</p>
                      )}
                    </div>

                    {/* Footer meta */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-gray-0 text-[11px] text-text-muted">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {folder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-surface-0 truncate max-w-28">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: folder.color }}
                            />
                            <span className="truncate">{folder.name}</span>
                          </span>
                        )}
                        {!folder && (meta?.tags?.[0] ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-surface-0 truncate">
                            #{meta.tags[0]}
                          </span>
                        ) : null)}
                      </div>
                      <span className="shrink-0">{relativeTime(note.updated_at)}</span>
                    </div>
                  </div>

                  {/* Card context menu */}
                  {openMenuId === note.id && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId(null);
                          setFolderSubmenuId(null);
                        }}
                      />
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute right-3 top-11 z-50 w-44 bg-surface-1 border border-border-gray-1 card-shadow rounded-xl p-1 flex flex-col gap-0.5"
                      >
                        {activeView.kind === "trash" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void restoreNote(note.id);
                                toast.success("Note restored");
                              }}
                              className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                            >
                              <RotateCcw size={13} />
                              Restore
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void permanentlyDeleteNote(note.id);
                                toast.info("Deleted permanently");
                              }}
                              className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-xs text-danger hover:bg-danger-surface cursor-pointer"
                            >
                              <Trash2 size={13} />
                              Delete forever
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void duplicateNote(note.id);
                                toast.success("Note duplicated");
                              }}
                              className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                            >
                              <Copy size={13} />
                              Duplicate
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setFolderSubmenuId(folderSubmenuId === note.id ? null : note.id)
                              }
                              className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                            >
                              <FolderInput size={13} />
                              Move to folder
                            </button>
                            {folderSubmenuId === note.id && (
                              <div className="pl-3 py-0.5 flex flex-col gap-0.5 border-l border-border-gray-1 ml-2.5 my-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateNoteMeta(note.id, { folderId: null });
                                    setOpenMenuId(null);
                                  }}
                                  className="text-left px-2 py-1 rounded text-[11px] text-text-muted hover:bg-surface-2 hover:text-text-primary cursor-pointer"
                                >
                                  No folder
                                </button>
                                {folders.map((f) => (
                                  <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => {
                                      updateNoteMeta(note.id, { folderId: f.id });
                                      setOpenMenuId(null);
                                    }}
                                    className="flex items-center gap-1.5 text-left px-2 py-1 rounded text-[11px] text-text-primary hover:bg-surface-2 cursor-pointer"
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full"
                                      style={{ backgroundColor: f.color }}
                                    />
                                    <span className="truncate">{f.name}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                handleExportMarkdown(note);
                              }}
                              className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                            >
                              <Download size={13} />
                              Export Markdown
                            </button>
                            <div className="my-0.5 border-t border-border-gray-1" />
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void deleteNote(note.id);
                                toast.info("Moved to Trash");
                              }}
                              className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-xs text-danger hover:bg-danger-surface cursor-pointer"
                            >
                              <Trash2 size={13} />
                              Move to Trash
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}

            {/* Quick "+" card at end of grid */}
            {activeView.kind !== "trash" && (
              <button
                type="button"
                onClick={() => onCreateNote("blank")}
                className="flex flex-col items-center justify-center gap-2 min-h-48 rounded-2xl border border-dashed border-border-gray-2 text-text-muted hover:text-text-brand hover:border-border-brand hover:bg-surface-0/50 transition-colors cursor-pointer"
              >
                <Plus size={20} />
                <span className="text-xs font-medium">New Document</span>
              </button>
            )}
          </div>
        ) : (
          /* List view */
          <div className="flex flex-col divide-y divide-border-gray-0 border border-border-gray-1 rounded-2xl overflow-hidden bg-surface-1">
            {filteredNotes.map((note) => {
              const meta = metaByNote[note.id];
              const blocks = blocksByNote[note.id] ?? [];
              const snippet = blocks.map(extractBlockPlainText).filter(Boolean)[0] ?? "";
              const folder = meta?.folderId
                ? folders.find((f) => f.id === meta.folderId)
                : undefined;

              return (
                <div
                  key={note.id}
                  onClick={() => {
                    if (activeView.kind !== "trash") onOpenNote(note);
                  }}
                  className="group flex items-center justify-between gap-4 px-4 py-3 hover:bg-surface-0 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="text-lg leading-none shrink-0">{meta?.icon || "📄"}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-text-primary truncate">
                          {note.title || "Untitled"}
                        </span>
                        {meta?.isStarred && (
                          <Star size={12} className="fill-amber-400 text-amber-500 shrink-0" />
                        )}
                        {folder && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-2 text-[11px] text-text-muted shrink-0">
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: folder.color }}
                            />
                            {folder.name}
                          </span>
                        )}
                      </div>
                      {snippet && (
                        <p className="text-xs text-text-muted truncate mt-0.5">{snippet}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-text-muted">{relativeTime(note.updated_at)}</span>
                    {activeView.kind === "trash" ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void restoreNote(note.id);
                            toast.success("Restored");
                          }}
                          className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-2 cursor-pointer"
                          title="Restore"
                        >
                          <RotateCcw size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void permanentlyDeleteNote(note.id);
                          }}
                          className="p-1.5 rounded-lg text-danger hover:bg-danger-surface cursor-pointer"
                          title="Delete permanently"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void deleteNote(note.id);
                          toast.info("Moved to Trash");
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-text-muted hover:text-danger hover:bg-danger-surface transition-all cursor-pointer"
                        title="Move to Trash"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
