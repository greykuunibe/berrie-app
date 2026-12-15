import { create } from "zustand";
import type { Book, Chapter, Verse, Translation } from "@/types";
import {
  fetchBooks,
  fetchChapters,
  fetchVerses,
  fetchTranslations,
  getCachedVerses,
} from "@/lib/bible.service";

interface BibleStore {
  // State
  books: Book[];
  currentBook: Book | null;
  currentChapter: Chapter | null;
  chapters: Chapter[];
  verses: Verse[];
  translations: Translation[];
  activeTranslation: Translation | null;
  isLoadingBooks: boolean;
  isLoadingChapters: boolean;
  isLoadingVerses: boolean;
  isLoadingTranslations: boolean;
  booksError: string | null;
  error: string | null;

  // Actions
  loadBooks: () => Promise<void>;
  loadChapters: (bookId: number) => Promise<void>;
  loadVerses: (chapterId: number) => Promise<void>;
  loadTranslations: () => Promise<void>;
  selectBook: (book: Book) => void;
  selectChapter: (chapter: Chapter) => void;
  setActiveTranslation: (translation: Translation) => void;
  clearError: () => void;
}

// Monotonic sequence counters prevent out-of-order async responses from overwriting newer state.
let chaptersReqSeq = 0;
let versesReqSeq = 0;

export const useBibleStore = create<BibleStore>((set, get) => ({
  books: [],
  currentBook: null,
  currentChapter: null,
  chapters: [],
  verses: [],
  translations: [],
  activeTranslation: null,
  isLoadingBooks: false,
  isLoadingChapters: false,
  isLoadingVerses: false,
  isLoadingTranslations: false,
  booksError: null,
  error: null,

  loadBooks: async () => {
    if (get().isLoadingBooks || get().books.length > 0) return;
    set({ isLoadingBooks: true, booksError: null });
    try {
      const books = await fetchBooks();
      set({ books, booksError: null, isLoadingBooks: false });
    } catch (err) {
      console.error("[bible] loadBooks failed:", err);
      set({ booksError: (err as Error).message, isLoadingBooks: false });
    }
  },

  loadChapters: async (bookId: number) => {
    const reqId = ++chaptersReqSeq;
    set({ isLoadingChapters: true, error: null });
    try {
      const chapters = await fetchChapters(bookId);
      if (reqId !== chaptersReqSeq) return;
      set({ chapters, isLoadingChapters: false });
    } catch (err) {
      if (reqId !== chaptersReqSeq) return;
      set({ error: (err as Error).message, isLoadingChapters: false });
    }
  },

  loadVerses: async (chapterId: number) => {
    const { activeTranslation } = get();
    if (!activeTranslation) return;

    const cached = getCachedVerses(chapterId, activeTranslation.id);
    if (cached) {
      set({ verses: cached, isLoadingVerses: false, error: null });
      return;
    }

    const reqId = ++versesReqSeq;
    set({ isLoadingVerses: true, error: null, verses: [] });
    try {
      const verses = await fetchVerses(chapterId, activeTranslation.id);
      if (reqId !== versesReqSeq) return;
      set({ verses, isLoadingVerses: false });
    } catch (err) {
      if (reqId !== versesReqSeq) return;
      set({ error: (err as Error).message, isLoadingVerses: false });
    }
  },

  loadTranslations: async () => {
    if (get().isLoadingTranslations || get().translations.length > 0) return;
    set({ isLoadingTranslations: true });
    try {
      const translations = await fetchTranslations();
      const existing = get().activeTranslation;
      const activeTranslation =
        existing ??
        translations.find((t) => t.abbreviation === "KJV") ??
        translations[0] ??
        null;
      set({ translations, activeTranslation, isLoadingTranslations: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoadingTranslations: false });
    }
  },

  selectBook: (book) => {
    if (get().currentBook?.id === book.id) return;
    chaptersReqSeq++;
    versesReqSeq++;
    set({ currentBook: book, currentChapter: null, chapters: [], verses: [] });
  },

  selectChapter: (chapter) => {
    versesReqSeq++;
    set({ currentChapter: chapter, verses: [] });
  },

  // Do NOT clear verseCache — keys already include translationId (`${translationId}:${chapterId}`).
  setActiveTranslation: (translation) => {
    versesReqSeq++;
    set({ activeTranslation: translation, verses: [] });
  },

  clearError: () => set({ error: null }),
}));
