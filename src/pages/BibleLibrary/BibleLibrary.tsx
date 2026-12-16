import { useCallback, useMemo, useState } from "react";
import {
  ButtonTrigger,
  ConnectionError,
  EmptyState,
  FeatureCover,
  FeatureCoverGrid,
  Menu,
  MenuItem,
  ToggleGroup,
} from "@components/primitives";
import { Bible } from "@Icons";
import {
  AppPageHeader,
  GalleryViewTransition,
  type AppPageView,
} from "@components/shell";
import { useBibleChapterPreviews } from "@/hooks/useBibleChapterPreviews";
import { useBibleBootstrap } from "@/hooks/useBible";
import { useBibleStore } from "@/stores/bible.store";
import { useUIStore } from "@/stores/ui.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useRecentStore } from "@/stores/recent.store";
import { useNotesStore } from "@/stores/notes.store";
import { toast } from "@/lib/toast";
import { BibleFeatureContextMenu } from "@/components/bible/BibleFeatureContextMenu";
import type { Book, BookCategory, Testament } from "@/types";

const OT_CATEGORIES: Array<{ label: string; value: BookCategory }> = [
  { label: "Law", value: "Law" },
  { label: "History", value: "History" },
  { label: "Poetry & Wisdom", value: "Poetry & Wisdom" },
  { label: "Major Prophets", value: "Major Prophets" },
  { label: "Minor Prophets", value: "Minor Prophets" },
];

const NT_CATEGORIES: Array<{ label: string; value: BookCategory }> = [
  { label: "Gospels", value: "Gospels" },
  { label: "Acts", value: "Acts" },
  { label: "Pauline Epistles", value: "Pauline Epistles" },
  { label: "General Epistles", value: "General Epistles" },
  { label: "Prophecy", value: "Prophecy" },
];

const TESTAMENTS: Array<{ label: string; value: Testament }> = [
  { label: "Old Testament", value: "OT" },
  { label: "New Testament", value: "NT" },
];

// ── BibleLibrary ──────────────────────────────────────────────────────────────

