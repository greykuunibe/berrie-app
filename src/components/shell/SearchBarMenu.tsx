import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { FeatureCover, VerseCard } from "@components/primitives";
import { RecentItemsList, SearchResultsSkeleton } from "@components/search";
import { buildNotePreview, formatRelativeTime } from "@/lib/note-templates";
import type { VerseSearchResult } from "@/lib/search.service";
import type { RecentItem } from "@/stores/recent.store";
import type { Book, Note, NoteBlock } from "@/types";

interface SearchBarMenuProps {
  open: boolean;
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
          className="flex min-h-20 max-h-[min(50dvh,550px)] flex-col overflow-hidden rounded-xl border border-border-gray-1 bg-surface-1 p-2 element-box-shadow"
        >
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-none">
            {!query.trim() && recentItems.length > 0 && (
              <RecentItemsList
                items={recentItems}
                books={books}
                notes={notes}
                onSelect={onSelectRecent}
              />
            )}

            {query.trim() && matchingBooks.length > 0 && (
              <>
                <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Bible</h3>
                {matchingBooks.map((book) => (
                  <button
                    key={book.id}
                    type="button"
                    aria-label={`Open ${book.name}`}
                    className="flex min-h-20.5 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                    onClick={() => onSelectBook(book)}
                  >
                    <FeatureCover
                      type="bible"
                      size="xxs"
                      title={book.name}
                      abbreviation={book.abbreviation}
                    />
                    <span className="min-w-0 truncate text-sm text-text-primary">{book.name}</span>
                  </button>
                ))}
              </>
            )}

            {query.trim() && matchingNotes.length > 0 && (
              <>
                <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Notes</h3>
                {matchingNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    aria-label={`Open note ${note.title || "Untitled"}`}
                    className="flex min-h-20.5 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                    onClick={() => onSelectNote(note)}
                  >
                    <FeatureCover
                      type="note"
                      size="xxs"
                      title={note.title.trim() || "Untitled"}
                      subtitle={`Updated ${formatRelativeTime(note.updated_at)}`}
                      preview={
                        (blocksByNote[note.id]
                          ? buildNotePreview(blocksByNote[note.id])
                          : "") || notePreviewsById[note.id] || ""
                      }
                    />
                    <span className="min-w-0 truncate text-sm text-text-primary">
                      {note.title || "Untitled"}
                    </span>
                  </button>
                ))}
              </>
            )}

            {(isSearching || isDebouncing || (query.trim() && isLoadingBooks && books.length === 0)) && (
              <SearchResultsSkeleton rows={3} />
            )}

            {!isSearching && !isDebouncing && results.length > 0 && (
              <>
                <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Verses</h3>
                {results.map((result) => (
                  <VerseCard
                    key={result.verse_id}
                    reference={`${result.book_name} ${result.chapter_num}:${result.verse_num}`}
                    translation={activeTranslation}
                    text={result.text}
                    fullWidth
                    className="my-1"
                    onReferenceClick={() => onSelectVerse(result)}
                  />
                ))}
              </>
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

          {query.trim() && (
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border-gray-1 px-3 py-2 text-xs text-text-muted">
              <span>Press Enter</span>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
