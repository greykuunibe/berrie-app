import { FeatureCover } from "@components/primitives";
import type { Book, Note } from "@/types";
import type { RecentItem } from "@/stores/recent.store";

interface RecentItemsListProps {
  items: RecentItem[];
  books: Book[];
  notes: Note[];
  onSelect: (item: RecentItem) => void;
}

export function RecentItemsList({
  items,
  books,
  notes,
  onSelect,
}: RecentItemsListProps) {
  return (
    <div className="flex flex-col gap-1 px-2 py-2">
      <h3 className="px-2 text-xs font-semibold text-text-muted">
        Recently opened
      </h3>
      <div className="flex flex-col gap-1">
        {items.map((item) => {
          if (item.type === "book") {
            const book = books.find((candidate) => String(candidate.id) === item.id);
            const title = book?.name ?? item.label;
            return (
              <button
                key={`book:${item.id}`}
                type="button"
                aria-label={`Open ${title}`}
                className="flex items-center gap-3 w-full min-h-20.5 px-2 py-1.5 text-left rounded-lg hover:bg-surface-2 transition-colors cursor-pointer"
                onClick={() => onSelect(item)}
              >
                <FeatureCover
                  type="bible"
                  size="xs"
                  title={title}
                  abbreviation={book?.abbreviation}
                />
                <span className="min-w-0 text-sm text-text-primary truncate">
                  {title}
                </span>
              </button>
            );
          }

          const note = notes.find(
            (candidate) => candidate.id === item.id && !candidate.is_deleted,
          );
          const title = note?.title.trim() || item.label;
          return (
            <button
              key={`note:${item.id}`}
              type="button"
              aria-label={`Open note ${title}`}
              className="flex items-center gap-3 w-full min-h-20.5 px-2 py-1.5 text-left rounded-lg hover:bg-surface-2 transition-colors cursor-pointer"
              onClick={() => onSelect(item)}
            >
              <FeatureCover type="note" size="xs" title="" />
              <span className="min-w-0 text-sm text-text-primary truncate">
                {title}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
