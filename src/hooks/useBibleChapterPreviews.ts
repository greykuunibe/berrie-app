import { useEffect, useState } from "react";
import { fetchChaptersBatch, fetchVersesBatch } from "@/lib/bible.service";
import { useBibleStore } from "@/stores/bible.store";
import type { Chapter } from "@/types";

export function useBibleChapterPreviews(bookIds: readonly number[]) {
  const translationId = useBibleStore((state) => state.activeTranslation?.id);
  const loadTranslations = useBibleStore((state) => state.loadTranslations);
  const [previewsByBookId, setPreviewsByBookId] = useState<Record<number, string>>({});
  const bookIdsKey = [...new Set(bookIds)].sort((a, b) => a - b).join(",");

  useEffect(() => {
    if (bookIdsKey && !translationId) void loadTranslations();
  }, [bookIdsKey, loadTranslations, translationId]);

  useEffect(() => {
    if (!translationId || !bookIdsKey) return;

    let isCurrent = true;
    const requestedTranslationId = translationId;
    const requestedBookIds = bookIdsKey.split(",").map(Number);

    async function loadPreviews() {
      try {
        const chaptersByBook = await fetchChaptersBatch(requestedBookIds);
        const firstChapters = requestedBookIds
          .map((bookId) => chaptersByBook.get(bookId)?.find((chapter) => chapter.number === 1))
          .filter((chapter): chapter is Chapter => chapter !== undefined);

        if (firstChapters.length === 0) return;

        const versesByChapter = await fetchVersesBatch(
          firstChapters.map((chapter) => chapter.id),
          requestedTranslationId,
        );
        if (!isCurrent) return;

        const nextPreviews: Record<number, string> = {};
        for (const chapter of firstChapters) {
          const text = (versesByChapter.get(chapter.id) ?? [])
            .map((verse) => verse.text)
            .join(" ");
          if (text) nextPreviews[chapter.book_id] = text;
        }

        setPreviewsByBookId((current) => ({ ...current, ...nextPreviews }));
      } catch {
        // Chapter previews are supplemental; keep the covers usable offline or on fetch failure.
      }
    }

    void loadPreviews();
    return () => {
      isCurrent = false;
    };
  }, [bookIdsKey, translationId]);

  return previewsByBookId;
}
