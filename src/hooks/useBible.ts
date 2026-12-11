import { useEffect } from "react";
import { useBibleStore } from "@/stores/bible.store";

/**
 * Bootstraps Bible metadata (books + translations) once via deduplicated store actions
 * without forcing components to subscribe to the entire store unless they opt in.
 */
export function useBibleBootstrap() {
  useEffect(() => {
    const state = useBibleStore.getState();
    if (state.books.length === 0 && !state.isLoadingBooks) {
      void state.loadBooks();
    }
    if (state.translations.length === 0 && !state.isLoadingTranslations) {
      void state.loadTranslations();
    }
  }, []);
}

export function useBible() {
  const store = useBibleStore();

  useBibleBootstrap();

  // Auto-load chapters when a book is selected
  useEffect(() => {
    const state = useBibleStore.getState();
    if (state.currentBook && state.chapters.length === 0 && !state.isLoadingChapters) {
      void state.loadChapters(state.currentBook.id);
    }
  }, [store.currentBook]);

  // Auto-load verses when a chapter or translation changes
  useEffect(() => {
    const state = useBibleStore.getState();
    if (state.currentChapter && state.verses.length === 0 && !state.isLoadingVerses) {
      void state.loadVerses(state.currentChapter.id);
    }
  }, [store.currentChapter, store.activeTranslation]);

  return store;
}
