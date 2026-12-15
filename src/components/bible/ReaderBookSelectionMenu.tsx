import { useMemo, useState } from "react";
import { useBibleChapterPreviews } from "@/hooks/useBibleChapterPreviews";
import { Button, FeatureCover, Icon } from "@components/primitives";
import { ChevronLeft, ChevronRight, Search } from "@Icons";
import { CVSelector } from "./CVSelector";

export interface BookSelectionItem {
  id: number;
  name: string;
  abbreviation?: string;
  bookOrder?: number;
  testament: "OT" | "NT";
  chapterCount: number;
}

export type ReaderBookMenuView = "books" | "chapters" | "verses";

export interface ReaderBookSelectionMenuProps {
  books?: BookSelectionItem[];
  /** Controlled or initial stage (`books`, `chapters`, `verses`) */
  initialView?: ReaderBookMenuView;
  initialBookId?: number;
  initialChapter?: number;
  initialVerse?: number;
  verseCount?: number;
  onSelect?: (selection: {
    book: BookSelectionItem;
    chapter: number;
    verse: number;
  }) => void;
  className?: string;
}

const DEFAULT_BOOKS: BookSelectionItem[] = [
  { id: 1, name: "Genesis", abbreviation: "Gen", testament: "OT", chapterCount: 50 },
  { id: 2, name: "Exodus", abbreviation: "Exod", testament: "OT", chapterCount: 40 },
  { id: 3, name: "Leviticus", abbreviation: "Lev", testament: "OT", chapterCount: 27 },
  { id: 4, name: "Numbers", abbreviation: "Num", testament: "OT", chapterCount: 36 },
  { id: 5, name: "Deuteronomy", abbreviation: "Deut", testament: "OT", chapterCount: 34 },
  { id: 6, name: "Joshua", abbreviation: "Josh", testament: "OT", chapterCount: 24 },
  { id: 7, name: "Judges", abbreviation: "Judg", testament: "OT", chapterCount: 21 },
  { id: 8, name: "Ruth", abbreviation: "Ruth", testament: "OT", chapterCount: 4 },
  { id: 19, name: "Psalms", abbreviation: "Psa", testament: "OT", chapterCount: 150 },
  { id: 20, name: "Proverbs", abbreviation: "Prov", testament: "OT", chapterCount: 31 },
  { id: 40, name: "Matthew", abbreviation: "Matt", testament: "NT", chapterCount: 28 },
  { id: 41, name: "Mark", abbreviation: "Mark", testament: "NT", chapterCount: 16 },
  { id: 42, name: "Luke", abbreviation: "Luke", testament: "NT", chapterCount: 24 },
  { id: 43, name: "John", abbreviation: "John", testament: "NT", chapterCount: 21 },
  { id: 45, name: "Romans", abbreviation: "Rom", testament: "NT", chapterCount: 16 },
];

/**
 * Figma `ReaderBookSelectionMenu` (650px × max-h 500px).
 * 3 views: `BooksMenu` (5-col FeatureCover sm), `ChaptersMenu` (CVSelector plain), `VersesMenu` (CVSelector plain).
 */
export function ReaderBookSelectionMenu({
  books = DEFAULT_BOOKS,
  initialView = "books",
  initialBookId,
  initialChapter = 1,
  initialVerse = 1,
  verseCount = 31,
  onSelect,
  className,
}: ReaderBookSelectionMenuProps) {
  const [view, setView] = useState<ReaderBookMenuView>(initialView);
  const [testament, setTestament] = useState<"OT" | "NT">("OT");
  const [query, setQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState<BookSelectionItem>(
    () => books.find((b) => b.id === initialBookId) ?? books[0],
  );
  const [selectedChapter, setSelectedChapter] = useState<number>(initialChapter);
  const [selectedVerse, setSelectedVerse] = useState<number>(initialVerse);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      if (!q && b.testament !== testament) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        (b.abbreviation?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [books, query, testament]);
  const chapterPreviews = useBibleChapterPreviews(
    filteredBooks.map((book) => book.id),
  );

  const chapters = useMemo(() => {
    const all = Array.from({ length: selectedBook.chapterCount }, (_, i) => i + 1);
    const q = query.trim();
    return q ? all.filter((n) => String(n).includes(q)) : all;
  }, [selectedBook.chapterCount, query]);

  const verses = useMemo(() => {
    const all = Array.from({ length: verseCount }, (_, i) => i + 1);
    const q = query.trim();
    return q ? all.filter((n) => String(n).includes(q)) : all;
  }, [verseCount, query]);

  const headerTitle =
    view === "books"
      ? "Books"
      : view === "chapters"
        ? `${selectedBook.name} · Chapters`
        : `${selectedBook.name} ${selectedChapter} · Verses`;

  const placeholder =
    view === "books"
      ? "Search books..."
      : view === "chapters"
        ? "Filter chapter..."
        : "Filter verse...";

  return (
    <div
      className={[
        "flex flex-col gap-4 w-162.5 max-w-full max-h-125 p-4 rounded-xl",
        "bg-surface-1 border border-border-gray-1 element-box-shadow",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Topbar */}
      <div className="flex items-center justify-between gap-3 w-full shrink-0">
        <span className="text-base font-medium text-text-primary whitespace-nowrap">
          {headerTitle}
        </span>

        {/* Centered search pill */}
        <div className="flex items-center gap-2 flex-1 max-w-72 h-9 px-3 rounded-full bg-surface-0 border border-border-gray-1">
          <Icon icon={Search} size={14} color="muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="flex-1 min-w-0 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none"
          />
        </div>

        {/* Right navigation control */}
        {view === "books" ? (
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronRight}
            iconPosition="right"
            iconSize={14}
            iconColor="muted"
            onClick={() => {
              setTestament((t) => (t === "OT" ? "NT" : "OT"));
              setQuery("");
            }}
          >
            {testament === "OT" ? "NT" : "OT"}
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            icon={ChevronLeft}
            iconPosition="left"
            iconSize={14}
            iconColor="muted"
            onClick={() => {
              setQuery("");
              setView(view === "verses" ? "chapters" : "books");
            }}
          >
            Back
          </Button>
        )}
      </div>

      {/* Stage body */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        {view === "books" && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 place-items-center py-1">
            {filteredBooks.map((book) => (
              <FeatureCover
                key={book.id}
                type="bible"
                size="sm"
                title={book.name}
                abbreviation={book.abbreviation}
                bookOrder={book.bookOrder ?? book.id}
                preview={chapterPreviews[book.id]}
                onClick={() => {
                  setSelectedBook(book);
                  setSelectedChapter(1);
                  setQuery("");
                  setView("chapters");
                }}
              />
            ))}
          </div>
        )}

        {view === "chapters" && (
          <div className="flex justify-center">
            <CVSelector
              variant="md"
              plain
              items={chapters}
              selected={selectedChapter}
              onSelect={(ch) => {
                setSelectedChapter(ch);
                setQuery("");
                setView("verses");
              }}
            />
          </div>
        )}

        {view === "verses" && (
          <div className="flex justify-center">
            <CVSelector
              variant="md"
              plain
              items={verses}
              selected={selectedVerse}
              onSelect={(v) => {
                setSelectedVerse(v);
                onSelect?.({
                  book: selectedBook,
                  chapter: selectedChapter,
                  verse: v,
                });
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
