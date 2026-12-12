import { useCallback, useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Input } from "@components/primitives";
import { Icon } from "@components/primitives/Icons";
import { Search, Bible, Note, Clock } from "@Icons";
import { useSearchStore } from "@/stores/search.store";
import { useBibleStore } from "@/stores/bible.store";
import { useNotesStore } from "@/stores/notes.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useRecentStore } from "@/stores/recent.store";
import { extractBlockPlainText } from "@/lib/note-templates";
import type { VerseSearchResult } from "@/lib/search.service";
import type { RecentItem } from "@/stores/recent.store";
import type { Note as NoteModel } from "@/types";

export function SearchBar({ className }: { className?: string }) {
  const [open, setOpen]       = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0, width: 0 });
  const wrapperRef  = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const query        = useSearchStore((s) => s.query);
  const results      = useSearchStore((s) => s.results);
  const isSearching  = useSearchStore((s) => s.isSearching);
  const search       = useSearchStore((s) => s.search);
  const setQuery     = useSearchStore((s) => s.setQuery);
  const clearResults = useSearchStore((s) => s.clearResults);
  const openTab      = useTabsStore((s) => s.openTab);
  const recents      = useRecentStore((s) => s.items);
  const notes        = useNotesStore((s) => s.notes);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const createNote   = useNotesStore((s) => s.createNote);
  const selectNote   = useNotesStore((s) => s.selectNote);

  const recentBooks  = useMemo(
    () => recents.filter((r) => r.type === "book").slice(0, 6),
    [recents],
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
    setQuery("");
    clearResults();
    if (debounceRef.current) clearTimeout(debounceRef.current);
  }, [setQuery, clearResults]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!val.trim()) { clearResults(); return; }
    debounceRef.current = setTimeout(() => {
      const abbr = useBibleStore.getState().activeTranslation?.abbreviation;
      void search(val, abbr);
    }, 300);
  }

  function handleSelectResult(result: VerseSearchResult) {
    localStorage.setItem(`berrie-pos-${result.book_id}`, String(result.chapter_num));
    openTab({ type: "reader", label: result.book_name, params: { bookId: String(result.book_id) } });
    closeMenu();
  }

  function handleOpenRecent(item: RecentItem) {
    openTab({ type: "reader", label: item.label, params: item.params });
    closeMenu();
  }

  function handleSelectNote(note: NoteModel) {
    selectNote(note);
    openTab({ type: "notes-list", label: "Notes", params: {} });
    closeMenu();
  }

  function handleCreateNote() {
    void createNote("Untitled", { templateId: "blank" });
    openTab({ type: "notes-list", label: "Notes", params: {} });
    closeMenu();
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
        placeholder="Search verses & notes…"
        value={query}
        onChange={handleChange}
        className={open ? "" : "cursor-pointer"}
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
              className="bg-surface-1 border border-border-gray-1 element-box-shadow rounded-xl overflow-y-auto scrollbar-none max-h-80 py-1"
            >
              {/* ── Default state: recents + create note ── */}
              {!query.trim() && (
                <>
                  {recentBooks.length > 0 && (
                    <>
                      <div className="flex items-center gap-1.5 px-3 pt-2 pb-1">
                        <Icon icon={Clock} size={11} color="muted" />
                        <span className="text-xs font-semibold text-text-muted uppercase tracking-wide">Recent</span>
                      </div>
                      {recentBooks.map(item => (
                        <button
                          key={item.id}
                          type="button"
                          className="flex items-center gap-2.5 w-full px-3 py-2 text-left hover:bg-surface-0 transition-colors rounded-lg"
                          onClick={(e) => { e.stopPropagation(); handleOpenRecent(item); }}
                        >
                          <Icon icon={Bible} size={14} color="muted" />
                          <span className="text-sm text-text-primary">{item.label}</span>
                        </button>
                      ))}
                      <div className="mx-2 my-1 border-t border-border-gray-1" />
                    </>
                  )}
                  <button
                    type="button"
                    className="flex items-center gap-2.5 w-full px-3 py-2 text-left hover:bg-surface-0 transition-colors rounded-lg"
                    onClick={(e) => { e.stopPropagation(); handleCreateNote(); }}
                  >
                    <Icon icon={Note} size={14} color="muted" />
                    <span className="text-sm text-text-primary">Create note</span>
                  </button>
                </>
              )}

              {/* ── Matching Notes ── */}
              {query.trim() && matchingNotes.length > 0 && (
                <>
                  <div className="flex items-center gap-1.5 px-3 pt-2 pb-1">
                    <Icon icon={Note} size={11} color="muted" />
                    <span className="text-xs font-semibold text-text-muted uppercase tracking-wide">Notes</span>
                  </div>
                  {matchingNotes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-left hover:bg-surface-0 transition-colors rounded-lg"
                      onClick={(e) => { e.stopPropagation(); handleSelectNote(n); }}
                    >
                      <Icon icon={Note} size={14} color="brand" />
                      <span className="text-sm text-text-primary truncate">{n.title || "Untitled"}</span>
                    </button>
                  ))}
                  {results.length > 0 && <div className="mx-2 my-1 border-t border-border-gray-1" />}
                </>
              )}

              {/* ── Search results ── */}
              {isSearching && (
                <div className="flex items-center justify-center py-6">
                  <span className="text-sm text-text-muted">Searching…</span>
                </div>
              )}

              {!isSearching && results.length > 0 && results.map(r => (
                <button
                  key={r.verse_id}
                  type="button"
                  className="flex flex-col items-start w-full px-3 py-2.5 text-left hover:bg-surface-0 transition-colors gap-0.5 rounded-lg"
                  onClick={(e) => { e.stopPropagation(); handleSelectResult(r); }}
                >
                  <span className="text-xs font-semibold text-text-brand">
                    {r.book_name} {r.chapter_num}:{r.verse_num}
                  </span>
                  <span className="text-sm text-text-primary leading-relaxed line-clamp-2">{r.text}</span>
                </button>
              ))}

              {!isSearching && !results.length && !matchingNotes.length && query.trim() && (
                <div className="py-6 text-center text-sm text-text-muted">
                  No results for "{query}"
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
