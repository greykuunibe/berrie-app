import { useState } from "react";
import { MenuDivider, MenuItem } from "@components/primitives";
import { AddNote, Color, Copy, Favorite, OpenPanel } from "@Icons";
import { getBibleBookCoverColor } from "@/lib/bible-book-cover-colors";
import { useUIStore } from "@/stores/ui.store";
import { toast } from "@/lib/toast";
import type { Book } from "@/types";

const BOOK_COLOR_SWATCHES: Array<{
  id: string | null;
  label: string;
  swatch: string;
  border: string;
}> = [
  { id: null, label: "Default", swatch: "#C5D0D3", border: "#D6D4D0" },
  { id: "#FEF9EE", label: "Cream", swatch: "#FEF3C7", border: "#E5CF47" },
  { id: "#EFF6FF", label: "Sky", swatch: "#DBEAFE", border: "#93C5FD" },
  { id: "#F0FDF4", label: "Sage", swatch: "#DCFCE7", border: "#86EFAC" },
  { id: "#FFF1F2", label: "Rose", swatch: "#FFE4E6", border: "#FDA4AF" },
];

interface BibleFeatureContextMenuProps {
  book: Book;
  close: () => void;
  onOpenBook: () => void;
  onCreateStudyNote: () => void;
}

export function BibleFeatureContextMenu({
  book,
  close,
  onOpenBook,
  onCreateStudyNote,
}: BibleFeatureContextMenuProps) {
  const favoriteBookIds = useUIStore((state) => state.favoriteBookIds);
  const bookCoverColors = useUIStore((state) => state.bookCoverColors);
  const toggleFavoriteBook = useUIStore((state) => state.toggleFavoriteBook);
  const setBookCoverColor = useUIStore((state) => state.setBookCoverColor);
  const [showColorRow, setShowColorRow] = useState(false);
  const isFavorite = favoriteBookIds.includes(book.id);

  return (
    <>
      <MenuItem
        icon={OpenPanel}
        label="Open book"
        onClick={() => {
          onOpenBook();
          close();
        }}
      />
      <MenuItem
        icon={Color}
        label="Color"
        variant={showColorRow ? "hovered" : "ghost"}
        onClick={() => setShowColorRow((value) => !value)}
      />
      {showColorRow && (
        <div className="flex items-center justify-between gap-1.5 w-full px-1 py-1">
          {BOOK_COLOR_SWATCHES.map((swatch) => {
            const selected = (bookCoverColors[book.id] ?? null) === swatch.id;
            return (
              <button
                key={swatch.label}
                type="button"
                title={swatch.label}
                aria-label={`Set cover color ${swatch.label}`}
                onClick={() => {
                  setBookCoverColor(book.id, swatch.id);
                  close();
                }}
                className="w-6 h-6 rounded-full cursor-pointer transition-transform hover:scale-110"
                style={{
                  backgroundColor:
                    swatch.id === null
                      ? getBibleBookCoverColor(book.book_order)
                      : swatch.swatch,
                  border: `1.5px solid ${swatch.border}`,
                  outline: selected ? "2px solid var(--color-border-brand)" : undefined,
                  outlineOffset: selected ? 1 : undefined,
                }}
              />
            );
          })}
        </div>
      )}
      <MenuItem
        icon={Favorite}
        label={isFavorite ? "Remove favorite" : "Add to favorites"}
        onClick={() => {
          toggleFavoriteBook(book.id);
          toast.success(
            isFavorite
              ? `Removed ${book.name} from favorites`
              : `Added ${book.name} to favorites`,
          );
          close();
        }}
      />
      <MenuItem
        icon={AddNote}
        label="Create study note"
        onClick={() => {
          onCreateStudyNote();
          close();
        }}
      />
      <MenuDivider />
      <MenuItem
        icon={Copy}
        label="Copy book title"
        onClick={() => {
          navigator.clipboard
            .writeText(book.name)
            .then(() => toast.success(`Copied "${book.name}"`))
            .catch(() => toast.error("Failed to copy"));
          close();
        }}
      />
    </>
  );
}
