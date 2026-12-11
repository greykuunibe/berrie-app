import { useEffect } from "react";
import { useNotesStore } from "@/stores/notes.store";

export function useNotes() {
  const store = useNotesStore();

  // Auto-load notes on first use using live store snapshot
  useEffect(() => {
    const state = useNotesStore.getState();
    if (state.notes.length === 0 && !state.isLoadingNotes) {
      void state.loadNotes();
    }
  }, []);

  // Auto-load blocks when a note is selected
  useEffect(() => {
    const state = useNotesStore.getState();
    if (state.currentNote && state.blocks.length === 0 && !state.isLoadingBlocks) {
      void state.loadBlocks(state.currentNote.id);
    }
  }, [store.currentNote]);

  return store;
}
