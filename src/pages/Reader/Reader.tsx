import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { AnimatePresence, motion } from "motion/react";
import { useBible } from "@/hooks/useBible";
import { fetchVerses } from "@/lib/bible.service";
import { ChapterBlock, ReaderLeftPanel, ResourcesPanelContent, ResourcesPanelActions, ChapterPanelActions } from "@components/bible";
import { ConnectionError } from "@components/primitives";
import { useResourcesStore } from "@/stores/resources.store";
import { registerMainScroll, onMainScroll } from "@/lib/compare-scroll-sync";
import { useAnnotationStore } from "@/stores/annotation.store";
import { useTabsStore } from "@/stores/tabs.store";
import { useReaderUIStore } from "@/stores/readerUI.store";
import { useSidePanelStore } from "@/stores/sidePanel.store";
import type { Chapter, Verse } from "@/types";

type ChapterVerses = { chapter: Chapter; verses: Verse[] };

const EMPTY_VERSE_RANGES: { from: number; to: number }[] = [];

function posKey(bookId: string) {
  return `berrie-pos-${bookId}`;
}

interface ReaderProps {
  tabId?: string;
  bookId?: string;
}

export function Reader({ tabId, bookId }: ReaderProps) {
  const savedChapter = bookId ? localStorage.getItem(`berrie-pos-${bookId}`) : null;
  const chParam = savedChapter ?? "1";

  const updateTabParams = useTabsStore((s) => s.updateTabParams);
  const openTab = useTabsStore((s) => s.openTab);

  const { books, chapters, currentBook, activeTranslation, selectBook } =
    useBible();

  const [allChapterVerses, setAllChapterVerses] = useState<ChapterVerses[]>([]);
  const [isLoadingAll, setIsLoadingAll] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [searchMatch, setSearchMatch] = useState<{ query: string; chapter: number; verse: number; start: number; end: number } | null>(null);

  // Never clears during transitions — bridges the window where the store resets chapters to []
  const [stableChapters, setStableChapters] = useState<Chapter[]>([]);
  useEffect(() => {
    if (chapters.length > 0 && chapters[0]?.book_id === Number(bookId)) {
      setStableChapters(chapters);
    }
  }, [chapters]);

  const chapterRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const visibleChapters = useRef<Set<number>>(new Set());
  const [activeChapter, setActiveChapter] = useState<number>(Number(chParam));
  // Ref to the inner scroll container (not main — Reader owns its own scroll)
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const panelOpen    = useSidePanelStore((s) => s.content !== null);
  const closePanel   = useSidePanelStore((s) => s.close);
  const _commentaryVerseRanges = useResourcesStore((s) => s.activeCommentaryVerseRanges);
  const commentaryVerseRanges = panelOpen ? _commentaryVerseRanges : EMPTY_VERSE_RANGES;
  const activeTab = useResourcesStore((s) => s.activeTab);
  const dimCenter = panelOpen && activeTab === "compare";
  // Register main scroll container + bidirectional compare sync
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    registerMainScroll(container);
    return () => registerMainScroll(null);
  }, []);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !panelOpen || activeTab !== "compare") return;
    const handler = () => onMainScroll();
    container.addEventListener("scroll", handler, { passive: true });
    return () => container.removeEventListener("scroll", handler);
  }, [panelOpen, activeTab]);

  // Sync chapter content scroll when commentary verse ranges change — scroll to topmost visible entry
  useEffect(() => {
    if (!commentaryVerseRanges.length || !panelOpen) return;
    const topmost = commentaryVerseRanges.reduce((a, b) => a.from <= b.from ? a : b);
    const el = scrollContainerRef.current?.querySelector(
      `[data-chapter="${activeChapter}"][data-verse="${topmost.from}"]`
    ) as HTMLElement | null;
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [JSON.stringify(commentaryVerseRanges)]);
  const leftPanelOpen  = useReaderUIStore((s) => s.leftPanelOpen);
  const toggleLeftPanel = useReaderUIStore((s) => s.toggleLeftPanel);
  const isCompact      = !useMediaQuery("(min-width: 1024px)");
  const containerPx    = panelOpen ? "3rem" : "6rem";

  // Auto-close both panels when viewport shrinks below desktop breakpoint
  useEffect(() => {
    if (!isCompact) return;
    if (leftPanelOpen) toggleLeftPanel();
    closePanel();
  }, [isCompact]);

  const book = books.find((b) => b.id === Number(bookId));

  // ── Resource loading ─────────────────────────────────────────────────────────
  const loadCommentaries = useResourcesStore((s) => s.loadCommentaries);
  const loadCommentaryForChapter = useResourcesStore((s) => s.loadCommentaryForChapter);
  const prefetchCommentaryForChapter = useResourcesStore((s) => s.prefetchCommentaryForChapter);
  const hasCommentaries = useResourcesStore((s) => s.commentaries.length > 0);
  const loadCrossRefsForChapter = useResourcesStore((s) => s.loadCrossRefsForChapter);
  const prefetchCrossRefsForChapter = useResourcesStore((s) => s.prefetchCrossRefsForChapter);
  const loadAnnotationChapter = useAnnotationStore((s) => s.loadChapter);

  const stableChaptersRef = useRef(stableChapters);
  stableChaptersRef.current = stableChapters;
  // Track the last chapter ID we triggered a load for to avoid duplicate concurrent fetches (B2)
  const lastCommentaryChapterRef = useRef<number | null>(null);
  // Suppress IntersectionObserver updates during programmatic scrolls
  const isScrollingProgrammatically = useRef(false);
  const scrollLockTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  async function loadCommentaryForActive() {
    if (!activeChapter) return;
    const chapter = stableChaptersRef.current.find((c) => c.number === activeChapter);
    if (!chapter) return;
    if (lastCommentaryChapterRef.current === chapter.id) return;
    lastCommentaryChapterRef.current = chapter.id;
    try {
      if (!hasCommentaries) await loadCommentaries();
      await loadCommentaryForChapter(chapter.id);
      if (book) void loadCrossRefsForChapter(book.id, activeChapter);
    } finally {
      lastCommentaryChapterRef.current = null;
    }
  }

  // Fire when stableChapters first become available (initial load)
  useEffect(() => {
    if (stableChapters.length) loadCommentaryForActive();
  }, [stableChapters.length]);

  // Re-trigger when the resources panel opens so it always shows fresh data
  useEffect(() => {
    if (panelOpen && stableChapters.length) {
      lastCommentaryChapterRef.current = null;
      loadCommentaryForActive();
    }
  }, [panelOpen]);

  // Fire when the user scrolls to a different chapter
  useEffect(() => {
    if (stableChapters.length) loadCommentaryForActive();
  }, [activeChapter]);

  // Prefetch adjacent chapters so commentary is ready before the user scrolls there
  useEffect(() => {
    if (!activeChapter || !stableChapters.length) return;
    [activeChapter - 1, activeChapter + 1].forEach(n => {
      const ch = stableChaptersRef.current.find(c => c.number === n);
      if (ch) prefetchCommentaryForChapter(ch.id);
      if (book) prefetchCrossRefsForChapter(book.id, n);
    });
  }, [activeChapter]);

  // Select the book when landing on this route
  useEffect(() => {
    if (book && currentBook?.id !== book.id) selectBook(book);
  }, [book?.id]);

  // Reset stale verse data when the book changes — stableChapters is intentionally NOT cleared
  useEffect(() => {
    setAllChapterVerses([]);
    setIsLoadingAll(true);
    visibleChapters.current.clear();
    chapterRefs.current.clear();
  }, [bookId]);

  // Load ALL chapters' verses (re-runs when chapters or translation change)
  useEffect(() => {
    if (!chapters.length || !activeTranslation) return;
    // Only fetch when chapters belong to the current book
    if (chapters[0]?.book_id !== Number(bookId)) return;

    let cancelled = false;
    setIsLoadingAll(true);
    setLoadError(false);

    Promise.all(
      chapters.map((ch) =>
        fetchVerses(ch.id, activeTranslation.id).then((v) => ({
          chapter: ch,
          verses: v,
        })),
      ),
    )
      .then((results) => {
        if (cancelled) return; // navigation happened before this resolved
        const sorted = results.sort(
          (a, b) => a.chapter.number - b.chapter.number,
        );
        setAllChapterVerses(sorted);
        setIsLoadingAll(false);
        // Eagerly load annotations for all chapters — deduped in the store
        if (book) sorted.forEach(r => { if (r.verses.length > 0) loadAnnotationChapter(book.id, r.chapter.number); });

        const target = Number(chParam);
        setActiveChapter(target);
        setTimeout(() => {
          if (cancelled) return;
          const el = chapterRefs.current.get(target);
          if (!el) return;
          if (target === 1) {
            scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            el.scrollIntoView({ behavior: "smooth" });
          }
        }, 50);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("[Reader] failed to load verses:", err);
        setIsLoadingAll(false);
        setLoadError(true);
      });

    return () => {
      cancelled = true; // discard if chapters or translation changed before this resolved
    };
  }, [bookId, chapters.length, activeTranslation?.id]);

  // Persist active chapter and sync to tab params as user scrolls
  useEffect(() => {
    if (!bookId || !activeChapter) return;
    localStorage.setItem(posKey(bookId), String(activeChapter));
    if (tabId) updateTabParams(tabId, { chapter: String(activeChapter) });
  }, [activeChapter]);

  // IntersectionObserver — track topmost visible chapter
  useEffect(() => {
    if (allChapterVerses.length === 0) return;

    const observers: IntersectionObserver[] = [];
    chapterRefs.current.forEach((el, chNum) => {
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            visibleChapters.current.add(chNum);
          } else {
            visibleChapters.current.delete(chNum);
          }
          const visible = [...visibleChapters.current];
          if (visible.length > 0 && !isScrollingProgrammatically.current) {
            setActiveChapter(Math.min(...visible));
          }
        },
        { threshold: 0.01 },
      );
      observer.observe(el);
      observers.push(observer);
    });

    return () => observers.forEach((o) => o.disconnect());
  }, [allChapterVerses.length]);


  function chapterAtTop(): number | null {
    const container = scrollContainerRef.current;
    if (!container) return null;
    const containerTop = container.getBoundingClientRect().top;
    let best: number | null = null;
    let bestDist = Infinity;
    chapterRefs.current.forEach((el, chNum) => {
      const dist = Math.abs(el.getBoundingClientRect().top - containerTop);
      if (dist < bestDist) { bestDist = dist; best = chNum; }
    });
    return best;
  }

  function scrollToChapter(n: number) {
    isScrollingProgrammatically.current = true;
    clearTimeout(scrollLockTimeout.current);

    const container = scrollContainerRef.current;
    const el = chapterRefs.current.get(n);
    if (!container || !el) return;

    if (n === 1) {
      container.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const containerTop = container.getBoundingClientRect().top;
      const elTop = el.getBoundingClientRect().top;
      const target = container.scrollTop + (elTop - containerTop) - 32; // 32px = scroll-mt-8
      container.scrollTo({ top: target, behavior: "smooth" });
    }
    setActiveChapter(n);

    scrollLockTimeout.current = setTimeout(() => {
      setActiveChapter(chapterAtTop() ?? n);
      isScrollingProgrammatically.current = false;
    }, 1000);
  }

  function scrollToVerse(chapter: number, verse: number, match?: { query: string; start: number; end: number }) {
    scrollToChapter(chapter);
    if (match) {
      setSearchMatch({ query: match.query, chapter, verse, start: match.start, end: match.end });
    }
    if (verse <= 1) return;
    setTimeout(() => {
      const el = scrollContainerRef.current?.querySelector(
        `[data-chapter="${chapter}"][data-verse="${verse}"]`
      ) as HTMLElement | null;
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  }

  const setReaderUI = useReaderUIStore((s) => s.setReaderUI);
  const clearReaderUI = useReaderUIStore((s) => s.clearReaderUI);

  useEffect(() => {
    if (stableChapters.length === 0) return;
    setReaderUI(stableChapters.map((c) => c.number), activeChapter, scrollToChapter);
  }, [stableChapters, activeChapter]);

  useEffect(() => () => clearReaderUI(), []);

  // Keyboard navigation — ← → switch books, Shift+↑↓ change chapter
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!book) return;

      if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = books.find((b) => b.book_order === book.book_order - 1);
        if (prev) openTab({ type: "reader", label: prev.name, params: { bookId: String(prev.id) } }, { replace: true });
      } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === "ArrowRight") {
        e.preventDefault();
        const next = books.find((b) => b.book_order === book.book_order + 1);
        if (next) openTab({ type: "reader", label: next.name, params: { bookId: String(next.id) } }, { replace: true });
      } else if (e.shiftKey && e.key === "ArrowDown") {
        e.preventDefault();
        const idx = chapters.findIndex((c) => c.number === activeChapter);
        if (idx < chapters.length - 1) scrollToChapter(chapters[idx + 1].number);
      } else if (e.shiftKey && e.key === "ArrowUp") {
        e.preventDefault();
        const idx = chapters.findIndex((c) => c.number === activeChapter);
        if (idx > 0) scrollToChapter(chapters[idx - 1].number);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [books, book, chapters, activeChapter, openTab]);

  if (!book) return null;


  return (
    <div className="flex bg-surface-0 h-full pb-2 overflow-hidden">
      {/* Left panel — desktop inline */}
      <AnimatePresence initial={false}>
        {!isCompact && leftPanelOpen && (
          <motion.div
            key="left-panel"
            initial={{ width: 0 }}
            animate={{ width: "18rem" }}
            exit={{ width: 0 }}
            transition={{ type: "spring", duration: 0.35, bounce: 0 }}
            className="shrink-0 overflow-hidden"
          >
            <ReaderLeftPanel
              bookId={book.id}
              bookName={book.name}
              bookOrder={book.book_order}
              chapterNumbers={stableChapters.map(c => c.number)}
              verseTextMap={Object.fromEntries(
                allChapterVerses.flatMap(({ chapter, verses }) =>
                  verses.map(v => [`${chapter.number}:${v.number}`, v.text])
                )
              )}
              currentChapter={activeChapter}
              onScrollToVerse={scrollToVerse}
              onSearchClear={() => setSearchMatch(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center: scrollable chapter content */}
      <div className="relative flex-3 min-w-0 h-full mx-2 overflow-hidden bg-surface-1 border border-border-gray-1 shadow-md rounded-3xl">
        {/* floating header */}
        <div className="absolute top-0 inset-x-0 z-10 flex items-center justify-end p-2">
          <ChapterPanelActions />
        </div>
        <div ref={scrollContainerRef} className="h-full overflow-y-auto scrollbar-none" style={{ paddingLeft: containerPx, paddingRight: containerPx }}>
          {loadError ? (
            <ConnectionError onRetry={() => { setLoadError(false); setIsLoadingAll(true); }} />
          ) : null}
          <div className="flex flex-col px-2 pt-12 gap-8 max-w-200 mx-auto w-full pb-16">
            {stableChapters.map((chapter) => {
              const found = allChapterVerses.find((acv) => acv.chapter.id === chapter.id);
              const cv = found?.verses ?? [];
              return (
                <div
                  key={chapter.id}
                  className="scroll-mt-8"
                  ref={(el) => {
                    if (el) chapterRefs.current.set(chapter.number, el);
                  }}
                >
                  <ChapterBlock
                    bookId={book.id}
                    chapterNumber={chapter.number}
                    verses={cv}
                    isActive={chapter.number === activeChapter}
                    isLoading={isLoadingAll}
                    isEmpty={!isLoadingAll && !!found && cv.length === 0}
                    searchQuery={searchMatch?.query}
                    searchMatch={searchMatch?.chapter === chapter.number ? { verse: searchMatch.verse, start: searchMatch.start, end: searchMatch.end } : undefined}
                    commentaryVerseRanges={commentaryVerseRanges}
                    dimText={dimCenter}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Resources right panel — desktop inline */}
      <AnimatePresence initial={false}>
        {!isCompact && panelOpen && (
          <motion.div
            key="right-panel"
            initial={{ maxWidth: 0 }}
            animate={{ maxWidth: "100vw" }}
            exit={{ maxWidth: 0 }}
            transition={{ type: "spring", duration: 0.35, bounce: 0 }}
            className="relative flex-3 min-w-0 h-full overflow-hidden mr-2 shadow-md rounded-3xl border border-border-gray-1 bg-surface-1"
          >
            <div className="absolute top-0 inset-x-0 z-10 flex items-center p-2">
              <ResourcesPanelActions />
            </div>
            <div className="h-full overflow-hidden" style={{ paddingLeft: containerPx, paddingRight: containerPx }}>
              <ResourcesPanelContent />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Left drawer backdrop */}
      <AnimatePresence>
        {isCompact && leftPanelOpen && (
          <motion.div
            key="left-backdrop"
            className="fixed inset-0 z-40 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={toggleLeftPanel}
          />
        )}
      </AnimatePresence>

      {/* Left panel drawer */}
      <AnimatePresence>
        {isCompact && leftPanelOpen && (
          <motion.div
            key="left-drawer"
            className="fixed bottom-0 inset-x-0 z-50 flex flex-col bg-surface-1 rounded-t-3xl border-t border-border-gray-1 shadow-2xl overflow-hidden"
            style={{ height: "80svh" }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", duration: 0.4, bounce: 0 }}
          >
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-border-gray-1" />
            </div>
            <div className="flex-1 overflow-hidden">
              <ReaderLeftPanel
                bookId={book.id}
                bookName={book.name}
                bookOrder={book.book_order}
                chapterNumbers={stableChapters.map(c => c.number)}
                verseTextMap={Object.fromEntries(
                  allChapterVerses.flatMap(({ chapter, verses }) =>
                    verses.map(v => [`${chapter.number}:${v.number}`, v.text])
                  )
                )}
                currentChapter={activeChapter}
                onScrollToVerse={(ch, v, m) => { scrollToVerse(ch, v, m); toggleLeftPanel(); }}
                onSearchClear={() => setSearchMatch(null)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right drawer backdrop */}
      <AnimatePresence>
        {isCompact && panelOpen && (
          <motion.div
            key="right-backdrop"
            className="fixed inset-0 z-40 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closePanel}
          />
        )}
      </AnimatePresence>

      {/* Resources right drawer */}
      <AnimatePresence>
        {isCompact && panelOpen && (
          <motion.div
            key="right-drawer"
            className="fixed bottom-0 inset-x-0 z-50 flex flex-col bg-surface-1 rounded-t-3xl border-t border-border-gray-1 shadow-2xl overflow-hidden"
            style={{ height: "80svh" }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", duration: 0.4, bounce: 0 }}
          >
            <div className="flex items-center px-4 pt-3 pb-1 shrink-0">
              <div className="flex-1" />
              <div className="w-10 h-1 rounded-full bg-border-gray-1" />
              <div className="flex-1 flex justify-end">
                <ResourcesPanelActions />
              </div>
            </div>
            <div className="flex-1 overflow-hidden">
              <ResourcesPanelContent />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
