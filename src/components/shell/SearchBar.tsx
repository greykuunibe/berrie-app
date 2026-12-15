import { useCallback, useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { FeatureCover, Input, VerseCard } from "@components/primitives";
import { Search } from "@Icons";
import { RecentItemsList, SearchResultsSkeleton } from "@components/search";
import { useSearchStore } from "@/stores/search.store";
import { useBibleStore } from "@/stores/bible.store";
import { useNotesStore } from "@/stores/notes.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useRecentStore } from "@/stores/recent.store";
import { buildNotePreview, extractBlockPlainText, formatRelativeTime } from "@/lib/note-templates";
import type { VerseSearchResult } from "@/lib/search.service";
import type { RecentItem } from "@/stores/recent.store";
import type { Book, Note as NoteModel } from "@/types";

interface SearchBarProps {
  className?: string;
  placeholder?: string;
  centerPlaceholder?: boolean;
}

export function SearchBar({
  className,
  placeholder = "Search",
  centerPlaceholder = false,
}: SearchBarProps) {
  const [open, setOpen]       = useState(false);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 0 });
  const wrapperRef  = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const query        = useSearchStore((s) => s.query);
  const results      = useSearchStore((s) => s.results);
  const isSearching  = useSearchStore((s) => s.isSearching);
  const activeTranslation = useSearchStore((s) => s.activeTranslation);
  const search       = useSearchStore((s) => s.search);
  const setQuery     = useSearchStore((s) => s.setQuery);
  const clearResults = useSearchStore((s) => s.clearResults);
  const books        = useBibleStore((s) => s.books);
  const loadBooks    = useBibleStore((s) => s.loadBooks);
  const isLoadingBooks = useBibleStore((s) => s.isLoadingBooks);
  const openTab      = useTabsStore((s) => s.openTab);
  const recents      = useRecentStore((s) => s.items);
  const addRecent    = useRecentStore((s) => s.addRecent);
  const notes        = useNotesStore((s) => s.notes);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const notePreviewsById = useNotesStore((s) => s.notePreviewsById);
  const loadNotePreviews = useNotesStore((s) => s.loadNotePreviews);
  const selectNote   = useNotesStore((s) => s.selectNote);

  const recentItems = useMemo(
    () =>
      recents
        .filter(
          (item) =>
            item.type === "book" ||
            notes.some((note) => note.id === item.id && !note.is_deleted),
        )
        .slice(0, 6),
    [recents, notes],
  );

  const matchingNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return notes
      .filter((n) => {
        if (n.is_deleted) return false;
        if (n.title.toLowerCase().includes(q)) return true;
        return (blocksByNote[n.id] ?? []).some((b) =>
          extractBlockPlainText(b).toLowerCase().includes(q),
        );
      })
      .slice(0, 5);
  }, [query, notes, blocksByNote]);

  const matchingBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return books
      .filter((book) =>
        `${book.name} ${book.abbreviation}`.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [query, books]);

  useEffect(() => {
    if (open && books.length === 0) void loadBooks();
  }, [open, books.length, loadBooks]);

  useEffect(() => {
    if (open && matchingNotes.length > 0) {
      void loadNotePreviews(matchingNotes.map((note) => note.id));
    }
  }, [open, matchingNotes, loadNotePreviews]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function openMenu() {
    if (open) return;
    if (wrapperRef.current) {
      const r = wrapperRef.current.getBoundingClientRect();
      setMenuPos({ top: r.bottom + 4, left: r.left, width: r.width });
    }
    setOpen(true);
    requestAnimationFrame(() => wrapperRef.current?.querySelector("input")?.focus());
  }

  const closeMenu = useCallback(() => {
    setOpen(false);
    setIsDebouncing(false);
    setQuery("");
    clearResults();
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, [setQuery, clearResults]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!val.trim()) {
      setIsDebouncing(false);
      clearResults();
      return;
    }
    setIsDebouncing(true);
    debounceRef.current = setTimeout(() => {
      setIsDebouncing(false);
      const abbr = useBibleStore.getState().activeTranslation?.abbreviation;
      void search(val, abbr);
    }, 300);
  }

  function handleSelectResult(result: VerseSearchResult) {
    localStorage.setItem(`berrie-pos-${result.book_id}`, String(result.chapter_num));
    addRecent({
      id: String(result.book_id),
      type: "book",
      label: result.book_name,
      params: { bookId: String(result.book_id) },
    });
    openTab({ type: "reader", label: result.book_name, params: { bookId: String(result.book_id) } });
    closeMenu();
  }

  function handleSelectBook(book: Book) {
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
    closeMenu();
  }

  function handleOpenRecent(item: RecentItem) {
    if (item.type === "book") {
      addRecent({
        id: item.id,
        type: item.type,
        label: item.label,
        params: item.params,
      });
      openTab({ type: "reader", label: item.label, params: item.params });
    } else {
      const note = notes.find((n) => n.id === item.id && !n.is_deleted);
      if (!note) {
        closeMenu();
        return;
      }
      selectNote(note);
      openTab({
        type: "notes-list",
        label: "Notes",
        params: { noteId: item.id },
      });
    }
    closeMenu();
  }

  function handleSelectNote(note: NoteModel) {
    const activeNote = useNotesStore
      .getState()
      .notes.find((candidate) => candidate.id === note.id && !candidate.is_deleted);
    if (!activeNote) {
      closeMenu();
      return;
    }
    selectNote(activeNote);
    openTab({ type: "notes-list", label: "Notes", params: {} });
    closeMenu();
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    if (matchingBooks[0]) {
      event.preventDefault();
      handleSelectBook(matchingBooks[0]);
      return;
    }
    if (matchingNotes[0]) {
      event.preventDefault();
      handleSelectNote(matchingNotes[0]);
      return;
    }
    if (!isSearching && !isDebouncing && results[0]) {
      event.preventDefault();
      handleSelectResult(results[0]);
    }
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") closeMenu(); }
    function onDown(e: MouseEvent) {
      const t = e.target as HTMLElement;
      if (wrapperRef.current?.contains(t)) return;
      if (t.closest("[data-search-menu]")) return;
      closeMenu();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open, closeMenu]);

  return (
    <div ref={wrapperRef} className={`${className ?? ""} ${!open ? "cursor-pointer" : ""}`.trim()} onClick={openMenu}>
      <Input
        icon={Search}
        placeholder={placeholder}
        value={query}
        onChange={handleChange}
        onKeyDown={handleInputKeyDown}
        className={[
          !open && "cursor-pointer",
          centerPlaceholder && "!pr-8 placeholder:text-center",
        ]
          .filter(Boolean)
          .join(" ")}
        readOnly={!open}
      />

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="search-menu"
              data-search-menu=""
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.1, ease: [0.16, 1, 0.3, 1] } }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              style={{ position: "fixed", top: menuPos.top, left: menuPos.left, width: menuPos.width, zIndex: 9999 }}
              className="flex min-h-[280px] max-h-[min(70vh,520px)] flex-col overflow-hidden rounded-xl border border-border-gray-1 bg-surface-1 py-1 element-box-shadow"
            >
              <div className="min-h-0 flex-1 overflow-y-auto scrollbar-none">
              {/* ── Recently opened Bible books and notes ── */}
              {!query.trim() && (
                recentItems.length > 0 ? (
                  <RecentItemsList
                    items={recentItems}
                    books={books}
                    notes={notes}
                    onSelect={handleOpenRecent}
                  />
                ) : null
              )}

              {/* ── Matching Bible books ── */}
              {query.trim() && matchingBooks.length > 0 && (
                <>
                  <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Bible</h3>
                  {matchingBooks.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      aria-label={`Open ${book.name}`}
                      className="flex min-h-20.5 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                      onClick={(e) => { e.stopPropagation(); handleSelectBook(book); }}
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

              {/* ── Matching Notes ── */}
              {query.trim() && matchingNotes.length > 0 && (
                <>
                  <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Notes</h3>
                  {matchingNotes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      aria-label={`Open note ${n.title || "Untitled"}`}
                      className="flex min-h-20.5 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                      onClick={(e) => { e.stopPropagation(); handleSelectNote(n); }}
                    >
                      <FeatureCover
                        type="note"
                        size="xxs"
                        title={n.title.trim() || "Untitled"}
                        subtitle={`Updated ${formatRelativeTime(n.updated_at)}`}
                        preview={
                          (blocksByNote[n.id]
                            ? buildNotePreview(blocksByNote[n.id])
                            : "") || notePreviewsById[n.id] || ""
                        }
                      />
                      <span className="min-w-0 truncate text-sm text-text-primary">{n.title || "Untitled"}</span>
                    </button>
                  ))}
                </>
              )}

              {/* ── Search results ── */}
              {(isSearching || isDebouncing || (query.trim() && isLoadingBooks && books.length === 0)) && (
                <SearchResultsSkeleton rows={3} />
              )}

              {!isSearching && !isDebouncing && results.length > 0 && (
                <>
                  <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Verses</h3>
                  {results.map((r) => (
                    <VerseCard
                      key={r.verse_id}
                      reference={`${r.book_name} ${r.chapter_num}:${r.verse_num}`}
                      translation={activeTranslation}
                      text={r.text}
                      fullWidth
                      className="my-1"
                      onReferenceClick={() => handleSelectResult(r)}
                    />
                  ))}
                </>
              )}

              {!isSearching && !isDebouncing && !isLoadingBooks && !results.length && !matchingNotes.length && !matchingBooks.length && query.trim() && (
                <div className="py-6 text-center text-sm text-text-muted">
                  No results for "{query}"
                </div>
              )}
              </div>
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border-gray-1 px-3 py-2 text-xs text-text-muted">
                <span>Press Enter</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
