import { create } from "zustand";
import { searchVerses } from "@/lib/search.service";
import type { VerseSearchResult } from "@/lib/search.service";

interface SearchStore {
  // State
  query: string;
  results: VerseSearchResult[];
  activeTranslation: string;
  isSearching: boolean;
  error: string | null;

  // Actions
  search: (query: string, translation?: string) => Promise<void>;
  setQuery: (query: string) => void;
  setActiveTranslation: (translation: string) => void;
  clearResults: () => void;
  clearError: () => void;
}

let searchReqSeq = 0;
let activeSearchController: AbortController | null = null;

export const useSearchStore = create<SearchStore>((set, get) => ({
  query: "",
  results: [],
  activeTranslation: "KJV",
  isSearching: false,
  error: null,

  search: async (query: string, translation?: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    activeSearchController?.abort();
    const controller = new AbortController();
    activeSearchController = controller;
    const reqId = ++searchReqSeq;

    const targetTranslation = translation ?? get().activeTranslation;

    set({
      query,
      isSearching: true,
      error: null,
      activeTranslation: targetTranslation,
    });

    try {
      const results = await searchVerses(trimmed, targetTranslation, 30, controller.signal);
      if (reqId !== searchReqSeq) return;
      set({ results, isSearching: false });
    } catch (err) {
      if (reqId !== searchReqSeq || controller.signal.aborted) return;
      set({ error: (err as Error).message, isSearching: false });
    }
  },

  setQuery: (query) => set({ query }),
  setActiveTranslation: (translation) => set({ activeTranslation: translation }),
  clearResults: () => {
    activeSearchController?.abort();
    activeSearchController = null;
    searchReqSeq++;
    set({ results: [], query: "", isSearching: false });
  },
  clearError: () => set({ error: null }),
}));