export function BibleLibrary() {
  useBibleBootstrap();

  const books = useBibleStore((s) => s.books);
  const isLoadingBooks = useBibleStore((s) => s.isLoadingBooks);
  const booksError = useBibleStore((s) => s.booksError);
  const loadBooks = useBibleStore((s) => s.loadBooks);
  const selectBook = useBibleStore((s) => s.selectBook);
  const loadChapters = useBibleStore((s) => s.loadChapters);

  const openTab = useTabsStore((s) => s.openTab);
  const addRecent = useRecentStore((s) => s.addRecent);
  const createNote = useNotesStore((s) => s.createNote);
  const selectNote = useNotesStore((s) => s.selectNote);

  const testament = useUIStore((s) => s.bibleLibraryTestament);
  const activeCategory = useUIStore((s) => s.bibleLibraryCategory);
  const favoriteBookIds = useUIStore((s) => s.favoriteBookIds);
  const setTestament = useUIStore((s) => s.setBibleLibraryTestament);
  const setActiveCategory = useUIStore((s) => s.setBibleLibraryCategory);

  const [testamentMenuOpen, setTestamentMenuOpen] = useState(false);
  const [view, setView] = useState<AppPageView>("grid");

  const categories = testament === "OT" ? OT_CATEGORIES : NT_CATEGORIES;

  const pillOptions = useMemo(
    () => [
      { label: "All", value: "all" },
      ...categories.map((category) => ({
        label: category.label,
        value: category.value,
      })),
    ],
    [categories],
  );

  const filtered = useMemo(
    () =>
      books.filter((book) => {
        const matchesTestament = book.testament === testament;
        const matchesCategory =
          !activeCategory || book.category === activeCategory;
        return matchesTestament && matchesCategory;
      }),
    [books, testament, activeCategory],
  );
  const chapterPreviews = useBibleChapterPreviews(filtered.map((book) => book.id));

  const currentTestamentLabel =
    TESTAMENTS.find((item) => item.value === testament)?.label ?? "Old Testament";

  function handleTestamentChange(value: Testament) {
    setTestament(value);
    setActiveCategory(
      value === "OT" ? OT_CATEGORIES[0].value : NT_CATEGORIES[0].value,
    );
    setTestamentMenuOpen(false);
  }

  const handleOpenBook = useCallback(
    (book: Book) => {
      selectBook(book);
      void loadChapters(book.id);
      addRecent({
        id: String(book.id),
        type: "book",
        label: book.name,
        params: { bookId: String(book.id) },
      });
      openTab({
        type: "reader",
        label: book.name,
        params: { bookId: String(book.id) },
      });
    },
    [addRecent, loadChapters, openTab, selectBook],
  );

  const handleCreateBookNote = useCallback(
    async (book: Book) => {
      const created = await createNote(`${book.name} Study`);
      if (created) {
        selectNote(created);
        openTab({
          type: "notes-list",
          label: "Notes",
          params: { noteId: created.id },
        });
        toast.success(`Created "${created.title}"`);
      }
    },
    [createNote, openTab, selectNote],
  );

  return (
    <div className="relative w-full">
      <AppPageHeader
        title="Books"
        view={view}
        onViewChange={setView}
        viewAfterControls
        controls={
          <>
            <div className="min-w-0 max-w-full overflow-hidden">
              <ToggleGroup
                variant="toggle"
                maxVisibleOptions={2}
                value={activeCategory ?? "all"}
                onChange={(value) =>
                  setActiveCategory(value === "all" ? null : (value as BookCategory))
                }
                options={pillOptions}
              />
            </div>

            <div className="relative shrink-0">
              {testamentMenuOpen && (
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setTestamentMenuOpen(false)}
                />
              )}
              <ButtonTrigger
                open={testamentMenuOpen}
                onClick={() => setTestamentMenuOpen((value) => !value)}
              >
                {currentTestamentLabel}
              </ButtonTrigger>
              {testamentMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+4px)] z-50">
                  <Menu>
                    {TESTAMENTS.map((item) => (
                      <MenuItem
                        key={item.value}
                        label={item.label}
                        selected={testament === item.value}
                        onClick={() => handleTestamentChange(item.value)}
                      />
                    ))}
                  </Menu>
                </div>
              )}
            </div>
          </>
        }
      />

      {/* Book grid or list */}
      <div className="pb-16">
        {booksError ? (
          <div className="flex items-center justify-center py-32">
            <ConnectionError onRetry={loadBooks} />
          </div>
        ) : isLoadingBooks ? null : filtered.length === 0 ? (
          <div className="flex items-center justify-center py-32">
            <EmptyState
              icon={Bible}
              title="No books here"
              description="No books found for this category"
            />
          </div>
        ) : (
          <GalleryViewTransition view={view}>
            {view === "grid" ? (
              <FeatureCoverGrid>
                {filtered.map((book) => (
                  <FeatureCover
                    key={book.id}
                    type="bible"
                    size="md"
                    fluid
                    title={book.name}
                    abbreviation={book.abbreviation}
                    bookOrder={book.book_order}
                    preview={chapterPreviews[book.id]}
                    isFavorite={favoriteBookIds.includes(book.id)}
                    onClick={() => handleOpenBook(book)}
                    contextMenu={(close) => (
                      <BibleFeatureContextMenu
                        book={book}
                        close={close}
                        onOpenBook={() => handleOpenBook(book)}
                        onCreateStudyNote={() => void handleCreateBookNote(book)}
                      />
                    )}
                  />
                ))}
              </FeatureCoverGrid>
            ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[784px]">
              <div className="grid grid-cols-[minmax(240px,1fr)_160px_220px_100px] gap-4 border-b border-border-gray-1 px-3 pb-2 text-xs font-medium text-text-muted">
                <span>Name</span>
                <span>Testament</span>
                <span>Category</span>
                <span>Chapters</span>
              </div>
              <ul className="flex flex-col">
                {filtered.map((book) => (
                  <li key={book.id}>
                    <div className="grid grid-cols-[minmax(240px,1fr)_160px_220px_100px] items-center gap-4 border-b border-border-gray-1 px-3 py-2 transition-colors hover:bg-surface-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <FeatureCover
                          type="bible"
                          size="xxs"
                          title={book.name}
                          abbreviation={book.abbreviation}
                          bookOrder={book.book_order}
                          preview={chapterPreviews[book.id]}
                          isFavorite={favoriteBookIds.includes(book.id)}
                          onClick={() => handleOpenBook(book)}
                          contextMenu={(close) => (
                            <BibleFeatureContextMenu
                              book={book}
                              close={close}
                              onOpenBook={() => handleOpenBook(book)}
                              onCreateStudyNote={() => void handleCreateBookNote(book)}
                            />
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => handleOpenBook(book)}
                          className="truncate text-left text-sm font-medium text-text-primary hover:underline focus-visible:outline-none focus-visible:underline"
                        >
                          {book.name}
                        </button>
                      </div>
                      <span className="text-sm text-text-muted">
                        {book.testament === "OT" ? "Old Testament" : "New Testament"}
                      </span>
                      <span className="text-sm text-text-muted">{book.category}</span>
                      <span className="text-sm text-text-muted">{book.chapter_count}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
            )}
          </GalleryViewTransition>
        )}
      </div>
    </div>
  );
}
