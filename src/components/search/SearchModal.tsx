import { useMemo, useState } from "react";
import { Icon, MenuItem } from "@components/primitives";
import { useBibleStore } from "@/stores/bible.store";
import { useNotesStore } from "@/stores/notes.store";
import { useRecentStore } from "@/stores/recent.store";
import { useTabsStore } from "@/stores/tabs.store";
import type { RecentItem } from "@/stores/recent.store";
import { RecentItemsList } from "./RecentItemsList";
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
  { id: "open-genesis", label: "Genesis 1 — In the beginning", icon: Bible, category: "bible" },
  { id: "open-psalms", label: "Psalms 23 — The Lord is my shepherd", icon: Bible, category: "bible" },
  { id: "open-sermon", label: "Sunday Sermon Outline", icon: Notes, category: "notes" },
  { id: "open-study", label: "Creation & Covenant Study", icon: Notes, category: "notes" },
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
  const notes = useNotesStore((s) => s.notes);
  const selectNote = useNotesStore((s) => s.selectNote);
  const openTab = useTabsStore((s) => s.openTab);
  const recents = useRecentStore((s) => s.items);
  const addRecent = useRecentStore((s) => s.addRecent);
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
      if (note) selectNote(note);
      openTab({
        type: "notes-list",
        label: "Notes",
        params: { noteId: item.id },
      });
    }
    onRecentSelect?.(item);
  }

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return actions.filter((item) => {
      if (q) {
        const haystack = `${item.label} ${item.searchText ?? ""}`.toLowerCase();
        return haystack.includes(q);
      }
      return !item.category || item.category === category;
    });
  }, [actions, query, category]);

  return (
    <div
      className={[
        "flex flex-col gap-4 w-180 max-w-full max-h-[calc(100vh-6rem)] overflow-y-auto p-4 rounded-xl",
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
          placeholder={placeholder}
          className="flex-1 min-w-0 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none"
        />
      </div>

      {query.trim() ? (
        <>
          {/* NavGroup 1: Categories */}
          <div className="flex flex-col gap-1 w-full">
            <MenuItem
              icon={Bible}
              label="Bible"
              variant={category === "bible" ? "hovered" : "ghost"}
              onClick={() => handleCategory("bible")}
            />
            <MenuItem
              icon={Notes}
              label="Notes"
              variant={category === "notes" ? "hovered" : "ghost"}
              onClick={() => handleCategory("notes")}
            />
            <MenuItem
              icon={Resources}
              label="Resources"
              variant={category === "resources" ? "hovered" : "ghost"}
              onClick={() => handleCategory("resources")}
            />
          </div>

          <div className="w-full h-px bg-border-gray-1" role="separator" />

          {/* NavGroup 2: Results / Panel actions */}
          <div className="flex flex-col gap-1 w-full">
            {filteredActions.length > 0 ? (
              filteredActions.map((item) => (
                <MenuItem
                  key={item.id}
                  icon={item.icon ?? Notes}
                  label={item.label}
                  rightIcon={OpenPanel}
                  onClick={() => {
                    item.onClick?.();
                    onSelectAction?.(item);
                  }}
                />
              ))
            ) : (
              <p className="px-2 py-3 text-sm text-text-muted text-center">
                No matches for "{query}"
              </p>
            )}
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
  );
}
