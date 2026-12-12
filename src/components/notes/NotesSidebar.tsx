import { useState, useMemo } from "react";
import {
  FileText,
  Star,
  Calendar,
  Trash2,
  FolderPlus,
  Folder,
  Plus,
  Search,
  Sparkles,
  Hash,
  MoreHorizontal,
  X,
} from "lucide-react";
import { Button } from "@components/primitives";
import { useNotesStore } from "@/stores/notes.store";
import { NOTE_TEMPLATES, FOLDER_COLORS } from "@/lib/note-templates";
import type { Note } from "@/types";

export type NotesFilterView =
  | { kind: "all" }
  | { kind: "daily" }
  | { kind: "starred" }
  | { kind: "trash" }
  | { kind: "folder"; folderId: string }
  | { kind: "tag"; tag: string };

interface NotesSidebarProps {
  activeView: NotesFilterView;
  onSelectView: (view: NotesFilterView) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onCreateNote: (templateId?: string) => void;
  onOpenDailyNote: () => void;
  onSelectNote: (note: Note) => void;
  activeNoteId: string | null;
}

export function NotesSidebar({
  activeView,
  onSelectView,
  searchQuery,
  onSearchChange,
  onCreateNote,
  onOpenDailyNote,
  onSelectNote,
  activeNoteId,
}: NotesSidebarProps) {
  const notes = useNotesStore((s) => s.notes);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const folders = useNotesStore((s) => s.folders);
  const createFolder = useNotesStore((s) => s.createFolder);
  const renameFolder = useNotesStore((s) => s.renameFolder);
  const deleteFolder = useNotesStore((s) => s.deleteFolder);

  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderColor, setNewFolderColor] = useState(FOLDER_COLORS[0]);
  const [folderMenuId, setFolderMenuId] = useState<string | null>(null);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");

  const activeNotes = useMemo(
    () => notes.filter((n) => !n.is_deleted && !metaByNote[n.id]?.parentNoteId),
    [notes, metaByNote],
  );
  const trashedCount = useMemo(() => notes.filter((n) => n.is_deleted).length, [notes]);
  const starredCount = useMemo(
    () => activeNotes.filter((n) => metaByNote[n.id]?.isStarred).length,
    [activeNotes, metaByNote],
  );
  const dailyCount = useMemo(
    () => activeNotes.filter((n) => metaByNote[n.id]?.isDailyNote).length,
    [activeNotes, metaByNote],
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of activeNotes) {
      for (const t of metaByNote[n.id]?.tags ?? []) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [activeNotes, metaByNote]);

  const recentNotes = useMemo(() => activeNotes.slice(0, 6), [activeNotes]);

  function handleAddFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) {
      setAddingFolder(false);
      return;
    }
    const created = createFolder(newFolderName.trim(), newFolderColor);
    setNewFolderName("");
    setAddingFolder(false);
    onSelectView({ kind: "folder", folderId: created.id });
  }

  function handleCommitRename(id: string) {
    if (renameText.trim()) renameFolder(id, renameText.trim());
    setRenamingFolderId(null);
  }

  const navBtn = (selected: boolean) =>
    [
      "flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-sm transition-colors cursor-pointer select-none",
      selected
        ? "bg-surface-1 text-text-primary font-medium element-box-shadow border border-border-gray-1"
        : "text-text-muted hover:bg-surface-2 hover:text-text-primary border border-transparent",
    ].join(" ");

  return (
    <aside className="flex flex-col w-64 shrink-0 h-full bg-surface-0 px-2.5 py-3 gap-3 overflow-hidden select-none">
      {/* New Note + Templates row */}
      <div className="relative flex items-center gap-1.5">
        <Button
          variant="brand"
          size="sm"
          icon={Plus}
          isFullWidth
          onClick={() => onCreateNote("blank")}
          className="rounded-xl!"
        >
          New Note
        </Button>
        <button
          type="button"
          title="Create from template"
          onClick={() => setTemplateMenuOpen((v) => !v)}
          className="flex items-center justify-center h-9 w-9 shrink-0 rounded-xl bg-surface-1 border border-border-gray-1 text-text-muted hover:text-text-primary hover:bg-surface-2 element-box-shadow transition-colors cursor-pointer"
        >
          <Sparkles size={15} />
        </button>

        {templateMenuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setTemplateMenuOpen(false)} />
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 bg-surface-1 border border-border-gray-1 card-shadow rounded-xl p-1.5 flex flex-col gap-0.5">
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Templates
              </p>
              {NOTE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setTemplateMenuOpen(false);
                    onCreateNote(tpl.id);
                  }}
                  className="flex items-start gap-2.5 w-full px-2 py-2 rounded-lg text-left hover:bg-surface-2 transition-colors cursor-pointer"
                >
                  <span className="text-base leading-none mt-0.5">{tpl.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-text-primary truncate">{tpl.name}</p>
                    <p className="text-[11px] text-text-muted truncate">{tpl.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Quick filter search */}
      <div className="relative flex items-center">
        <Search size={14} className="absolute left-2.5 text-text-muted pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter notes…"
          className="w-full h-8 pl-8 pr-7 rounded-lg bg-surface-1 border border-border-gray-1 text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-border-brand transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="absolute right-2 text-text-muted hover:text-text-primary cursor-pointer"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Scrollable navigation */}
      <div className="flex-1 overflow-y-auto scrollbar-none flex flex-col gap-5 pr-0.5">
        {/* Core Craft views */}
        <nav className="flex flex-col gap-0.5">
          <button
            type="button"
            className={navBtn(activeView.kind === "all")}
            onClick={() => onSelectView({ kind: "all" })}
          >
            <span className="flex items-center gap-2">
              <FileText size={15} />
              All Docs
            </span>
            <span className="text-xs text-text-muted">{activeNotes.length}</span>
          </button>

          <button
            type="button"
            className={navBtn(activeView.kind === "daily")}
            onClick={onOpenDailyNote}
          >
            <span className="flex items-center gap-2">
              <Calendar size={15} />
              Daily Notes
            </span>
            <span className="text-xs text-text-muted">{dailyCount}</span>
          </button>

          <button
            type="button"
            className={navBtn(activeView.kind === "starred")}
            onClick={() => onSelectView({ kind: "starred" })}
          >
            <span className="flex items-center gap-2">
              <Star size={15} />
              Starred
            </span>
            {starredCount > 0 && <span className="text-xs text-text-muted">{starredCount}</span>}
          </button>

          <button
            type="button"
            className={navBtn(activeView.kind === "trash")}
            onClick={() => onSelectView({ kind: "trash" })}
          >
            <span className="flex items-center gap-2">
              <Trash2 size={15} />
              Trash
            </span>
            {trashedCount > 0 && <span className="text-xs text-text-muted">{trashedCount}</span>}
          </button>
        </nav>

        {/* Folders */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between px-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Folders
            </span>
            <button
              type="button"
              title="New folder"
              onClick={() => {
                setAddingFolder((v) => !v);
                setNewFolderColor(FOLDER_COLORS[folders.length % FOLDER_COLORS.length]);
              }}
              className="p-0.5 rounded text-text-muted hover:text-text-primary hover:bg-surface-2 transition-colors cursor-pointer"
            >
              <FolderPlus size={14} />
            </button>
          </div>

          {addingFolder && (
            <form
              onSubmit={handleAddFolder}
              className="flex flex-col gap-1.5 p-2 rounded-xl bg-surface-1 border border-border-gray-1 element-box-shadow"
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name"
                autoFocus
                className="w-full text-xs text-text-primary bg-transparent outline-none placeholder:text-text-muted"
                onKeyDown={(e) => {
                  if (e.key === "Escape") setAddingFolder(false);
                }}
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  {FOLDER_COLORS.slice(0, 6).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewFolderColor(c)}
                      className="w-3.5 h-3.5 rounded-full cursor-pointer transition-transform hover:scale-110"
                      style={{
                        backgroundColor: c,
                        outline: newFolderColor === c ? "2px solid var(--color-border-brand)" : undefined,
                        outlineOffset: 1,
                      }}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="text-[11px] font-medium text-text-brand hover:underline cursor-pointer"
                >
                  Add
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-col gap-0.5">
            {folders.map((folder) => {
              const count = activeNotes.filter(
                (n) => metaByNote[n.id]?.folderId === folder.id,
              ).length;
              const isSelected = activeView.kind === "folder" && activeView.folderId === folder.id;

              if (renamingFolderId === folder.id) {
                return (
                  <form
                    key={folder.id}
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleCommitRename(folder.id);
                    }}
                    className="px-2 py-1 rounded-lg bg-surface-1 border border-border-brand"
                  >
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      onBlur={() => handleCommitRename(folder.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setRenamingFolderId(null);
                      }}
                      autoFocus
                      className="w-full text-xs text-text-primary bg-transparent outline-none"
                    />
                  </form>
                );
              }

              return (
                <div key={folder.id} className="relative group">
                  <button
                    type="button"
                    className={navBtn(isSelected)}
                    onClick={() => onSelectView({ kind: "folder", folderId: folder.id })}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Folder size={15} style={{ color: folder.color }} className="shrink-0" />
                      <span className="truncate">{folder.name}</span>
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      <span className="text-xs text-text-muted group-hover:hidden">{count}</span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setFolderMenuId(folderMenuId === folder.id ? null : folder.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.stopPropagation();
                            setFolderMenuId(folderMenuId === folder.id ? null : folder.id);
                          }
                        }}
                        className="hidden group-hover:flex p-0.5 rounded hover:bg-surface-3 text-text-muted"
                      >
                        <MoreHorizontal size={13} />
                      </span>
                    </span>
                  </button>

                  {folderMenuId === folder.id && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setFolderMenuId(null)} />
                      <div className="absolute right-1 top-full mt-1 z-50 w-36 bg-surface-1 border border-border-gray-1 card-shadow rounded-xl p-1 flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setFolderMenuId(null);
                            setRenameText(folder.name);
                            setRenamingFolderId(folder.id);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-text-primary hover:bg-surface-2 cursor-pointer"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFolderMenuId(null);
                            if (isSelected) onSelectView({ kind: "all" });
                            deleteFolder(folder.id);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-danger hover:bg-danger-surface cursor-pointer"
                        >
                          Delete folder
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Tags */}
        {allTags.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="px-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Tags
            </span>
            <div className="flex flex-wrap gap-1 px-1.5">
              {allTags.map(([tag, count]) => {
                const isSelected = activeView.kind === "tag" && activeView.tag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSelectView({ kind: "tag", tag })}
                    className={[
                      "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs transition-colors cursor-pointer",
                      isSelected
                        ? "bg-brand text-text-inverted font-medium"
                        : "bg-surface-1 border border-border-gray-1 text-text-muted hover:text-text-primary hover:bg-surface-2",
                    ].join(" ")}
                  >
                    <Hash size={10} />
                    {tag}
                    <span className="opacity-70 ml-0.5 text-[10px]">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent documents for instant switching */}
        {recentNotes.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="px-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Recent
            </span>
            <div className="flex flex-col gap-0.5">
              {recentNotes.map((note) => {
                const meta = metaByNote[note.id];
                const isActive = note.id === activeNoteId;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onSelectNote(note)}
                    className={[
                      "flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors cursor-pointer",
                      isActive
                        ? "bg-surface-1 text-text-primary font-medium element-box-shadow border border-border-gray-1"
                        : "text-text-muted hover:bg-surface-2 hover:text-text-primary border border-transparent",
                    ].join(" ")}
                  >
                    <span className="shrink-0 text-sm leading-none">
                      {meta?.icon || "📄"}
                    </span>
                    <span className="truncate flex-1">{note.title || "Untitled"}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
