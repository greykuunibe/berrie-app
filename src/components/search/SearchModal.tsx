import { useEffect, useMemo, useState } from "react";
import { FeatureCover, Icon, MenuItem, VerseCard } from "@components/primitives";
import { SearchResultsSkeleton } from "./SearchResultsSkeleton";
import { useBibleStore } from "@/stores/bible.store";
import { useNotesStore } from "@/stores/notes.store";
import { useRecentStore } from "@/stores/recent.store";
import { useSearchStore } from "@/stores/search.store";
import { useTabsStore } from "@/stores/tabs.store";
import type { RecentItem } from "@/stores/recent.store";
import { RecentItemsList } from "./RecentItemsList";
import { buildNotePreview, formatRelativeTime } from "@/lib/note-templates";
import {
  Bible,
  Notes,
  OpenPanel,
  Resources,
  Search,
} from "@Icons";
import type { IconComponent } from "@Icons";

export type SearchModalCategory = "bible" | "notes" | "resources";

export interface SearchModalActionItem {
  id: string;
  label: string;
  /** Optional extra searchable text (e.g., note body content) used when filtering by query */
  searchText?: string;
  icon?: IconComponent;
  category?: SearchModalCategory;
  kind?: "note" | "verse" | "action";
  verse?: {
    reference: string;
    text: string;
    translation?: string;
  };
  onClick?: () => void;
}

export interface SearchModalProps {
  query?: string;
  placeholder?: string;
  autoFocus?: boolean;
  activeCategory?: SearchModalCategory;
  actions?: SearchModalActionItem[];
  onQueryChange?: (query: string) => void;
  onCategoryChange?: (category: SearchModalCategory) => void;
  onSelectAction?: (item: SearchModalActionItem) => void;
  onRecentSelect?: (item: RecentItem) => void;
  className?: string;
}

const DEFAULT_ACTIONS: SearchModalActionItem[] = [
  { id: "verse:genesis-1-1", label: "Genesis 1 — In the beginning", icon: Bible, category: "bible", kind: "verse", verse: { reference: "Genesis 1:1", text: "In the beginning, God created the heaven and the earth." } },
  { id: "verse:psalms-23-1", label: "Psalms 23 — The Lord is my shepherd", icon: Bible, category: "bible", kind: "verse", verse: { reference: "Psalms 23:1", text: "The Lord is my shepherd; I shall not want." } },
  { id: "open-sermon", label: "Sunday Sermon Outline", icon: Notes, category: "notes", kind: "note" },
  { id: "open-study", label: "Creation & Covenant Study", icon: Notes, category: "notes", kind: "note" },
  { id: "open-commentary", label: "Matthew Henry Commentary", icon: Resources, category: "resources" },
];

/**
 * Figma `SearchModal` (720px card).
 * - Pill search input (`bg-surface-0 border rounded-full h-10`)
 * - NavGroup 1: `Bible`, `Notes`, `Resources` category switcher
 * - NavGroup 2: Matching items / quick actions with trailing `OpenPanel` icon
 */
