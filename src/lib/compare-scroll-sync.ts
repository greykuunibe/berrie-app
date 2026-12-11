export interface CompareScrollController {
  registerMainScroll: (el: HTMLDivElement | null) => void;
  registerCompareScroll: (el: HTMLDivElement | null) => void;
  onMainScroll: () => void;
  onCompareScroll: () => void;
  dispose: () => void;
}

/**
 * Creates a per-Reader scroll sync controller instead of mutating module-level
 * globals, avoiding cross-tab ref collisions and StrictMode leaks.
 */
export function createCompareScrollSync(): CompareScrollController {
  let syncing = false;
  let rafId = 0;
  let mainEl: HTMLDivElement | null = null;
  let compareEl: HTMLDivElement | null = null;

  function scheduleUnlock() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      syncing = false;
      rafId = 0;
    });
  }

  return {
    registerMainScroll(el) {
      mainEl = el;
    },
    registerCompareScroll(el) {
      compareEl = el;
    },
    onMainScroll() {
      if (syncing || !mainEl || !compareEl) return;
      const max = mainEl.scrollHeight - mainEl.clientHeight;
      if (max <= 0) return;
      const ratio = mainEl.scrollTop / max;
      syncing = true;
      compareEl.scrollTop = ratio * (compareEl.scrollHeight - compareEl.clientHeight);
      scheduleUnlock();
    },
    onCompareScroll() {
      if (syncing || !mainEl || !compareEl) return;
      const max = compareEl.scrollHeight - compareEl.clientHeight;
      if (max <= 0) return;
      const ratio = compareEl.scrollTop / max;
      syncing = true;
      mainEl.scrollTop = ratio * (mainEl.scrollHeight - mainEl.clientHeight);
      scheduleUnlock();
    },
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      syncing = false;
      mainEl = null;
      compareEl = null;
    },
  };
}
