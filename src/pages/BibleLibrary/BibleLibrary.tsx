import { useCallback, useMemo, useState } from "react";
import {
  ButtonTrigger,
  ConnectionError,
  ContextMenuPortal,
  EmptyState,
  FeatureCover,
  Menu,
  MenuDivider,
  MenuItem,
  ToggleGroup,
} from "@components/primitives";
import {
  AddNote,
  Bible,
  Color,
  Copy,
  Favorite,
  OpenPanel,
} from "@Icons";
import { useBibleBootstrap } from "@/hooks/useBible";
import { useBibleStore } from "@/stores/bible.store";
import { useUIStore } from "@/stores/ui.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useRecentStore } from "@/stores/recent.store";
import { useNotesStore } from "@/stores/notes.store";
import { toast } from "@/lib/toast";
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

const BOOK_COLOR_SWATCHES: Array<{
  id: string | null;
  label: string;
  bg: string | undefined;
  swatch: string;
  border: string;
}> = [
  { id: null, label: "Default", bg: undefined, swatch: "#F5F5F4", border: "#D6D4D0" },
  { id: "#FEF9EE", label: "Cream", bg: "#FEF9EE", swatch: "#FEF3C7", border: "#E5CF47" },
  { id: "#EFF6FF", label: "Sky", bg: "#EFF6FF", swatch: "#DBEAFE", border: "#93C5FD" },
  { id: "#F0FDF4", label: "Sage", bg: "#F0FDF4", swatch: "#DCFCE7", border: "#86EFAC" },
  { id: "#FFF1F2", label: "Rose", bg: "#FFF1F2", swatch: "#FFE4E6", border: "#FDA4AF" },
];

// ── BibleLibrary ──────────────────────────────────────────────────────────────

