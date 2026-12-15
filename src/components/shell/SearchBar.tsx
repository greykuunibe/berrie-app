import { useCallback, useState, useRef, useEffect, useMemo, useId } from "react";
import { useSearchStore } from "@/stores/search.store";
import { useBibleStore } from "@/stores/bible.store";
import { useNotesStore } from "@/stores/notes.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useRecentStore } from "@/stores/recent.store";
import { extractBlockPlainText } from "@/lib/note-templates";
import type { VerseSearchResult } from "@/lib/search.service";
import type { RecentItem } from "@/stores/recent.store";
import type { Book, Note as NoteModel } from "@/types";
import { SearchBarInput } from "./SearchBarInput";
import { SearchBarMenu } from "./SearchBarMenu";

interface SearchBarProps {
  className?: string;
  placeholder?: string;
  centerPlaceholder?: boolean;
}

type SearchMenuSelection =
  | { type: "recent"; item: RecentItem }
  | { type: "book"; item: Book }
  | { type: "note"; item: NoteModel }
  | { type: "verse"; item: VerseSearchResult };

export function SearchBar({
  className,
  placeholder = "Search",
  centerPlaceholder = false,
}: SearchBarProps) {
  const [open, setOpen]       = useState(false);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 0 });
  const searchId = useId();
  const menuId = `${searchId}-results`;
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

  const selectableItems = useMemo<SearchMenuSelection[]>(() => {
    if (!query.trim()) {
      return recentItems.map((item) => ({ type: "recent", item }));
    }

    return [
      ...matchingBooks.map((item) => ({ type: "book" as const, item })),
      ...matchingNotes.map((item) => ({ type: "note" as const, item })),
      ...(!isSearching && !isDebouncing
        ? results.map((item) => ({ type: "verse" as const, item }))
        : []),
    ];
  }, [query, recentItems, matchingBooks, matchingNotes, isSearching, isDebouncing, results]);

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
    setActiveIndex(-1);
    setOpen(true);
    requestAnimationFrame(() => wrapperRef.current?.querySelector("input")?.focus());
  }

  const closeMenu = useCallback(() => {
    setOpen(false);
    setIsDebouncing(false);
    setActiveIndex(-1);
    setQuery("");
    clearResults();
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, [setQuery, clearResults]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setActiveIndex(-1);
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

  function selectMenuItem(selection: SearchMenuSelection) {
    switch (selection.type) {
      case "recent":
        handleOpenRecent(selection.item);
        break;
      case "book":
        handleSelectBook(selection.item);
        break;
      case "note":
        handleSelectNote(selection.item);
        break;
      case "verse":
        handleSelectResult(selection.item);
        break;
    }
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (selectableItems.length === 0) return;
      event.preventDefault();
      setActiveIndex((current) => {
        if (event.key === "ArrowDown") {
          return current < 0 ? 0 : (current + 1) % selectableItems.length;
        }
        return current < 0
          ? selectableItems.length - 1
          : (current - 1 + selectableItems.length) % selectableItems.length;
      });
      return;
    }

    if (event.key === "Enter") {
      const selection = selectableItems[activeIndex] ?? selectableItems[0];
      if (selection) {
        event.preventDefault();
        selectMenuItem(selection);
      }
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
    <>
      <SearchBarInput
        ref={wrapperRef}
        className={className}
        placeholder={placeholder}
        centerPlaceholder={centerPlaceholder}
        open={open}
        value={query}
        menuId={menuId}
        activeDescendantId={activeIndex >= 0 ? `${menuId}-item-${activeIndex}` : undefined}
        onActivate={openMenu}
        onChange={handleChange}
        onKeyDown={handleInputKeyDown}
      />
      <SearchBarMenu
        open={open}
        menuId={menuId}
        resultIdPrefix={`${menuId}-item`}
        activeIndex={activeIndex}
        onActiveIndexChange={setActiveIndex}
        position={menuPos}
        query={query}
        recentItems={recentItems}
        books={books}
        notes={notes}
        matchingBooks={matchingBooks}
        matchingNotes={matchingNotes}
        blocksByNote={blocksByNote}
        notePreviewsById={notePreviewsById}
        isLoadingBooks={isLoadingBooks}
        isSearching={isSearching}
        isDebouncing={isDebouncing}
        results={results}
        activeTranslation={activeTranslation}
        onSelectRecent={handleOpenRecent}
        onSelectBook={handleSelectBook}
        onSelectNote={handleSelectNote}
        onSelectVerse={handleSelectResult}
      />
    </>
  );
}
