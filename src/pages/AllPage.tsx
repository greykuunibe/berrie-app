import { useEffect, useMemo, useState } from "react";
import { Button, FeatureCover } from "@components/primitives";
import { BibleFeatureContextMenu } from "@components/bible/BibleFeatureContextMenu";
import { NoteFeatureContextMenu } from "@components/notes/NoteFeatureContextMenu";
import { NoteRenameDialog } from "@components/notes/NoteRenameDialog";
import { Grid, UnorderedList } from "@Icons";
import { useBibleBootstrap } from "@/hooks/useBible";
import { useBibleChapterPreviews } from "@/hooks/useBibleChapterPreviews";
import { useBibleStore } from "@/stores/bible.store";
import { useNotesStore } from "@/stores/notes.store";
import { useRecentStore } from "@/stores/recent.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useUIStore } from "@/stores/ui.store";
import { buildNotePreview, formatRelativeTime } from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import { getNoteBackdropBg } from "@components/notes/NoteFeatureContextMenu";
import type { RecentItem } from "@/stores/recent.store";
import type { Book, Note } from "@/types";

function formatRelativeTimestamp(value?: string | number): string {
  if (value === undefined || value === null) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return formatRelativeTime(date.toISOString());
}

export function AllPage() {
  useBibleBootstrap();
  const [view, setView] = useState<"grid" | "list">("grid");

  const books = useBibleStore((s) => s.books);
  const selectBook = useBibleStore((s) => s.selectBook);
  const loadChapters = useBibleStore((s) => s.loadChapters);
  const recents = useRecentStore((s) => s.items);
  const addRecent = useRecentStore((s) => s.addRecent);
  const notes = useNotesStore((s) => s.notes);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const notePreviewsById = useNotesStore((s) => s.notePreviewsById);
  const loadNotes = useNotesStore((s) => s.loadNotes);
  const loadNotePreviews = useNotesStore((s) => s.loadNotePreviews);
  const loadBlocks = useNotesStore((s) => s.loadBlocks);
  const selectNote = useNotesStore((s) => s.selectNote);
  const createNote = useNotesStore((s) => s.createNote);
  const favoriteBookIds = useUIStore((s) => s.favoriteBookIds);
  const bookCoverColors = useUIStore((s) => s.bookCoverColors);
  const openTab = useTabsStore((s) => s.openTab);
  const [renamingNote, setRenamingNote] = useState<Note | null>(null);

  const recentItems = useMemo(
    () =>
      recents.filter(
        (item) =>
          item.type === "book" ||
          notes.some((note) => note.id === item.id && !note.is_deleted),
      ),
    [recents, notes],
  );
  const recentNoteIds = useMemo(
    () => recentItems.filter((item) => item.type === "note").map((item) => item.id),
    [recentItems],
  );
  const recentBookIds = useMemo(
    () => recentItems
      .filter((item) => item.type === "book")
      .map((item) => Number(item.id))
      .filter(Number.isFinite),
    [recentItems],
  );
  const chapterPreviews = useBibleChapterPreviews(recentBookIds);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  useEffect(() => {
    if (recentNoteIds.length > 0) void loadNotePreviews(recentNoteIds);
  }, [loadNotePreviews, recentNoteIds]);

  function handleOpenRecent(item: RecentItem) {
    if (item.type === "book") {
      const book = books.find((candidate) => String(candidate.id) === item.id);
      if (book) {
        selectBook(book);
        void loadChapters(book.id);
      }
      addRecent({
        id: item.id,
        type: item.type,
        label: item.label,
        params: item.params,
      });
      openTab({ type: "reader", label: item.label, params: item.params });
      return;
    }

    const note = notes.find((candidate) => candidate.id === item.id && !candidate.is_deleted);
    if (!note) return;
    selectNote(note);
    void loadBlocks(note.id);
    openTab({ type: "notes-list", label: "Notes", params: { noteId: note.id } });
  }

  function getPreview(noteId: string) {
    return (
      (blocksByNote[noteId]
        ? buildNotePreview(blocksByNote[noteId])
        : "") ||
      notePreviewsById[noteId] ||
      ""
    );
  }

  async function handleCreateBookNote(book: Book) {
    const created = await createNote(`${book.name} Study`);
    if (!created) return;
    selectNote(created);
    openTab({ type: "notes-list", label: "Notes", params: { noteId: created.id } });
    toast.success(`Created "${created.title}"`);
  }

  return (
    <div className="w-full">
      <div className="mx-auto">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-[28px] font-medium leading-9 tracking-tight text-text-primary">
            Recently Opened
          </h1>
          <div
            role="group"
            aria-label="Recently opened view"
            className="flex items-center gap-0.5 rounded-full bg-surface-2 p-1"
          >
            <Button
              variant={view === "grid" ? "primary" : "ghost"}
              size="sm"
              icon={Grid}
              iconButton
              iconSize={16}
              iconColor={view === "grid" ? "primary" : "muted"}
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              onClick={() => setView("grid")}
            />
            <Button
              variant={view === "list" ? "primary" : "ghost"}
              size="sm"
              icon={UnorderedList}
              iconButton
              iconSize={16}
              iconColor={view === "list" ? "primary" : "muted"}
              aria-label="List view"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            />
          </div>
        </div>
        {recentItems.length > 0 ? (
          view === "grid" ? (
            <div className="mt-6 grid w-full max-w-[1346px] grid-cols-[repeat(auto-fill,250px)] gap-6 pb-20">
              {recentItems.map((item) => {
                if (item.type === "book") {
                  const book = books.find((candidate) => String(candidate.id) === item.id);
                  return (
                    <FeatureCover
                      key={`book:${item.id}`}
                      type="bible"
                      size="md"
                      title={book?.name ?? item.label}
                      abbreviation={book?.abbreviation}
                      bookOrder={book?.book_order ?? Number(item.id)}
                      preview={book ? chapterPreviews[book.id] : undefined}
                      surfaceColor={book ? bookCoverColors[book.id] : undefined}
                      isFavorite={book ? favoriteBookIds.includes(book.id) : false}
                      onClick={() => handleOpenRecent(item)}
                      contextMenu={book ? (close) => (
                        <BibleFeatureContextMenu
                          book={book}
                          close={close}
                          onOpenBook={() => handleOpenRecent(item)}
                          onCreateStudyNote={() => void handleCreateBookNote(book)}
                        />
                      ) : undefined}
                    />
                  );
                }

                const note = notes.find((candidate) => candidate.id === item.id && !candidate.is_deleted);
                if (!note) return null;
                return (
                  <FeatureCover
                    key={`note:${item.id}`}
                    type="note"
                    size="md"
                    title={note.title.trim() || "Untitled"}
                    subtitle={`Updated ${formatRelativeTime(note.updated_at)}`}
                    preview={getPreview(note.id)}
                    surfaceColor={getNoteBackdropBg(metaByNote[note.id]?.backdrop)}
                    isFavorite={Boolean(metaByNote[note.id]?.isStarred)}
                    onClick={() => handleOpenRecent(item)}
                    contextMenu={(close) => (
                      <NoteFeatureContextMenu
                        note={note}
                        close={close}
                        onRename={() => setRenamingNote(note)}
                      />
                    )}
                  />
                );
              })}
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto pb-20">
              <div className="min-w-[690px]">
                <div className="grid grid-cols-[minmax(240px,1fr)_repeat(3,150px)] gap-4 border-b border-border-gray-1 px-3 pb-2 text-xs font-medium text-text-muted">
                  <span>Name</span>
                  <span>Last Viewed</span>
                  <span>Last Updated</span>
                  <span>Created</span>
                </div>
                <ul className="flex flex-col">
                  {recentItems.map((item) => {
                    const book = item.type === "book"
                      ? books.find((candidate) => String(candidate.id) === item.id)
                      : null;
                    const note = item.type === "note"
                      ? notes.find((candidate) => candidate.id === item.id && !candidate.is_deleted)
                      : null;
                    if (item.type === "note" && !note) return null;

                    const title = item.type === "book"
                      ? book?.name ?? item.label
                      : note?.title.trim() || "Untitled";

                    return (
                      <li key={`${item.type}:${item.id}`}>
                        <button
                          type="button"
                          aria-label={`Open ${title}`}
                          onClick={() => handleOpenRecent(item)}
                          className="grid w-full grid-cols-[minmax(240px,1fr)_repeat(3,150px)] items-center gap-4 border-b border-border-gray-1 px-3 py-2 text-left transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-brand"
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <FeatureCover
                              type={item.type === "book" ? "bible" : "note"}
                              size="xxs"
                              title={title}
                              abbreviation={book?.abbreviation}
                              bookOrder={book?.book_order ?? (item.type === "book" ? Number(item.id) : undefined)}
                              subtitle={note ? `Updated ${formatRelativeTime(note.updated_at)}` : undefined}
                              preview={book ? chapterPreviews[book.id] : note ? getPreview(note.id) : undefined}
                              surfaceColor={book ? bookCoverColors[book.id] : note ? getNoteBackdropBg(metaByNote[note.id]?.backdrop) : undefined}
                              isFavorite={book ? favoriteBookIds.includes(book.id) : note ? Boolean(metaByNote[note.id]?.isStarred) : false}
                              contextMenu={book ? (close) => (
                                <BibleFeatureContextMenu
                                  book={book}
                                  close={close}
                                  onOpenBook={() => handleOpenRecent(item)}
                                  onCreateStudyNote={() => void handleCreateBookNote(book)}
                                />
                              ) : note ? (close) => (
                                <NoteFeatureContextMenu
                                  note={note}
                                  close={close}
                                  onRename={() => setRenamingNote(note)}
                                />
                              ) : undefined}
                            />
                            <span className="truncate text-sm font-medium text-text-primary">
                              {title}
                            </span>
                          </span>
                          <span className="text-sm text-text-muted">
                            {formatRelativeTimestamp(item.openedAt)}
                          </span>
                          <span className="text-sm text-text-muted">
                            {note ? formatRelativeTimestamp(note.updated_at) : "—"}
                          </span>
                          <span className="text-sm text-text-muted">
                            {note ? formatRelativeTimestamp(note.created_at) : "—"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )
        ) : (
          <p className="mt-6 text-sm text-text-muted">
            Books and notes you open will appear here.
          </p>
        )}
      </div>
      <NoteRenameDialog
        note={renamingNote}
        onClose={() => setRenamingNote(null)}
      />
    </div>
  );
}
