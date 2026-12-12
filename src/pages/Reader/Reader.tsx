import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { AnimatePresence, motion } from "motion/react";
import { useBibleBootstrap } from "@/hooks/useBible";
import { useBibleStore } from "@/stores/bible.store";
import { fetchBookVerses } from "@/lib/bible.service";
import { ChapterBlock, ReaderLeftPanel, ResourcesPanelContent, ResourcesPanelActions, ChapterPanelActions } from "@components/bible";
import { ConnectionError } from "@components/primitives";
import { useResourcesStore } from "@/stores/resources.store";
import { createCompareScrollSync, type CompareScrollController } from "@/lib/compare-scroll-sync";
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
  useBibleBootstrap();

  const savedChapter = bookId ? localStorage.getItem(posKey(bookId)) : null;
  const chParam = savedChapter ?? "1";
  const numericBookId = Number(bookId);

  const updateTabParams = useTabsStore((s) => s.updateTabParams);
  const openTab = useTabsStore((s) => s.openTab);

  // Granular Bible store selectors (instead of subscribing to the entire store)
  const books = useBibleStore((s) => s.books);
  const chapters = useBibleStore((s) => s.chapters);
  const currentBook = useBibleStore((s) => s.currentBook);
  const activeTranslation = useBibleStore((s) => s.activeTranslation);
  const selectBook = useBibleStore((s) => s.selectBook);
  const loadChapters = useBibleStore((s) => s.loadChapters);

  const [retryNonce, setRetryNonce] = useState(0);
  const [searchMatch, setSearchMatch] = useState<{
    query: string;
    chapter: number;
    verse: number;
    start: number;
    end: number;
  } | null>(null);

  const stableChapters = useMemo(
    () => (chapters.length > 0 && chapters[0]?.book_id === numericBookId ? chapters : []),
    [chapters, numericBookId],
  );

  const expectedVerseKey =
    stableChapters.length > 0 && activeTranslation
      ? `${numericBookId}:${activeTranslation.id}:${stableChapters.length}:${retryNonce}`
      : null;

  const [verseLoad, setVerseLoad] = useState<{
    key: string | null;
    data: ChapterVerses[];
    error: boolean;
  }>({ key: null, data: [], error: false });

  const allChapterVerses = useMemo(
    () => (verseLoad.key === expectedVerseKey ? verseLoad.data : []),
    [verseLoad, expectedVerseKey],
  );
  const loadError = verseLoad.key === expectedVerseKey && verseLoad.error;
  const isLoadingAll = !expectedVerseKey || verseLoad.key !== expectedVerseKey;

  const chapterRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const visibleChapters = useRef<Set<number>>(new Set());
  const [activeChapter, setActiveChapter] = useState<number>(Number(chParam));
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isScrollingProgrammatically = useRef(false);
  const programmaticScrollSourceRef = useRef<"chapter" | "commentary" | null>(null);
  const scrollCleanupRef = useRef<(() => void) | null>(null);
  const pendingInitialScrollRef = useRef<number | null>(null);

  // Scoped per-Reader compare scroll controller (replaces global mutable refs)
  const [scrollSync] = useState<CompareScrollController>(() => createCompareScrollSync());
  useEffect(() => () => scrollSync.dispose(), [scrollSync]);

  const panelOpen = useSidePanelStore((s) => s.content !== null);
  const closePanel = useSidePanelStore((s) => s.close);
  const rawCommentaryVerseRanges = useResourcesStore((s) => s.activeCommentaryVerseRanges);
  const commentaryRangesChapterId = useResourcesStore((s) => s.activeCommentaryChapterId);
  const commentaryScrollSeq = useResourcesStore((s) => s.commentaryScrollSeq);
  const commentaryScrollSource = useResourcesStore((s) => s.commentaryScrollSource);
  const activeTab = useResourcesStore((s) => s.activeTab);
  const dimCenter = panelOpen && activeTab === "compare";

  const activeChapterObj = useMemo(
    () => stableChapters.find((c) => c.number === activeChapter) ?? null,
    [stableChapters, activeChapter],
  );

  // Only apply commentary highlights when they belong to the currently active chapter
  const commentaryVerseRanges =
    panelOpen &&
    activeTab === "commentary" &&
    activeChapterObj != null &&
    commentaryRangesChapterId === activeChapterObj.id
      ? rawCommentaryVerseRanges
      : EMPTY_VERSE_RANGES;

  // Register main scroll container + bidirectional compare sync
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    scrollSync.registerMainScroll(container);
    return () => scrollSync.registerMainScroll(null);
  }, [scrollSync]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !panelOpen || activeTab !== "compare") return;
    const handler = () => scrollSync.onMainScroll();
    container.addEventListener("scroll", handler, { passive: true });
    return () => container.removeEventListener("scroll", handler);
  }, [panelOpen, activeTab, scrollSync]);

  // Derive scalar topmost verse so we don't JSON.stringify inside a useEffect dependency array
  const topmostCommentaryVerse = useMemo(() => {
    if (!commentaryVerseRanges.length) return null;
    return commentaryVerseRanges.reduce((min, r) => (r.from < min ? r.from : min), commentaryVerseRanges[0].from);
  }, [commentaryVerseRanges]);

  const lastHandledCommentaryScrollSeqRef = useRef(commentaryScrollSeq);

  const leftPanelOpen = useReaderUIStore((s) => s.leftPanelOpen);
  const toggleLeftPanel = useReaderUIStore((s) => s.toggleLeftPanel);
  const isCompact = !useMediaQuery("(min-width: 1024px)");
  const containerPx = panelOpen ? "3rem" : "6rem";

  useEffect(() => {
    if (!isCompact) return;
    if (useReaderUIStore.getState().leftPanelOpen) toggleLeftPanel();
    closePanel();
  }, [isCompact, toggleLeftPanel, closePanel]);

  const book = useMemo(
    () => books.find((b) => b.id === numericBookId),
    [books, numericBookId],
  );

  // ── Resource loading ─────────────────────────────────────────────────────────
  const loadCommentaries = useResourcesStore((s) => s.loadCommentaries);
  const loadCommentaryForChapter = useResourcesStore((s) => s.loadCommentaryForChapter);
  const prefetchCommentaryForChapter = useResourcesStore((s) => s.prefetchCommentaryForChapter);
  const hasCommentaries = useResourcesStore((s) => s.commentaries.length > 0);
  const loadCrossRefsForChapter = useResourcesStore((s) => s.loadCrossRefsForChapter);
  const prefetchCrossRefsForChapter = useResourcesStore((s) => s.prefetchCrossRefsForChapter);
  const loadAnnotationBook = useAnnotationStore((s) => s.loadBook);

  const clearProgrammaticScroll = useCallback(() => {
    scrollCleanupRef.current?.();
    scrollCleanupRef.current = null;
    isScrollingProgrammatically.current = false;
    programmaticScrollSourceRef.current = null;
  }, []);

  useEffect(() => clearProgrammaticScroll, [clearProgrammaticScroll]);

  const lockProgrammaticScroll = useCallback(
    (container: HTMLDivElement, source: "chapter" | "commentary" = "chapter") => {
      scrollCleanupRef.current?.();
      isScrollingProgrammatically.current = true;
      programmaticScrollSourceRef.current = source;

      let rafId = 0;
      let idleTimerId: ReturnType<typeof setTimeout> | undefined;

      const unlock = () => {
        clearTimeout(maxTimerId);
        clearTimeout(idleTimerId);
        container.removeEventListener("scroll", onScroll);
        container.removeEventListener("scrollend", onScrollEnd);
        container.removeEventListener("wheel", unlock);
        container.removeEventListener("touchstart", unlock);
        if (rafId) cancelAnimationFrame(rafId);
        scrollCleanupRef.current = null;
        isScrollingProgrammatically.current = false;
        programmaticScrollSourceRef.current = null;
      };

      const onScroll = () => {
        clearTimeout(idleTimerId);
        idleTimerId = setTimeout(unlock, 180);
      };

      const onScrollEnd = () => {
        rafId = requestAnimationFrame(unlock);
      };

      // Safety ceiling in case neither scrollend nor scroll events complete
      const maxTimerId = setTimeout(unlock, 3000);
      idleTimerId = setTimeout(unlock, 500);
      container.addEventListener("scroll", onScroll, { passive: true });
      container.addEventListener("scrollend", onScrollEnd, { once: true });
      container.addEventListener("wheel", unlock, { once: true, passive: true });
      container.addEventListener("touchstart", unlock, { once: true, passive: true });

      scrollCleanupRef.current = () => {
        clearTimeout(maxTimerId);
        clearTimeout(idleTimerId);
        container.removeEventListener("scroll", onScroll);
        container.removeEventListener("scrollend", onScrollEnd);
        container.removeEventListener("wheel", unlock);
        container.removeEventListener("touchstart", unlock);
        if (rafId) cancelAnimationFrame(rafId);
      };
    },
    [],
  );

  // Scroll the active chapter to follow explicit user scrolling or verse-pill clicks in commentary.
  // - Never drops rapid commentary scrolls or pill clicks due to a prior commentary scroll still settling.
  // - Clamps scrollTop strictly inside the active chapter's own bounds and locks chapter observation
  //   so centering verses 1-4 can NEVER expose the previous chapter and cascade upward.
  useEffect(() => {
    if (commentaryScrollSeq === lastHandledCommentaryScrollSeqRef.current) return;
    lastHandledCommentaryScrollSeqRef.current = commentaryScrollSeq;

    if (
      topmostCommentaryVerse == null ||
      !panelOpen ||
      activeTab !== "commentary"
    ) {
      return;
    }

    // Don't let passive commentary scroll interrupt an in-flight chapter jump,
    // but ALWAYS honor an explicit click on a commentary verse-range pill.
    if (
      commentaryScrollSource !== "click" &&
      programmaticScrollSourceRef.current === "chapter"
    ) {
      return;
    }

    const container = scrollContainerRef.current;
    const chapterEl = chapterRefs.current.get(activeChapter);
    const verseEl = container?.querySelector(
      `[data-chapter="${activeChapter}"][data-verse="${topmostCommentaryVerse}"]`,
    ) as HTMLElement | null;
    if (!container || !chapterEl || !verseEl) return;

    const containerRect = container.getBoundingClientRect();
    const chapterRect = chapterEl.getBoundingClientRect();
    const verseRect = verseEl.getBoundingClientRect();
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);

    const minChapterTop =
      activeChapter === 1
        ? 0
        : Math.max(0, container.scrollTop + (chapterRect.top - containerRect.top) - 16);
    const maxChapterTop = Math.min(
      maxScroll,
      Math.max(
        minChapterTop,
        container.scrollTop + (chapterRect.bottom - containerRect.top) - containerRect.height,
      ),
    );
    const idealTarget =
      container.scrollTop +
      (verseRect.top - containerRect.top) -
      (containerRect.height - verseRect.height) / 2;
    const clampedTarget = Math.max(minChapterTop, Math.min(idealTarget, maxChapterTop));

    if (Math.abs(container.scrollTop - clampedTarget) < 2) return;

    lockProgrammaticScroll(container, "commentary");
    container.scrollTo({ top: clampedTarget, behavior: "smooth" });
  }, [
    commentaryScrollSeq,
    commentaryScrollSource,
    topmostCommentaryVerse,
    panelOpen,
    activeTab,
    activeChapter,
    lockProgrammaticScroll,
  ]);

  // Load commentary or cross-refs ONLY when the right panel is open and showing that tab
  useEffect(() => {
    if (!panelOpen || !activeChapter || !stableChapters.length) return;
    const chapter = stableChapters.find((c) => c.number === activeChapter);
    if (!chapter) return;

    if (activeTab === "commentary") {
      void (async () => {
        if (!hasCommentaries) await loadCommentaries();
        await loadCommentaryForChapter(chapter.id);
      })();
    } else if (activeTab === "concordance" && book) {
      void loadCrossRefsForChapter(book.id, activeChapter);
    }
  }, [
    panelOpen,
    activeTab,
    activeChapter,
    stableChapters,
    book,
    activeTranslation?.id,
    hasCommentaries,
    loadCommentaries,
    loadCommentaryForChapter,
    loadCrossRefsForChapter,
  ]);

  // Cache-only prefetch for adjacent chapters — gated to the active resource tab
  useEffect(() => {
    if (!panelOpen || !activeChapter || !stableChapters.length) return;
    if (activeTab !== "commentary" && activeTab !== "concordance") return;

    [activeChapter - 1, activeChapter + 1].forEach((n) => {
      const ch = stableChapters.find((c) => c.number === n);
      if (!ch) return;
      if (activeTab === "commentary") {
        prefetchCommentaryForChapter(ch.id);
      } else if (activeTab === "concordance" && book) {
        prefetchCrossRefsForChapter(book.id, n);
      }
    });
  }, [
    panelOpen,
    activeTab,
    activeChapter,
    stableChapters,
    book,
    activeTranslation?.id,
    prefetchCommentaryForChapter,
    prefetchCrossRefsForChapter,
  ]);

  // Ensure the book and its chapters are selected/loaded (guarded against re-triggering while in-flight)
  const requestedChaptersBookRef = useRef<number | null>(null);
  useEffect(() => {
    if (!book) return;
    if (currentBook?.id !== book.id) {
      selectBook(book);
    }
    const hasBookChapters = chapters.length > 0 && chapters[0]?.book_id === book.id;
    if (!hasBookChapters && requestedChaptersBookRef.current !== book.id) {
      requestedChaptersBookRef.current = book.id;
      void loadChapters(book.id);
    }
  }, [book, currentBook?.id, chapters, selectBook, loadChapters]);

  // Clear DOM refs when book changes
  useEffect(() => {
    visibleChapters.current.clear();
    chapterRefs.current.clear();
  }, [bookId]);

  // Load all chapters' verses via batched, range-safe, abortable fetchBookVerses (replaces 150 N+1 calls)
  useEffect(() => {
    if (!expectedVerseKey || !activeTranslation) return;

    const controller = new AbortController();
    let cancelled = false;

    fetchBookVerses(stableChapters, activeTranslation.id, controller.signal)
      .then((sorted) => {
        if (cancelled) return;
        setVerseLoad({ key: expectedVerseKey, data: sorted, error: false });

        // Single 2-query book-level annotation load (replaces 2 × chapterCount = 300 queries)
        if (book) {
          loadAnnotationBook(book.id).catch((err) => {
            console.error("[Reader] failed to load annotations:", err);
          });
        }

        const target = Number(bookId ? localStorage.getItem(posKey(bookId)) ?? "1" : "1");
        if (sorted.length > 0) {
          pendingInitialScrollRef.current = target;
          isScrollingProgrammatically.current = true;
        }
        setActiveChapter(target);
      })
      .catch((err) => {
        if (cancelled || controller.signal.aborted) return;
        console.error("[Reader] failed to load verses:", err);
        setVerseLoad({ key: expectedVerseKey, data: [], error: true });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [expectedVerseKey, stableChapters, activeTranslation, bookId, book, loadAnnotationBook]);

  // Persist active chapter and sync to tab params as user scrolls
  useEffect(() => {
    if (!bookId || !activeChapter) return;
    localStorage.setItem(posKey(bookId), String(activeChapter));
    if (tabId) updateTabParams(tabId, { chapter: String(activeChapter) });
  }, [bookId, tabId, activeChapter, updateTabParams]);

  // Restore saved chapter position synchronously after verses commit so IntersectionObserver sees the target chapter
  useLayoutEffect(() => {
    if (allChapterVerses.length === 0) return;
    const target = pendingInitialScrollRef.current;
    if (target == null) return;

    const container = scrollContainerRef.current;
    const el = chapterRefs.current.get(target);
    if (container && el) {
      if (target === 1) {
        container.scrollTop = 0;
      } else {
        const containerTop = container.getBoundingClientRect().top;
        const elTop = el.getBoundingClientRect().top;
        const rawTarget = container.scrollTop + (elTop - containerTop) - 16;
        const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
        container.scrollTop = Math.max(0, Math.min(rawTarget, maxScroll));
      }
    }

    scrollCleanupRef.current?.();
    const rafId = requestAnimationFrame(() => {
      pendingInitialScrollRef.current = null;
      scrollCleanupRef.current = null;
      isScrollingProgrammatically.current = false;
    });
    scrollCleanupRef.current = () => cancelAnimationFrame(rafId);

    return () => {
      cancelAnimationFrame(rafId);
      scrollCleanupRef.current = null;
    };
  }, [allChapterVerses]);

  // Single shared IntersectionObserver tracking topmost visible chapter (replaces N observers)
  useEffect(() => {
    if (allChapterVerses.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const chNum = Number((entry.target as HTMLElement).dataset.chapterNum);
          if (!chNum) continue;
          if (entry.isIntersecting) visibleChapters.current.add(chNum);
          else visibleChapters.current.delete(chNum);
        }
        if (visibleChapters.current.size > 0 && !isScrollingProgrammatically.current) {
          setActiveChapter(Math.min(...visibleChapters.current));
        }
      },
      { root: scrollContainerRef.current, rootMargin: "-24px 0px 0px 0px", threshold: 0 },
    );

    const visibleSet = visibleChapters.current;
    chapterRefs.current.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      visibleSet.clear();
    };
  }, [allChapterVerses.length]);

  const scrollToChapter = useCallback(
    (n: number) => {
      const container = scrollContainerRef.current;
      const el = chapterRefs.current.get(n);
      if (!container || !el) return;

      pendingInitialScrollRef.current = null;

      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      const rawTarget =
        n === 1
          ? 0
          : container.scrollTop +
            (el.getBoundingClientRect().top - container.getBoundingClientRect().top) -
            16;
      const clampedTarget = Math.max(0, Math.min(rawTarget, maxScroll));

      setActiveChapter(n);

      if (Math.abs(container.scrollTop - clampedTarget) < 1) {
        clearProgrammaticScroll();
        return;
      }

      lockProgrammaticScroll(container);
      container.scrollTo({ top: clampedTarget, behavior: "smooth" });
    },
    [clearProgrammaticScroll, lockProgrammaticScroll],
  );

  const scrollToVerse = useCallback(
    (chapter: number, verse: number, match?: { query: string; start: number; end: number }) => {
      if (match) {
        setSearchMatch({ query: match.query, chapter, verse, start: match.start, end: match.end });
      }
      if (verse <= 1) {
        scrollToChapter(chapter);
        return;
      }

      const container = scrollContainerRef.current;
      const verseEl = container?.querySelector(
        `[data-chapter="${chapter}"][data-verse="${verse}"]`,
      ) as HTMLElement | null;

      if (!container || !verseEl) {
        scrollToChapter(chapter);
        return;
      }

      pendingInitialScrollRef.current = null;

      const containerRect = container.getBoundingClientRect();
      const verseRect = verseEl.getBoundingClientRect();
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      const rawTarget =
        container.scrollTop +
        (verseRect.top - containerRect.top) -
        (containerRect.height - verseRect.height) / 2;
      const clampedTarget = Math.max(0, Math.min(rawTarget, maxScroll));

      setActiveChapter(chapter);

      if (Math.abs(container.scrollTop - clampedTarget) < 1) {
        clearProgrammaticScroll();
        return;
      }

      lockProgrammaticScroll(container);
      container.scrollTo({ top: clampedTarget, behavior: "smooth" });
    },
    [scrollToChapter, clearProgrammaticScroll, lockProgrammaticScroll],
  );

  const setReaderUI = useReaderUIStore((s) => s.setReaderUI);
  const clearReaderUI = useReaderUIStore((s) => s.clearReaderUI);

  const chapterNumbers = useMemo(
    () => stableChapters.map((c) => c.number),
    [stableChapters],
  );

  useEffect(() => {
    if (chapterNumbers.length === 0) return;
    setReaderUI(chapterNumbers, activeChapter, scrollToChapter);
  }, [chapterNumbers, activeChapter, scrollToChapter, setReaderUI]);

  useEffect(() => () => clearReaderUI(), [clearReaderUI]);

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
  }, [books, book, chapters, activeChapter, openTab, scrollToChapter]);

  // Memoize O(V) verseTextMap and O(1) chapterVersesById map so scroll updates don't reallocate
  const verseTextMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const { chapter, verses } of allChapterVerses) {
      for (const v of verses) {
        map[`${chapter.number}:${v.number}`] = v.text;
      }
    }
    return map;
  }, [allChapterVerses]);

  const chapterVersesById = useMemo(() => {
    const map = new Map<number, Verse[]>();
    for (const acv of allChapterVerses) {
      map.set(acv.chapter.id, acv.verses);
    }
    return map;
  }, [allChapterVerses]);

  const handleClearSearch = useCallback(() => setSearchMatch(null), []);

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
              chapterNumbers={chapterNumbers}
              verseTextMap={verseTextMap}
              currentChapter={activeChapter}
              onScrollToVerse={scrollToVerse}
              onSearchClear={handleClearSearch}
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
            <ConnectionError onRetry={() => setRetryNonce((n) => n + 1)} />
          ) : null}
          <div className="flex flex-col px-2 pt-12 gap-8 max-w-200 mx-auto w-full pb-16">
            {stableChapters.map((chapter) => {
              const cv = chapterVersesById.get(chapter.id);
              const isChapterActive = chapter.number === activeChapter;
              return (
                <div
                  key={chapter.id}
                  data-chapter-num={chapter.number}
                  className="scroll-mt-8"
                  ref={(el) => {
                    if (el) chapterRefs.current.set(chapter.number, el);
                    else chapterRefs.current.delete(chapter.number);
                  }}
                >
                  <ChapterBlock
                    bookId={book.id}
                    chapterNumber={chapter.number}
                    verses={cv ?? []}
                    isActive={isChapterActive}
                    isLoading={isLoadingAll}
                    isEmpty={!isLoadingAll && cv !== undefined && cv.length === 0}
                    searchQuery={searchMatch?.query}
                    searchMatch={
                      searchMatch?.chapter === chapter.number
                        ? { verse: searchMatch.verse, start: searchMatch.start, end: searchMatch.end }
                        : undefined
                    }
                    commentaryVerseRanges={isChapterActive ? commentaryVerseRanges : EMPTY_VERSE_RANGES}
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
              <ResourcesPanelContent scrollSync={scrollSync} />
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
                chapterNumbers={chapterNumbers}
                verseTextMap={verseTextMap}
                currentChapter={activeChapter}
                onScrollToVerse={(ch, v, m) => { scrollToVerse(ch, v, m); toggleLeftPanel(); }}
                onSearchClear={handleClearSearch}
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
              <ResourcesPanelContent scrollSync={scrollSync} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
