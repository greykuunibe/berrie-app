import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BookCategory, Testament } from "@/types";

type NavSection = "bible" | "notes" | "resources" | "search" | "settings";

interface UIStore {
  activeSection: NavSection;
  isSidebarCollapsed: boolean;
  theme: "light" | "dark" | "system";

  // BibleLibrary view state
  bibleLibraryTestament: Testament;
  bibleLibraryCategory: BookCategory | null;
  favoriteBookIds: number[];
  bookCoverColors: Record<number, string>;

  setActiveSection: (section: NavSection) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTheme: (theme: "light" | "dark" | "system") => void;
  setBibleLibraryTestament: (testament: Testament) => void;
  setBibleLibraryCategory: (category: BookCategory | null) => void;
  toggleFavoriteBook: (bookId: number) => void;
  setBookCoverColor: (bookId: number, color: string | null) => void;
}

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      activeSection: "bible",
      isSidebarCollapsed: false,
      theme: "system",
      bibleLibraryTestament: "OT",
      bibleLibraryCategory: "Law",
      favoriteBookIds: [],
      bookCoverColors: {},

      setActiveSection: (section) => set({ activeSection: section }),
      toggleSidebar: () =>
        set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
      setTheme: (theme) => set({ theme }),
      setBibleLibraryTestament: (testament) =>
        set({ bibleLibraryTestament: testament }),
      setBibleLibraryCategory: (category) =>
        set({ bibleLibraryCategory: category }),
      toggleFavoriteBook: (bookId) =>
        set((state) => ({
          favoriteBookIds: state.favoriteBookIds.includes(bookId)
            ? state.favoriteBookIds.filter((id) => id !== bookId)
            : [...state.favoriteBookIds, bookId],
        })),
      setBookCoverColor: (bookId, color) =>
        set((state) => {
          const next = { ...state.bookCoverColors };
          if (!color) delete next[bookId];
          else next[bookId] = color;
          return { bookCoverColors: next };
        }),
    }),
    {
      name: "berrie-ui-prefs-v1",
      partialize: (state) => ({
        favoriteBookIds: state.favoriteBookIds,
        bookCoverColors: state.bookCoverColors,
      }),
    },
  ),
);
