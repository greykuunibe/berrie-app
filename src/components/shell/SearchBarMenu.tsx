import { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { VerseCard } from "@components/primitives";
import { RecentItemsList, SearchMenuItem, SearchResultsSkeleton } from "@components/search";
import { buildNotePreview, formatRelativeTime } from "@/lib/note-templates";
import { useBibleChapterPreviews } from "@/hooks/useBibleChapterPreviews";
import type { VerseSearchResult } from "@/lib/search.service";
import type { RecentItem } from "@/stores/recent.store";
import type { Book, Note, NoteBlock } from "@/types";

interface SearchBarMenuProps {
  open: boolean;
  menuId: string;
  resultIdPrefix: string;
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
  position: { top: number; left: number; width: number };
  query: string;
  recentItems: RecentItem[];
  books: Book[];
  notes: Note[];
  matchingBooks: Book[];
  matchingNotes: Note[];
  blocksByNote: Record<string, NoteBlock[]>;
  notePreviewsById: Record<string, string>;
  isLoadingBooks: boolean;
  isSearching: boolean;
  isDebouncing: boolean;
  results: VerseSearchResult[];
  activeTranslation: string;
  onSelectRecent: (item: RecentItem) => void;
  onSelectBook: (book: Book) => void;
  onSelectNote: (note: Note) => void;
  onSelectVerse: (result: VerseSearchResult) => void;
}

export function SearchBarMenu({
  open,
  menuId,
  resultIdPrefix,
  activeIndex,
  onActiveIndexChange,
  position,
  query,
  recentItems,
  books,
  notes,
  matchingBooks,
  matchingNotes,
  blocksByNote,
  notePreviewsById,
  isLoadingBooks,
  isSearching,
  isDebouncing,
  results,
  activeTranslation,
  onSelectRecent,
  onSelectBook,
  onSelectNote,
  onSelectVerse,
}: SearchBarMenuProps) {
  const menuListRef = useRef<HTMLDivElement>(null);
  const previewBookIds = useMemo(() => {
    if (!open) return [];
    const ids = query.trim()
      ? matchingBooks.map((book) => book.id)
      : recentItems
          .filter((item) => item.type === "book")
          .map((item) => Number(item.id))
          .filter(Number.isFinite);
    return [...new Set(ids)];
  }, [open, query, matchingBooks, recentItems]);
  const chapterPreviews = useBibleChapterPreviews(previewBookIds);

  useEffect(() => {
    if (activeIndex < 0) return;
    const activeItem = document.getElementById(`${resultIdPrefix}-${activeIndex}`);
    if (activeItem && menuListRef.current?.contains(activeItem)) {
      activeItem.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, resultIdPrefix]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="search-menu"
          data-search-menu=""
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.1, ease: [0.16, 1, 0.3, 1] } }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          style={{ position: "fixed", top: position.top, left: position.left, width: position.width, zIndex: 9999 }}
          className="flex min-h-40 max-h-[min(50dvh,550px)] flex-col overflow-hidden rounded-xl border border-border-gray-1 bg-surface-1 p-2 element-box-shadow"
        >
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-none">
            <div
              ref={menuListRef}
              id={menuId}
              role="listbox"
              aria-label={query.trim() ? "Search results" : "Recently opened"}
            >
              {!query.trim() && recentItems.length > 0 && (
                <div role="group" aria-label="Recently opened">
                  <RecentItemsList
                    items={recentItems}
                    books={books}
                    notes={notes}
                    chapterPreviewsByBookId={chapterPreviews}
                    onSelect={onSelectRecent}
                    resultIdPrefix={resultIdPrefix}
                    activeIndex={activeIndex}
                    onActiveIndexChange={onActiveIndexChange}
                  />
                </div>
              )}

              {query.trim() && matchingBooks.length > 0 && (
                <div role="group" aria-label="Bible">
                  <h3 aria-hidden="true" className="p-2 text-xs font-semibold text-text-muted">Bible</h3>
                  {matchingBooks.map((book, index) => {
                    const resultIndex = index;
                    return (
                      <SearchMenuItem
                        key={book.id}
                        type="bible"
                        title={book.name}
                        abbreviation={book.abbreviation}
                        bookOrder={book.book_order}
                        preview={chapterPreviews[book.id]}
                        id={`${resultIdPrefix}-${resultIndex}`}
                        isActive={activeIndex === resultIndex}
                        ariaLabel={`Open ${book.name}`}
                        onMouseEnter={() => onActiveIndexChange(resultIndex)}
                        onClick={() => onSelectBook(book)}
                      />
                    );
                  })}
                </div>
              )}

              {query.trim() && matchingNotes.length > 0 && (
                <div role="group" aria-label="Notes">
                  <h3 aria-hidden="true" className="p-2 text-xs font-medium text-text-muted">Notes</h3>
                  {matchingNotes.map((note, index) => {
                    const resultIndex = matchingBooks.length + index;
                    return (
                      <SearchMenuItem
                        key={note.id}
                        type="note"
                        title={note.title.trim() || "Untitled"}
                        subtitle={`Updated ${formatRelativeTime(note.updated_at)}`}
                        preview={
                          (blocksByNote[note.id]
                            ? buildNotePreview(blocksByNote[note.id])
                            : "") || notePreviewsById[note.id] || ""
                        }
                        id={`${resultIdPrefix}-${resultIndex}`}
                        isActive={activeIndex === resultIndex}
                        ariaLabel={`Open note ${note.title || "Untitled"}`}
                        onMouseEnter={() => onActiveIndexChange(resultIndex)}
                        onClick={() => onSelectNote(note)}
                      />
                    );
                  })}
                </div>
              )}

              {!isSearching && !isDebouncing && results.length > 0 && (
                <div role="group" aria-label="Verses">
                  <h3 aria-hidden="true" className="p-2 text-xs font-semibold text-text-muted">Verses</h3>
                  {results.map((result, index) => {
                    const resultIndex = matchingBooks.length + matchingNotes.length + index;
                    const isActive = activeIndex === resultIndex;
                    return (
                      <div
                        key={result.verse_id}
                        id={`${resultIdPrefix}-${resultIndex}`}
                        role="option"
                        aria-selected={isActive}
                        className={`cursor-pointer rounded-xl ${isActive ? "bg-surface-2" : ""}`}
                        onMouseEnter={() => onActiveIndexChange(resultIndex)}
                        onClick={() => onSelectVerse(result)}
                      >
                        <VerseCard
                          reference={`${result.book_name} ${result.chapter_num}:${result.verse_num}`}
                          translation={activeTranslation}
                          text={result.text}
                          fullWidth
                          className="my-1 cursor-pointer"
                          onReferenceClick={() => onSelectVerse(result)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {(isSearching || isDebouncing || (query.trim() && isLoadingBooks && books.length === 0)) && (
              <SearchResultsSkeleton rows={3} />
            )}

            {!isSearching &&
              !isDebouncing &&
              !isLoadingBooks &&
              !results.length &&
              !matchingNotes.length &&
              !matchingBooks.length &&
              query.trim() && (
                <div className="py-6 text-center text-sm text-text-muted">
                  No results for "{query}"
                </div>
              )}
          </div>

        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
