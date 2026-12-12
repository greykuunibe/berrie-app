import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, X, Check } from "lucide-react";
import { Button } from "@components/primitives";
import { useBibleStore } from "@/stores/bible.store";
import { fetchChapters, fetchVerses } from "@/lib/bible.service";
import type { Chapter, Verse } from "@/types";

export interface SelectedBibleVerse {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  reference: string;
  translation: string;
  text: string;
}

interface BibleVersePickerModalProps {
  initialBookId?: number;
  initialChapter?: number;
  initialVerse?: number;
  onSelect: (verse: SelectedBibleVerse) => void;
  onClose: () => void;
}

export function BibleVersePickerModal({
  initialBookId,
  initialChapter,
  initialVerse,
  onSelect,
  onClose,
}: BibleVersePickerModalProps) {
  const books = useBibleStore((s) => s.books);
  const activeTranslation = useBibleStore((s) => s.activeTranslation);

  const [selectedBookId, setSelectedBookId] = useState<number>(initialBookId ?? books[0]?.id ?? 1);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterNum, setChapterNum] = useState<number>(initialChapter ?? 1);
  const [versesState, setVersesState] = useState<{ key: string | null; list: Verse[] }>({
    key: null,
    list: [],
  });
  const [verseNum, setVerseNum] = useState<number>(initialVerse ?? 1);

  const bookId =
    books.length > 0 && !books.some((b) => b.id === selectedBookId)
      ? books[0].id
      : selectedBookId;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetchChapters(bookId, controller.signal)
      .then((chs) => {
        if (!active) return;
        setChapters(chs);
        if (chs.length > 0 && !chs.some((c) => c.number === chapterNum)) {
          setChapterNum(chs[0].number);
        }
      })
      .catch(() => {
        if (active) setChapters([]);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [bookId, chapterNum]);

  const currentChapterObj = chapters.find((c) => c.number === chapterNum) ?? chapters[0];
  const expectedKey =
    currentChapterObj && activeTranslation
      ? `${currentChapterObj.id}:${activeTranslation.id}`
      : null;

  useEffect(() => {
    if (!currentChapterObj || !activeTranslation || !expectedKey) return;
    let active = true;
    const controller = new AbortController();
    fetchVerses(currentChapterObj.id, activeTranslation.id, controller.signal)
      .then((vs) => {
        if (!active) return;
        setVersesState({ key: expectedKey, list: vs });
        if (vs.length > 0 && !vs.some((v) => v.number === verseNum)) {
          setVerseNum(vs[0].number);
        }
      })
      .catch(() => {
        if (active) {
          setVersesState({ key: expectedKey, list: [] });
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [currentChapterObj, activeTranslation, expectedKey, verseNum]);

  const verses = versesState.key === expectedKey ? versesState.list : [];
  const loading = Boolean(expectedKey && versesState.key !== expectedKey);

  const bookObj = books.find((b) => b.id === bookId);
  const selectedVerseObj = verses.find((v) => v.number === verseNum) ?? verses[0];

  function handleConfirm() {
    if (!bookObj || !selectedVerseObj) return;
    onSelect({
      bookId: bookObj.id,
      bookName: bookObj.name,
      chapter: chapterNum,
      verse: selectedVerseObj.number,
      reference: `${bookObj.name} ${chapterNum}:${selectedVerseObj.number}`,
      translation: activeTranslation?.abbreviation ?? "KJV",
      text: selectedVerseObj.text,
    });
  }

  return createPortal(
    <div
      className="fixed inset-0 z-1000 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-surface-1 border border-border-gray-1 card-shadow overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-gray-1">
          <div className="flex items-center gap-2">
            <BookOpen size={16} className="text-text-brand" />
            <h2 className="text-sm font-semibold text-text-primary">Insert Scripture Passage</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-2 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Book
              </span>
              <select
                value={bookId}
                onChange={(e) => {
                  setSelectedBookId(Number(e.target.value));
                  setChapterNum(1);
                  setVerseNum(1);
                }}
                className="h-9 px-2.5 rounded-xl bg-surface-0 border border-border-gray-1 text-sm text-text-primary outline-none focus:border-border-brand"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Chapter
              </span>
              <select
                value={chapterNum}
                onChange={(e) => {
                  setChapterNum(Number(e.target.value));
                  setVerseNum(1);
                }}
                className="h-9 px-2.5 rounded-xl bg-surface-0 border border-border-gray-1 text-sm text-text-primary outline-none focus:border-border-brand"
              >
                {chapters.map((c) => (
                  <option key={c.id} value={c.number}>
                    Chapter {c.number}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Verse
              </span>
              <select
                value={verseNum}
                onChange={(e) => setVerseNum(Number(e.target.value))}
                className="h-9 px-2.5 rounded-xl bg-surface-0 border border-border-gray-1 text-sm text-text-primary outline-none focus:border-border-brand"
              >
                {verses.map((v) => (
                  <option key={v.id} value={v.number}>
                    Verse {v.number}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Live verse preview */}
          <div className="p-4 rounded-xl bg-surface-0 border border-border-gray-1 min-h-24 flex flex-col justify-center gap-1.5">
            {loading ? (
              <p className="text-xs text-text-muted">Loading scripture…</p>
            ) : selectedVerseObj && bookObj ? (
              <>
                <p
                  className="text-sm text-text-primary leading-relaxed italic"
                  style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                >
                  &ldquo;{selectedVerseObj.text}&rdquo;
                </p>
                <p className="text-xs font-semibold text-text-brand">
                  {bookObj.name} {chapterNum}:{selectedVerseObj.number}
                  {activeTranslation ? ` · ${activeTranslation.abbreviation}` : ""}
                </p>
              </>
            ) : (
              <p className="text-xs text-text-muted">Select a book, chapter, and verse.</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border-gray-1 bg-surface-0/50">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="brand"
            size="sm"
            icon={Check}
            isDisabled={!selectedVerseObj}
            onClick={handleConfirm}
          >
            Insert Verse
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