export function BibleLibrary() {
  useBibleBootstrap();

  const books = useBibleStore((s) => s.books);
  const isLoadingBooks = useBibleStore((s) => s.isLoadingBooks);
  const error = useBibleStore((s) => s.error);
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
  const bookCoverColors = useUIStore((s) => s.bookCoverColors);
  const setTestament = useUIStore((s) => s.setBibleLibraryTestament);
  const setActiveCategory = useUIStore((s) => s.setBibleLibraryCategory);
  const toggleFavoriteBook = useUIStore((s) => s.toggleFavoriteBook);
  const setBookCoverColor = useUIStore((s) => s.setBookCoverColor);

  const [testamentMenuOpen, setTestamentMenuOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{
    book: Book;
    x: number;
    y: number;
  } | null>(null);
  const [showColorRow, setShowColorRow] = useState(false);

  const closeCtxMenu = useCallback(() => {
    setCtxMenu(null);
    setShowColorRow(false);
  }, []);

  const categories = testament === "OT" ? OT_CATEGORIES : NT_CATEGORIES;

  const pillOptions = useMemo(
    () => [
      { label: "All", value: "all" },
      ...categories.map((c) => ({ label: c.label, value: c.value })),
    ],
    [categories],
  );

  const filtered = useMemo(
    () =>
      books.filter((b) => {
        const matchesTestament = b.testament === testament;
        const matchesCategory = !activeCategory || b.category === activeCategory;
        return matchesTestament && matchesCategory;
      }),
    [books, testament, activeCategory],
  );

  const currentTestamentLabel =
    TESTAMENTS.find((t) => t.value === testament)?.label ?? "Old Testament";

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
      closeCtxMenu();
    },
    [closeCtxMenu, createNote, openTab, selectNote],
  );

  const activeBook = ctxMenu?.book ?? null;
  const activeBookFavorited = activeBook
    ? favoriteBookIds.includes(activeBook.id)
    : false;

  return (
    <div className="relative py-16 px-24 h-full overflow-y-auto">
      {/* Title row */}
      <h2 className="text-2xl font-medium text-text-primary leading-none">
        Books
      </h2>

      {/* Category pills + testament selector */}
      <div className="z-10 flex items-center justify-between gap-4 py-8">
        <ToggleGroup
          variant="toggle"
          value={activeCategory ?? "all"}
          onChange={(v) =>
            setActiveCategory(v === "all" ? null : (v as BookCategory))
          }
          options={pillOptions}
        />

        {/* Testament selector */}
        <div className="relative shrink-0">
          {testamentMenuOpen && (
            <div
              className="fixed inset-0 z-40"
              onClick={() => setTestamentMenuOpen(false)}
            />
          )}
          <ButtonTrigger
            open={testamentMenuOpen}
            onClick={() => setTestamentMenuOpen((v) => !v)}
          >
            {currentTestamentLabel}
          </ButtonTrigger>
          {testamentMenuOpen && (
            <div className="absolute right-0 top-[calc(100%+4px)] z-50">
              <Menu>
                {TESTAMENTS.map((t) => (
                  <MenuItem
                    key={t.value}
                    label={t.label}
                    selected={testament === t.value}
                    onClick={() => handleTestamentChange(t.value)}
                  />
                ))}
              </Menu>
            </div>
          )}
        </div>
      </div>

      {/* Book grid */}
      <div className="pb-16">
        {error ? (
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
          <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(max(140px,calc((100%-48px)/5)),1fr))]">
            {filtered.map((book) => (
              <FeatureCover
                key={book.id}
                type="bible"
                size="lg"
                title={book.name}
                abbreviation={book.abbreviation}
                surfaceColor={bookCoverColors[book.id] ?? "var(--color-surface-1)"}
                isFavorite={favoriteBookIds.includes(book.id)}
                onClick={() => handleOpenBook(book)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowColorRow(false);
                  setCtxMenu({ book, x: e.clientX, y: e.clientY });
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Right-click ContextMenu for Bible FeatureCover cards */}
      <ContextMenuPortal
        open={Boolean(ctxMenu && activeBook)}
        position={{ x: ctxMenu?.x ?? 0, y: ctxMenu?.y ?? 0 }}
        onClose={closeCtxMenu}
      >
        {activeBook && (
          <>
            <MenuItem
              icon={OpenPanel}
              label="Open book"
              onClick={() => {
                handleOpenBook(activeBook);
                closeCtxMenu();
              }}
            />
            <MenuItem
              icon={Color}
              label="Color"
              variant={showColorRow ? "hovered" : "ghost"}
              onClick={() => setShowColorRow((v) => !v)}
            />
            {showColorRow && (
              <div className="flex items-center justify-between gap-1.5 w-full px-1 py-1">
                {BOOK_COLOR_SWATCHES.map((swatch) => {
                  const selected =
                    (bookCoverColors[activeBook.id] ?? null) === swatch.id;
                  return (
                    <button
                      key={swatch.label}
                      type="button"
                      title={swatch.label}
                      aria-label={`Set cover color ${swatch.label}`}
                      onClick={() => {
                        setBookCoverColor(activeBook.id, swatch.id);
                        closeCtxMenu();
                      }}
                      className="w-6 h-6 rounded-full cursor-pointer transition-transform hover:scale-110"
                      style={{
                        backgroundColor: swatch.swatch,
                        border: `1.5px solid ${swatch.border}`,
                        outline: selected
                          ? "2px solid var(--color-border-brand)"
                          : undefined,
                        outlineOffset: selected ? 1 : undefined,
                      }}
                    />
                  );
                })}
              </div>
            )}
            <MenuItem
              icon={Favorite}
              label={
                activeBookFavorited ? "Remove favorite" : "Add to favorites"
              }
              onClick={() => {
                toggleFavoriteBook(activeBook.id);
                toast.success(
                  activeBookFavorited
                    ? `Removed ${activeBook.name} from favorites`
                    : `Added ${activeBook.name} to favorites`,
                );
                closeCtxMenu();
              }}
            />
            <MenuItem
              icon={AddNote}
              label="Create study note"
              onClick={() => void handleCreateBookNote(activeBook)}
            />
            <MenuDivider />
            <MenuItem
              icon={Copy}
              label="Copy book title"
              onClick={() => {
                navigator.clipboard
                  .writeText(activeBook.name)
                  .then(() => toast.success(`Copied "${activeBook.name}"`))
                  .catch(() => toast.error("Failed to copy"));
                closeCtxMenu();
              }}
            />
          </>
        )}
      </ContextMenuPortal>
    </div>
  );
}
