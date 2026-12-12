import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, Icon, Menu, MenuItem } from "@components/primitives";
import {
  SearchModal,
  type SearchModalActionItem,
  type SearchModalCategory,
} from "@components/search";
import {
  Bible,
  ChevronRight,
  Copy,
  Download,
  Notes,
  PaperPlane,
  Resources,
  Search,
} from "@Icons";
import { useNotesStore } from "@/stores/notes.store";
import { useSearchStore } from "@/stores/search.store";
import { useBibleStore } from "@/stores/bible.store";
import { useTabsStore } from "@/stores/tabs.store";
import {
  exportNoteToMarkdown,
  extractBlockPlainText,
} from "@/lib/note-templates";
import { toast } from "@/lib/toast";
import type { Note } from "@/types";

// ── NotePathBreadcrumb ────────────────────────────────────────────────────────

interface NotePathBreadcrumbProps {
  note: Note;
}

/**
 * Displays the current note title in the center of the header.
 * For nested sub-pages (note inside a note), displays the full ancestor path
 * (e.g. `Parent Note / Child Note`) with clickable parent segments.
 */
export function NotePathBreadcrumb({ note }: NotePathBreadcrumbProps) {
  const notes = useNotesStore((s) => s.notes);
  const metaByNote = useNotesStore((s) => s.metaByNote);
  const selectNote = useNotesStore((s) => s.selectNote);
  const loadBlocks = useNotesStore((s) => s.loadBlocks);

  const path = useMemo(() => {
    const chain: Note[] = [note];
    const visited = new Set<string>([note.id]);
    let cursorId = metaByNote[note.id]?.parentNoteId ?? null;

    while (cursorId && !visited.has(cursorId)) {
      visited.add(cursorId);
      const parent = notes.find((n) => n.id === cursorId && !n.is_deleted);
      if (!parent) break;
      chain.unshift(parent);
      cursorId = metaByNote[parent.id]?.parentNoteId ?? null;
    }

    return chain;
  }, [metaByNote, note, notes]);

  const handleNavigate = useCallback(
    (target: Note) => {
      selectNote(target);
      void loadBlocks(target.id);
    },
    [loadBlocks, selectNote],
  );

  return (
    <nav
      aria-label="Note path"
      className="flex items-center gap-1 max-w-[42vw] px-2 py-1 rounded-full"
    >
      {path.map((segment, idx) => {
        const isLast = idx === path.length - 1;
        const label = segment.title.trim() || "Untitled";

        return (
          <span key={segment.id} className="inline-flex items-center gap-1 min-w-0">
            {idx > 0 && (
              <Icon
                icon={ChevronRight}
                size={14}
                color="muted"
                className="shrink-0"
              />
            )}
            {isLast ? (
              <span
                title={label}
                className="text-sm font-medium text-text-primary truncate max-w-56 select-none"
              >
                {label}
              </span>
            ) : (
              <button
                type="button"
                title={label}
                onClick={() => handleNavigate(segment)}
                className="text-sm font-normal text-text-muted hover:text-text-primary hover:bg-surface-2 px-2 py-0.5 rounded-full transition-colors truncate max-w-44 cursor-pointer"
              >
                {label}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}

// ── NoteHeaderActions ─────────────────────────────────────────────────────────

interface NoteHeaderActionsProps {
  note: Note;
}

/**
 * Right-side header actions when editing a note:
 * - Search button (`primary` variant) opening live SearchModal
 * - Share button (`brand` variant) opening Markdown / plain-text export menu
 */
export function NoteHeaderActions({ note }: NoteHeaderActionsProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchCategory, setSearchCategory] =
    useState<SearchModalCategory>("notes");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notes = useNotesStore((s) => s.notes);
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const currentBlocks = useNotesStore(
    (s) => s.blocksByNote[note.id] ?? s.blocks,
  );
  const selectNote = useNotesStore((s) => s.selectNote);
  const loadBlocks = useNotesStore((s) => s.loadBlocks);

  const verseResults = useSearchStore((s) => s.results);
  const searchVerses = useSearchStore((s) => s.search);
  const clearResults = useSearchStore((s) => s.clearResults);
  const openTab = useTabsStore((s) => s.openTab);

  // Close modals on Escape
  useEffect(() => {
    if (!searchOpen && !shareOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setShareOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, shareOpen]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSearchQueryChange = useCallback(
    (next: string) => {
      setSearchQuery(next);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (!next.trim()) {
        clearResults();
        return;
      }
      debounceRef.current = setTimeout(() => {
        const abbr = useBibleStore.getState().activeTranslation?.abbreviation;
        void searchVerses(next, abbr);
      }, 280);
    },
    [clearResults, searchVerses],
  );

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery("");
    clearResults();
  }, [clearResults]);

  const searchActions = useMemo<SearchModalActionItem[]>(() => {
    const noteItems: SearchModalActionItem[] = notes
      .filter((n) => !n.is_deleted)
      .map((n) => {
        const blocks = blocksByNote[n.id] ?? [];
        const bodyText = blocks.map((b) => extractBlockPlainText(b)).join(" ");
        return {
          id: `note:${n.id}`,
          label: n.title.trim() || "Untitled",
          searchText: bodyText,
          icon: Notes,
          category: "notes" as const,
          onClick: () => {
            selectNote(n);
            void loadBlocks(n.id);
            closeSearch();
          },
        };
      })
      .slice(0, searchQuery.trim() ? 30 : 12);

    const bibleItems: SearchModalActionItem[] = verseResults
      .slice(0, 8)
      .map((r) => ({
        id: `verse:${r.verse_id}`,
        label: `${r.book_name} ${r.chapter_num}:${r.verse_num} — ${r.text}`,
        icon: Bible,
        category: "bible",
        onClick: () => {
          localStorage.setItem(
            `berrie-pos-${r.book_id}`,
            String(r.chapter_num),
          );
          openTab({
            type: "reader",
            label: r.book_name,
            params: { bookId: String(r.book_id) },
          });
          closeSearch();
        },
      }));

    const resourceItems: SearchModalActionItem[] = [
      {
        id: "resource:bible-library",
        label: "Open Bible Library",
        icon: Resources,
        category: "resources",
        onClick: () => {
          openTab({
            type: "bible-library",
            label: "Bible Library",
            params: {},
          });
          closeSearch();
        },
      },
    ];

    return [...noteItems, ...bibleItems, ...resourceItems];
  }, [
    blocksByNote,
    closeSearch,
    loadBlocks,
    notes,
    openTab,
    searchQuery,
    selectNote,
    verseResults,
  ]);

  const sortedBlocks = useMemo(
    () => [...currentBlocks].sort((a, b) => a.position - b.position),
    [currentBlocks],
  );

  const handleCopyMarkdown = useCallback(() => {
    const md = exportNoteToMarkdown(note.title, sortedBlocks);
    navigator.clipboard
      .writeText(md)
      .then(() => toast.success("Copied note as Markdown"))
      .catch(() => toast.error("Failed to copy note"));
    setShareOpen(false);
  }, [note.title, sortedBlocks]);

  const handleCopyPlainText = useCallback(() => {
    const body = sortedBlocks
      .map((b) => extractBlockPlainText(b))
      .filter(Boolean)
      .join("\n\n");
    const full = `${note.title || "Untitled"}${body ? `\n\n${body}` : ""}`;
    navigator.clipboard
      .writeText(full)
      .then(() => toast.success("Copied note text"))
      .catch(() => toast.error("Failed to copy note"));
    setShareOpen(false);
  }, [note.title, sortedBlocks]);

  const handleDownloadMarkdown = useCallback(() => {
    const md = exportNoteToMarkdown(note.title, sortedBlocks);
    const safeName = (note.title || "untitled")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName || "note"}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded Markdown file");
    setShareOpen(false);
  }, [note.title, sortedBlocks]);

  return (
    <div className="flex items-center gap-2">
      {/* Primary Search button */}
      <Button
        variant="primary"
        size="md"
        icon={Search}
        iconSize={16}
        iconColor="muted"
        onClick={() => {
          setShareOpen(false);
          setSearchOpen(true);
        }}
      >
        Search
      </Button>

      {/* Brand Share button + dropdown menu */}
      <div className="relative">
        {shareOpen && (
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShareOpen(false)}
          />
        )}
        <Button
          variant="brand"
          size="md"
          icon={PaperPlane}
          iconSize={16}
          onClick={() => setShareOpen((v) => !v)}
        >
          Share
        </Button>

        {shareOpen && (
          <div className="absolute right-0 top-[calc(100%+6px)] z-50">
            <Menu>
              <MenuItem
                icon={Copy}
                label="Copy as Markdown"
                onClick={handleCopyMarkdown}
              />
              <MenuItem
                icon={Notes}
                label="Copy plain text"
                onClick={handleCopyPlainText}
              />
              <MenuItem
                icon={Download}
                label="Download .md"
                onClick={handleDownloadMarkdown}
              />
            </Menu>
          </div>
        )}
      </div>

      {/* Live Search Modal overlay */}
      {searchOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-1000 flex items-start justify-center pt-20 px-4 bg-black/20 backdrop-blur-[2px]"
            onClick={closeSearch}
          >
            <div
              className="w-full max-w-155.5"
              onClick={(e) => e.stopPropagation()}
            >
              <SearchModal
                autoFocus
                query={searchQuery}
                activeCategory={searchCategory}
                actions={searchActions}
                onQueryChange={handleSearchQueryChange}
                onCategoryChange={setSearchCategory}
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
