import { useEffect, useMemo } from "react";
import { buildNotePreview, formatRelativeTime } from "@/lib/note-templates";
import { useNotesStore } from "@/stores/notes.store";
import type { Book, Note } from "@/types";
import type { RecentItem } from "@/stores/recent.store";
import { SearchMenuItem } from "./SearchMenuItem";

interface RecentItemsListProps {
  items: RecentItem[];
  books: Book[];
  notes: Note[];
  chapterPreviewsByBookId: Record<number, string>;
  onSelect: (item: RecentItem) => void;
  resultIdPrefix: string;
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
  showHeading?: boolean;
}

export function RecentItemsList({
  items,
  books,
  notes,
  chapterPreviewsByBookId,
  onSelect,
  resultIdPrefix,
  activeIndex,
  onActiveIndexChange,
  showHeading = true,
}: RecentItemsListProps) {
  const blocksByNote = useNotesStore((s) => s.blocksByNote);
  const notePreviewsById = useNotesStore((s) => s.notePreviewsById);
  const loadNotePreviews = useNotesStore((s) => s.loadNotePreviews);
  const noteIds = useMemo(
    () =>
      items
        .filter(
          (item) =>
            item.type === "note" &&
            notes.some((note) => note.id === item.id && !note.is_deleted),
        )
        .map((item) => item.id),
    [items, notes],
  );

  useEffect(() => {
    if (noteIds.length > 0) void loadNotePreviews(noteIds);
  }, [loadNotePreviews, noteIds]);

  return (
    <div className="flex flex-col gap-1">
      {showHeading && (
        <h3 className="px-2 pt-2 text-xs font-medium text-text-muted">
          Recents
        </h3>
      )}
      <div className="flex flex-col gap-1">
        {items.map((item, index) => {
          if (item.type === "book") {
            const book = books.find((candidate) => String(candidate.id) === item.id);
            const title = book?.name ?? item.label;
            return (
              <SearchMenuItem
                key={`book:${item.id}`}
                type="bible"
                title={title}
                abbreviation={book?.abbreviation}
                bookOrder={book?.book_order ?? Number(item.id)}
                preview={book ? chapterPreviewsByBookId[book.id] : undefined}
                id={`${resultIdPrefix}-${index}`}
                isActive={activeIndex === index}
                ariaLabel={`Open ${title}`}
                onMouseEnter={() => onActiveIndexChange(index)}
                onClick={() => onSelect(item)}
              />
            );
          }

          const note = notes.find(
            (candidate) => candidate.id === item.id && !candidate.is_deleted,
          );
          const title = note?.title.trim() || item.label;
          return (
            <SearchMenuItem
              key={`note:${item.id}`}
              type="note"
              title={title || "Untitled"}
              subtitle={note ? `Updated ${formatRelativeTime(note.updated_at)}` : undefined}
              id={`${resultIdPrefix}-${index}`}
              isActive={activeIndex === index}
              preview={
                note
                  ? (blocksByNote[note.id]
                    ? buildNotePreview(blocksByNote[note.id])
                    : "") || notePreviewsById[note.id] || ""
                  : ""
              }
              ariaLabel={`Open note ${title}`}
              onMouseEnter={() => onActiveIndexChange(index)}
              onClick={() => onSelect(item)}
            />
          );
        })}
      </div>
    </div>
  );
}
