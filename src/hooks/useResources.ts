import { useEffect } from "react";
import { useResourcesStore } from "@/stores/resources.store";

export function useResources() {
  const store = useResourcesStore();

  // Auto-load commentaries on first use using live store snapshot
  useEffect(() => {
    const state = useResourcesStore.getState();
    if (state.commentaries.length === 0) {
      void state.loadCommentaries();
    }
  }, []);

  return store;
}
