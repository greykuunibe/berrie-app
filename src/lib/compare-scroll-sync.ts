let syncing = false;
let mainEl: HTMLDivElement | null = null;
let compareEl: HTMLDivElement | null = null;

export function registerMainScroll(el: HTMLDivElement | null) { mainEl = el; }
export function registerCompareScroll(el: HTMLDivElement | null) { compareEl = el; }

export function onMainScroll() {
  if (syncing || !mainEl || !compareEl) return;
  const max = mainEl.scrollHeight - mainEl.clientHeight;
  if (max <= 0) return;
  const ratio = mainEl.scrollTop / max;
  syncing = true;
  compareEl.scrollTop = ratio * (compareEl.scrollHeight - compareEl.clientHeight);
  requestAnimationFrame(() => { syncing = false; });
}

export function onCompareScroll() {
  if (syncing || !mainEl || !compareEl) return;
  const max = compareEl.scrollHeight - compareEl.clientHeight;
  if (max <= 0) return;
  const ratio = compareEl.scrollTop / max;
  syncing = true;
  mainEl.scrollTop = ratio * (mainEl.scrollHeight - mainEl.clientHeight);
  requestAnimationFrame(() => { syncing = false; });
}
