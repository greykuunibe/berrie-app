import { MenuDivider, MenuItem } from "@components/primitives";
import { AddNote, Copy, Favorite, OpenPanel } from "@Icons";
import { useUIStore } from "@/stores/ui.store";
import { toast } from "@/lib/toast";
import type { Book } from "@/types";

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
  const toggleFavoriteBook = useUIStore((state) => state.toggleFavoriteBook);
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