export function SearchModal({
  query: controlledQuery,
  placeholder = "Search Bible, notes, or resources...",
  autoFocus = false,
  activeCategory: controlledCategory,
  actions = DEFAULT_ACTIONS,
  onQueryChange,
  onCategoryChange,
  onSelectAction,
  onRecentSelect,
  className,
}: SearchModalProps) {
  const [internalQuery, setInternalQuery] = useState("");
  const [internalCategory, setInternalCategory] =
    useState<SearchModalCategory>("notes");

  const query = controlledQuery !== undefined ? controlledQuery : internalQuery;
  const category =
    controlledCategory !== undefined ? controlledCategory : internalCategory;
  const books = useBibleStore((s) => s.books);
  const loadBooks = useBibleStore((s) => s.loadBooks);
  const isLoadingBooks = useBibleStore((s) => s.isLoadingBooks);
  const notes = useNotesStore((s) => s.notes);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const notePreviewsById = useNotesStore((s) => s.notePreviewsById);
  const loadNotePreviews = useNotesStore((s) => s.loadNotePreviews);
  const selectNote = useNotesStore((s) => s.selectNote);
  const openTab = useTabsStore((s) => s.openTab);
  const recents = useRecentStore((s) => s.items);
  const addRecent = useRecentStore((s) => s.addRecent);
  const isSearching = useSearchStore((s) => s.isSearching);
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

  const activeNoteIds = useMemo(
    () => new Set(notes.filter((note) => !note.is_deleted).map((note) => note.id)),
    [notes],
  );
  const matchingBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || category !== "bible") return [];
    return books
      .filter((book) => `${book.name} ${book.abbreviation}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [books, category, query]);

  useEffect(() => {
    if (query.trim() && category === "bible" && books.length === 0) {
      void loadBooks();
    }
  }, [books.length, category, loadBooks, query]);

  function handleQuery(next: string) {
    if (controlledQuery === undefined) setInternalQuery(next);
    onQueryChange?.(next);
  }

  function handleCategory(next: SearchModalCategory) {
    if (controlledCategory === undefined) setInternalCategory(next);
    onCategoryChange?.(next);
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
      const note = notes.find((candidate) => candidate.id === item.id && !candidate.is_deleted);
      if (!note) {
        onRecentSelect?.(item);
        return;
      }
      selectNote(note);
      openTab({
        type: "notes-list",
        label: "Notes",
        params: { noteId: item.id },
      });
    }
    onRecentSelect?.(item);
  }

  function handleOpenBook(book: (typeof books)[number]) {
    const item = {
      id: String(book.id),
      type: "book" as const,
      label: book.name,
      params: { bookId: String(book.id) },
    };
    addRecent(item);
    openTab({ type: "reader", label: book.name, params: item.params });
    onRecentSelect?.({ ...item, openedAt: Date.now() });
  }

  function handleSelectAction(item: SearchModalActionItem) {
    if (item.id.startsWith("note:")) {
      const noteId = item.id.slice(5);
      const noteIsActive = useNotesStore
        .getState()
        .notes.some((note) => note.id === noteId && !note.is_deleted);
      if (!noteIsActive) return;
    }
    item.onClick?.();
    onSelectAction?.(item);
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    if (category === "bible" && matchingBooks[0]) {
      event.preventDefault();
      handleOpenBook(matchingBooks[0]);
      return;
    }
    if (filteredActions[0]) {
      event.preventDefault();
      handleSelectAction(filteredActions[0]);
    }
  }

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return actions.filter((item) => {
      if (item.id.startsWith("note:") && !activeNoteIds.has(item.id.slice(5))) {
        return false;
      }
      if (item.category && item.category !== category) return false;
      if (q) {
        const haystack = `${item.label} ${item.searchText ?? ""}`.toLowerCase();
        return haystack.includes(q);
      }
      return !item.category || item.category === category;
    });
  }, [actions, activeNoteIds, query, category]);

  const noteIdsForPreview = useMemo(
    () =>
      filteredActions
        .filter((item) => item.kind === "note" && item.id.startsWith("note:"))
        .map((item) => item.id.slice(5)),
    [filteredActions],
  );

  useEffect(() => {
    if (noteIdsForPreview.length > 0) void loadNotePreviews(noteIdsForPreview);
  }, [loadNotePreviews, noteIdsForPreview]);

  return (
    <div
      className={[
        "flex min-h-20 max-h-[50dvh] w-180 max-w-full flex-col gap-4 overflow-hidden rounded-xl p-4",
        "bg-surface-1 border border-border-gray-1 element-box-shadow",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* SearchInput pill */}
      <div className="flex items-center gap-2.5 w-full h-10 px-3.5 rounded-full bg-surface-0 border border-border-gray-1 focus-within:border-border-brand transition-colors">
        <Icon icon={Search} size={16} color="muted" />
        <input
          type="text"
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => handleQuery(e.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder={placeholder}
          className="flex-1 min-w-0 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
      {query.trim() ? (
        <>
          {/* NavGroup 1: Categories */}
          <div className="flex flex-col gap-1 w-full">
            <MenuItem
              label="Bible"
              variant={category === "bible" ? "hovered" : "ghost"}
              onClick={() => handleCategory("bible")}
            />
            <MenuItem
              label="Notes"
              variant={category === "notes" ? "hovered" : "ghost"}
              onClick={() => handleCategory("notes")}
            />
            <MenuItem
              label="Resources"
              variant={category === "resources" ? "hovered" : "ghost"}
              onClick={() => handleCategory("resources")}
            />
          </div>

          <div className="w-full h-px bg-border-gray-1" role="separator" />

          {/* NavGroup 2: Results / Panel actions */}
          <div className="flex w-full flex-col gap-1">
            {category === "bible" && matchingBooks.length > 0 && (
              <>
                <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Bible</h3>
                {matchingBooks.map((book) => (
                  <button
                    key={`book:${book.id}`}
                    type="button"
                    aria-label={`Open ${book.name}`}
                    className="flex min-h-20.5 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                    onClick={() => handleOpenBook(book)}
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
            {category === "notes" && filteredActions.some((item) => item.kind === "note") && (
              <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Notes</h3>
            )}
            {category === "bible" && filteredActions.some((item) => item.kind === "verse") && (
              <h3 className="px-2 pt-2 text-xs font-semibold text-text-muted">Verses</h3>
            )}
            {category === "bible" && (isSearching || (isLoadingBooks && books.length === 0)) ? (
              <SearchResultsSkeleton rows={3} />
            ) : filteredActions.length > 0 ? (
              filteredActions.map((item) => {
                if (item.kind === "note") {
                  const note = notes.find((candidate) => item.id === `note:${candidate.id}`);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-label={`Open note ${item.label}`}
                      className="flex min-h-20.5 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
                      onClick={() => handleSelectAction(item)}
                    >
                      <FeatureCover
                        type="note"
                        size="xxs"
                        title={item.label}
                        subtitle={note ? `Updated ${formatRelativeTime(note.updated_at)}` : undefined}
                        preview={
                          note
                            ? (blocksByNote[note.id]
                              ? buildNotePreview(blocksByNote[note.id])
                              : "") || notePreviewsById[note.id] || ""
                            : ""
                        }
                      />
                      <span className="min-w-0 truncate text-sm text-text-primary">{item.label}</span>
                    </button>
                  );
                }
                if (item.kind === "verse" && item.verse) {
                  return (
                    <VerseCard
                      key={item.id}
                      reference={item.verse.reference}
                      translation={item.verse.translation}
                      text={item.verse.text}
                      fullWidth
                      onReferenceClick={() => handleSelectAction(item)}
                    />
                  );
                }
                return (
                  <MenuItem
                    key={item.id}
                    icon={item.icon ?? Notes}
                    label={item.label}
                    rightIcon={OpenPanel}
                    onClick={() => handleSelectAction(item)}
                  />
                );
              })
            ) : !matchingBooks.length && !isSearching && !(isLoadingBooks && books.length === 0) ? (
              <p className="px-2 py-3 text-sm text-text-muted text-center">
                No matches for "{query}"
              </p>
            ) : null}
          </div>
        </>
      ) : recentItems.length > 0 ? (
        <RecentItemsList
          items={recentItems}
          books={books}
          notes={notes}
          onSelect={handleOpenRecent}
        />
      ) : (
        <p className="px-2 py-3 text-sm text-text-muted text-center">
          No recently opened items
        </p>
      )}
      </div>
      <div className="-mx-4 -mb-4 mt-auto flex shrink-0 items-center justify-end gap-2 border-t border-border-gray-1 bg-surface-0 px-4 py-3 text-xs text-text-muted">
        <span>Press</span>
        <kbd className="rounded border border-border-gray-1 bg-surface-1 px-1.5 py-0.5 font-medium text-text-primary">Enter</kbd>
        <span>to open the first result</span>
      </div>
    </div>
  );
}
