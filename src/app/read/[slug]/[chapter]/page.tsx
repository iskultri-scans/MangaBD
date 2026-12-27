'use client';

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  List,
  ExternalLink,
  RotateCcw,
  ShieldAlert,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import { getMangaBySlug, type Manga, type Chapter, type ChapterPage } from '@/lib/firestore';
import {
  ReaderSettingsSheet,
  DEFAULT_READER_SETTINGS,
  READER_CANVAS_HEX,
  READER_SETTINGS_STORAGE_KEY,
  type ReaderSettings,
  type ReaderWidthMode,
} from '@/components/reader/ReaderSettingsSheet';
import { ChapterJumpSheet } from '@/components/reader/ChapterJumpSheet';
import { ChapterEndCap } from '@/components/reader/ChapterEndCap';
import { ChapterReviewSection } from '@/components/reader/ChapterReviewSection';
import { getMangaHistory, markChapterRead, saveReadingProgress } from '@/lib/reading-history';

interface ReaderPageProps {
  page: ChapterPage;
  totalPages: number;
  mangaTitle: string;
  chapterNumber: number;
  onVisible: (index: number) => void;
  onImageSettled?: (index: number) => void;
  eager?: boolean;
  index: number;
  canvasHex: string;
}

const WIDTH_CONTAINER_CLASS: Record<ReaderWidthMode, string> = {
  full: 'w-full max-w-full p-0',
  balanced: 'w-full max-w-3xl mx-auto p-0 sm:px-4 sm:py-4',
  compact: 'w-full max-w-xl mx-auto p-0 sm:px-4 sm:py-4',
};

function sanitizeSettings(raw: unknown): ReaderSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_READER_SETTINGS;
  const obj = raw as Partial<ReaderSettings>;
  const widthMode: ReaderWidthMode =
    obj.widthMode === 'full' || obj.widthMode === 'balanced' || obj.widthMode === 'compact'
      ? obj.widthMode
      : DEFAULT_READER_SETTINGS.widthMode;
  const canvasTone =
    obj.canvasTone === 'deep-ink' || obj.canvasTone === 'oled' || obj.canvasTone === 'charcoal'
      ? obj.canvasTone
      : DEFAULT_READER_SETTINGS.canvasTone;
  const brightness =
    typeof obj.brightness === 'number' && Number.isFinite(obj.brightness)
      ? Math.min(100, Math.max(60, Math.round(obj.brightness)))
      : DEFAULT_READER_SETTINGS.brightness;
  const pageGap = typeof obj.pageGap === 'boolean' ? obj.pageGap : DEFAULT_READER_SETTINGS.pageGap;
  return { widthMode, canvasTone, brightness, pageGap };
}

function ReaderPageImage({
  page,
  totalPages,
  mangaTitle,
  chapterNumber,
  onVisible,
  onImageSettled,
  eager = false,
  index,
  canvasHex,
}: ReaderPageProps) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [retryCount, setRetryCount] = useState(0);
  const figureRef = useRef<HTMLElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = figureRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            onVisible(index);
          }
        }
      },
      { rootMargin: '120px 0px', threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [index, onVisible]);

  const baseSrc = `/api/image/${encodeURIComponent(page.fileId)}${
    page.backupFileId ? `?fb=${encodeURIComponent(page.backupFileId)}` : ''
  }`;
  const src =
    retryCount > 0
      ? `${baseSrc}${baseSrc.includes('?') ? '&' : '?'}retry=${retryCount}`
      : baseSrc;

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setStatus('loaded');
      onImageSettled?.(index);
    }
  }, [src, index, onImageSettled]);

  const handleRetry = () => {
    setStatus('loading');
    setRetryCount((prev) => prev + 1);
  };

  const hasDimensions =
    typeof page.width === 'number' &&
    typeof page.height === 'number' &&
    Number.isFinite(page.width) &&
    Number.isFinite(page.height) &&
    page.width > 0 &&
    page.height > 0;
  const reservedAspectRatio =
    status === 'loading' && hasDimensions ? `${page.width} / ${page.height}` : undefined;

  return (
    <figure
      ref={figureRef}
      data-page-index={index}
      data-page={page.pageNumber}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className="relative w-full m-0 p-0 border-0 rounded-none leading-[0] select-none"
      style={{ background: canvasHex, aspectRatio: reservedAspectRatio }}
    >
      {status === 'loading' && (
        <div
          className={`${
            hasDimensions ? 'absolute inset-0' : 'w-full min-h-[280px] sm:min-h-[420px]'
          } flex flex-col items-center justify-center gap-2 text-zinc-400 leading-normal bg-[#111115]`}
        >
          <Loader2 size={22} className="animate-spin text-[var(--accent)]" />
          <span className="font-mono-num tabular-nums text-xs">
            Loading page {page.pageNumber} / {totalPages}
          </span>
        </div>
      )}

      {status === 'error' ? (
        <div className="w-full min-h-[260px] flex flex-col items-center justify-center gap-3 px-4 py-12 text-center leading-normal bg-[#141419]">
          <p className="text-sm font-medium text-zinc-200">
            Page {page.pageNumber} failed to load
          </p>
          <p className="text-xs text-zinc-400">
            Tap retry to reload this image from the CDN.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            data-reader-chrome="true"
            className="btn-accent min-h-[42px] px-5 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw size={13} />
            Retry Page {page.pageNumber}
          </button>
        </div>
      ) : (
        <>
          <img
            ref={imgRef}
            key={`${page.fileId}-${retryCount}`}
            src={src}
            alt={`${mangaTitle} Chapter ${chapterNumber} — Page ${page.pageNumber}`}
            width={hasDimensions ? page.width : undefined}
            height={hasDimensions ? page.height : undefined}
            loading={index < 2 || eager ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={index === 0 || eager ? 'high' : 'auto'}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            onLoad={() => {
              setStatus('loaded');
              onImageSettled?.(index);
            }}
            onError={() => setStatus('error')}
            className={`protected-page-img block w-full m-0 p-0 border-0 rounded-none select-none ${
              status === 'loading' ? 'h-0 overflow-hidden opacity-0' : 'h-auto opacity-100'
            }`}
          />
          {status === 'loaded' && (
            <div
              aria-hidden="true"
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              className="protected-page-img absolute inset-0 z-10 pointer-events-auto bg-transparent touch-auto select-none"
            />
          )}
        </>
      )}
    </figure>
  );
}

const READER_HEADER_OFFSET = 56;

export default function ChapterReaderPage() {
  const params = useParams<{ slug: string; chapter: string }>();
  const router = useRouter();
  const slug = typeof params?.slug === 'string' ? decodeURIComponent(params.slug) : '';
  const chapterParam = typeof params?.chapter === 'string' ? decodeURIComponent(params.chapter) : '';

  const [manga, setManga] = useState<Manga | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_READER_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);
  const [resumeTargetIdx, setResumeTargetIdx] = useState<number | null>(null);
  const [resumePillPage, setResumePillPage] = useState<number | null>(null);

  const pagesContainerRef = useRef<HTMLDivElement | null>(null);
  const preloadedFileIds = useRef<Set<string>>(new Set());
  const pointerDownRef = useRef<{ x: number; y: number; time: number; multi: boolean } | null>(null);
  const activePointersRef = useRef<Set<number>>(new Set());
  const hasMovedPageRef = useRef(false);
  const isResumingRef = useRef(false);
  const resumeTargetIdxRef = useRef<number | null>(null);
  const resumeOffsetRatioRef = useRef(0);
  const resumeHandledKeyRef = useRef<string | null>(null);
  const resumeTimersRef = useRef<number[]>([]);
  const resumeRafRef = useRef<number | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const scrollSaveTimerRef = useRef<number | null>(null);
  const pillTimerRef = useRef<number | null>(null);

  // Load persisted reader settings after mount (hydration-safe)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(READER_SETTINGS_STORAGE_KEY);
      if (raw) {
        setSettings(sanitizeSettings(JSON.parse(raw)));
      }
    } catch {
      // Fall back to default settings
    } finally {
      setSettingsReady(true);
    }
  }, []);

  // Persist reader settings changes
  useEffect(() => {
    if (!settingsReady) return;
    try {
      window.localStorage.setItem(READER_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, settingsReady]);

  // Real-time razor-thin scroll progress bar
  useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const scrollable = Math.max(0, doc.scrollHeight - window.innerHeight);
      const pct = scrollable > 0 ? Math.min(100, Math.max(0, (scrollTop / scrollable) * 100)) : 0;
      setScrollProgress(pct);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [manga, chapterParam]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setCurrentPageIdx(0);
    setChromeVisible(true);
    setSettingsOpen(false);
    setJumpOpen(false);
    preloadedFileIds.current.clear();

    if (!slug) {
      setLoading(false);
      setError('Invalid manga slug.');
      return;
    }

    getMangaBySlug(slug)
      .then((data) => {
        if (!active) return;
        setManga(data);
        if (!data) {
          setError('Series not found.');
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error('[Reader] Failed to load manga:', err);
        setError('Unable to load this chapter right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const targetChapterNum = Number(chapterParam);

  const rawChapters = manga?.chapters;
  const ascChapters = useMemo<Chapter[]>(() => {
    if (!rawChapters) return [];
    return [...rawChapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
  }, [rawChapters]);

  const activeIndex = useMemo(() => {
    if (Number.isNaN(targetChapterNum)) return -1;
    return ascChapters.findIndex((ch) => ch.chapterNumber === targetChapterNum);
  }, [ascChapters, targetChapterNum]);

  const activeChapter = activeIndex >= 0 ? ascChapters[activeIndex] : null;
  const prevChapter = activeIndex > 0 ? ascChapters[activeIndex - 1] : null;
  const nextChapter =
    activeIndex >= 0 && activeIndex < ascChapters.length - 1
      ? ascChapters[activeIndex + 1]
      : null;

  const rawPages = activeChapter?.pages;
  const pages = useMemo<ChapterPage[]>(() => {
    if (!rawPages?.length) return [];
    return [...rawPages].sort((a, b) => a.pageNumber - b.pageNumber);
  }, [rawPages]);

  // Preload next 5 pages from current scroll position for smoother scrolling
  useEffect(() => {
    if (pages.length === 0 || typeof window === 'undefined') return;
    const targets = [
      pages[currentPageIdx + 1],
      pages[currentPageIdx + 2],
      pages[currentPageIdx + 3],
      pages[currentPageIdx + 4],
      pages[currentPageIdx + 5],
    ].filter((p): p is ChapterPage => Boolean(p && p.fileId));

    for (const p of targets) {
      if (preloadedFileIds.current.has(p.fileId)) continue;
      preloadedFileIds.current.add(p.fileId);
      const img = new window.Image();
      img.decoding = 'async';
      img.src = `/api/image/${encodeURIComponent(p.fileId)}${
        p.backupFileId ? `?fb=${encodeURIComponent(p.backupFileId)}` : ''
      }`;
    }
  }, [currentPageIdx, pages]);

  const clearResumeTimers = useCallback(() => {
    for (const id of resumeTimersRef.current) {
      window.clearTimeout(id);
    }
    resumeTimersRef.current = [];
    if (resumeRafRef.current !== null) {
      window.cancelAnimationFrame(resumeRafRef.current);
      resumeRafRef.current = null;
    }
    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }
  }, []);

  const scrollToPageWithRatio = useCallback((idx: number, ratio = 0) => {
    if (typeof document === 'undefined') return;
    const el = document.querySelector(`[data-page-index="${idx}"]`) as HTMLElement | null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pageTop = rect.top + window.scrollY;
    const safeRatio = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
    const targetTop = Math.max(0, pageTop - READER_HEADER_OFFSET + rect.height * safeRatio);
    window.scrollTo({ top: targetTop, behavior: 'auto' as ScrollBehavior });
  }, []);

  const measureViewportAnchor = useCallback((): { page: number; offsetRatio: number } | null => {
    if (typeof document === 'undefined' || pages.length === 0) return null;
    if (window.scrollY < 4) {
      return { page: 1, offsetRatio: 0 };
    }
    const container = pagesContainerRef.current;
    if (!container) return null;
    const els = container.querySelectorAll<HTMLElement>('[data-page-index]');
    if (els.length === 0) return null;

    const viewportTop = window.scrollY + READER_HEADER_OFFSET;
    let chosenIdx = Number(els[0].dataset.pageIndex ?? 0);
    let chosenTop = els[0].getBoundingClientRect().top + window.scrollY;
    let chosenHeight = els[0].getBoundingClientRect().height;

    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      const rect = el.getBoundingClientRect();
      const pageTop = rect.top + window.scrollY;
      if (pageTop <= viewportTop + 1) {
        chosenIdx = Number(el.dataset.pageIndex ?? i);
        chosenTop = pageTop;
        chosenHeight = rect.height;
      } else {
        break;
      }
    }

    const safeIdx =
      Number.isFinite(chosenIdx) && chosenIdx >= 0 ? Math.min(chosenIdx, pages.length - 1) : 0;
    const rawRatio = chosenHeight > 0 ? (viewportTop - chosenTop) / chosenHeight : 0;
    const offsetRatio = Math.min(1, Math.max(0, Math.round(rawRatio * 10000) / 10000));
    return { page: safeIdx + 1, offsetRatio };
  }, [pages.length]);

  const flushReadingProgress = useCallback(() => {
    if (!manga || !activeChapter || manga.isAdult || pages.length === 0) return;
    if (isResumingRef.current) return;

    const anchor = measureViewportAnchor();
    const page = anchor?.page ?? currentPageIdx + 1;
    const offsetRatio = anchor?.offsetRatio ?? 0;

    if (page > 1 || offsetRatio > 0.02 || window.scrollY >= 4) {
      hasMovedPageRef.current = true;
    }

    if (window.scrollY < 4 && !hasMovedPageRef.current) {
      const existing = getMangaHistory(slug);
      if (
        existing &&
        existing.lastChapterNumber === activeChapter.chapterNumber &&
        ((existing.lastPage ?? 0) > 1 || (existing.lastPageOffsetRatio ?? 0) > 0.02)
      ) {
        return;
      }
    }

    saveReadingProgress({
      slug,
      title: manga.title,
      banglaTitle: manga.titleBn,
      coverImage: manga.coverImage,
      chapterNumber: activeChapter.chapterNumber,
      chapterTitle: activeChapter.title,
      page,
      totalPages: pages.length,
      offsetRatio,
    });
  }, [activeChapter, currentPageIdx, manga, measureViewportAnchor, pages.length, slug]);

  const handlePageVisible = useCallback((idx: number) => {
    if (isResumingRef.current) return;
    setCurrentPageIdx((prev) => (prev === idx ? prev : idx));
  }, []);

  const handleImageSettled = useCallback(
    (idx: number) => {
      const targetIdx = resumeTargetIdxRef.current;
      if (!isResumingRef.current || targetIdx === null || idx > targetIdx) return;
      if (resumeRafRef.current !== null) {
        window.cancelAnimationFrame(resumeRafRef.current);
      }
      resumeRafRef.current = window.requestAnimationFrame(() => {
        resumeRafRef.current = null;
        if (isResumingRef.current && resumeTargetIdxRef.current === targetIdx) {
          scrollToPageWithRatio(targetIdx, resumeOffsetRatioRef.current);
        }
      });
    },
    [scrollToPageWithRatio]
  );

  // Initialize reading history & pixel-exact auto-resume once per (slug, chapterNumber)
  useEffect(() => {
    if (!manga || !activeChapter || manga.isAdult) return;

    const key = `${slug}:${activeChapter.chapterNumber}`;
    if (resumeHandledKeyRef.current === key) return;
    resumeHandledKeyRef.current = key;

    hasMovedPageRef.current = false;
    clearResumeTimers();
    if (pillTimerRef.current !== null) {
      window.clearTimeout(pillTimerRef.current);
      pillTimerRef.current = null;
    }

    // Read target page from URL (?page=<n>) first, then saved localStorage history
    let urlPage: number | null = null;
    try {
      const rawParam = new URLSearchParams(window.location.search).get('page');
      const parsed = rawParam ? Number(rawParam) : NaN;
      if (Number.isInteger(parsed) && parsed >= 1) {
        urlPage = parsed;
      }
    } catch {
      urlPage = null;
    }

    const existing = getMangaHistory(slug);
    const savedSameChapter =
      Boolean(existing) && existing?.lastChapterNumber === activeChapter.chapterNumber;
    const savedPage =
      savedSameChapter && typeof existing?.lastPage === 'number' && existing.lastPage >= 1
        ? existing.lastPage
        : null;

    // Mark chapter read without losing saved lastPage or lastPageOffsetRatio for the same chapter
    markChapterRead({
      slug,
      title: manga.title,
      banglaTitle: manga.titleBn,
      coverImage: manga.coverImage,
      chapterNumber: activeChapter.chapterNumber,
      chapterTitle: activeChapter.title,
      totalPages: pages.length > 0 ? pages.length : undefined,
    });

    if (pages.length === 0) {
      resumeOffsetRatioRef.current = 0;
      setResumeTargetIdx(null);
      setResumePillPage(null);
      return;
    }

    const candidatePage = urlPage ?? savedPage;
    const targetPage =
      candidatePage !== null ? Math.min(Math.round(candidatePage), pages.length) : null;
    const targetRatio =
      targetPage !== null &&
      savedSameChapter &&
      existing?.lastPage === targetPage &&
      typeof existing.lastPageOffsetRatio === 'number'
        ? Math.min(1, Math.max(0, existing.lastPageOffsetRatio))
        : 0;

    if (!targetPage || (targetPage <= 1 && targetRatio <= 0.02)) {
      isResumingRef.current = false;
      resumeTargetIdxRef.current = null;
      resumeOffsetRatioRef.current = 0;
      setResumeTargetIdx(null);
      setResumePillPage(null);
      return;
    }

    const targetIdx = targetPage - 1;
    isResumingRef.current = true;
    resumeTargetIdxRef.current = targetIdx;
    resumeOffsetRatioRef.current = targetRatio;
    setResumeTargetIdx(targetIdx);
    setCurrentPageIdx(targetIdx);
    setResumePillPage(targetPage);

    const stopResuming = (userInitiated: boolean) => {
      clearResumeTimers();
      isResumingRef.current = false;
      resumeTargetIdxRef.current = null;
      resumeOffsetRatioRef.current = 0;
      if (userInitiated) {
        hasMovedPageRef.current = true;
      }
      removeInteractionListeners();
    };

    const onUserInteract = (e: Event) => {
      if (e.type === 'pointerdown') {
        const target = e.target as HTMLElement | null;
        if (target?.closest('[data-resume-pill="true"]')) return;
      }
      if (e.type === 'keydown') {
        const keyEvent = e as KeyboardEvent;
        if (!['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(keyEvent.key)) {
          return;
        }
      }
      stopResuming(true);
    };

    const removeInteractionListeners = () => {
      window.removeEventListener('wheel', onUserInteract);
      window.removeEventListener('touchstart', onUserInteract);
      window.removeEventListener('pointerdown', onUserInteract);
      window.removeEventListener('keydown', onUserInteract);
    };

    const scheduleResumeAlign = () => {
      if (!isResumingRef.current || resumeTargetIdxRef.current !== targetIdx) return;
      if (resumeRafRef.current !== null) {
        window.cancelAnimationFrame(resumeRafRef.current);
      }
      resumeRafRef.current = window.requestAnimationFrame(() => {
        resumeRafRef.current = null;
        if (isResumingRef.current && resumeTargetIdxRef.current === targetIdx) {
          scrollToPageWithRatio(targetIdx, resumeOffsetRatioRef.current);
        }
      });
    };

    window.addEventListener('wheel', onUserInteract, { passive: true });
    window.addEventListener('touchstart', onUserInteract, { passive: true });
    window.addEventListener('pointerdown', onUserInteract, { passive: true });
    window.addEventListener('keydown', onUserInteract);

    // Keep exact panel locked while earlier/target images expand during initial load
    if (typeof ResizeObserver !== 'undefined' && pagesContainerRef.current) {
      const ro = new ResizeObserver(() => {
        scheduleResumeAlign();
      });
      ro.observe(pagesContainerRef.current);
      resizeObserverRef.current = ro;
    }

    // Initial jump + gentle settling retries for lazy-loaded webtoon image expansion
    scheduleResumeAlign();

    const retryDelays = [160, 420, 850, 1450, 2300];
    for (const delay of retryDelays) {
      resumeTimersRef.current.push(
        window.setTimeout(() => {
          if (isResumingRef.current && resumeTargetIdxRef.current === targetIdx) {
            scrollToPageWithRatio(targetIdx, resumeOffsetRatioRef.current);
          }
        }, delay)
      );
    }

    resumeTimersRef.current.push(
      window.setTimeout(() => {
        stopResuming(false);
      }, 3200)
    );

    pillTimerRef.current = window.setTimeout(() => {
      setResumePillPage(null);
      pillTimerRef.current = null;
    }, 4000);

    return () => {
      removeInteractionListeners();
      clearResumeTimers();
      if (pillTimerRef.current !== null) {
        window.clearTimeout(pillTimerRef.current);
        pillTimerRef.current = null;
      }
      if (!hasMovedPageRef.current && resumeHandledKeyRef.current === key) {
        resumeHandledKeyRef.current = null;
      }
    };
  }, [manga, activeChapter, slug, pages.length, clearResumeTimers, scrollToPageWithRatio]);

  // Reset resume guard when chapter changes before manga reloads
  useEffect(() => {
    return () => {
      clearResumeTimers();
      isResumingRef.current = false;
      resumeTargetIdxRef.current = null;
      resumeOffsetRatioRef.current = 0;
    };
  }, [slug, chapterParam, clearResumeTimers]);

  // Debounced scroll persistence + immediate flush on pagehide / visibilitychange(hidden)
  useEffect(() => {
    if (!manga || !activeChapter || manga.isAdult || pages.length === 0) return;

    const scheduleSave = () => {
      if (isResumingRef.current) return;
      if (scrollSaveTimerRef.current !== null) {
        window.clearTimeout(scrollSaveTimerRef.current);
      }
      scrollSaveTimerRef.current = window.setTimeout(() => {
        scrollSaveTimerRef.current = null;
        flushReadingProgress();
      }, 600);
    };

    const flushNow = () => {
      if (scrollSaveTimerRef.current !== null) {
        window.clearTimeout(scrollSaveTimerRef.current);
        scrollSaveTimerRef.current = null;
      }
      flushReadingProgress();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };

    window.addEventListener('scroll', scheduleSave, { passive: true });
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('scroll', scheduleSave);
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (scrollSaveTimerRef.current !== null) {
        window.clearTimeout(scrollSaveTimerRef.current);
        scrollSaveTimerRef.current = null;
      }
    };
  }, [activeChapter, flushReadingProgress, manga, pages.length]);

  const handleStartFromPageOne = useCallback(() => {
    clearResumeTimers();
    isResumingRef.current = false;
    resumeTargetIdxRef.current = null;
    resumeOffsetRatioRef.current = 0;
    hasMovedPageRef.current = true;
    setResumeTargetIdx(null);
    setResumePillPage(null);
    setCurrentPageIdx(0);
    if (pillTimerRef.current !== null) {
      window.clearTimeout(pillTimerRef.current);
      pillTimerRef.current = null;
    }
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('page')) {
        url.searchParams.delete('page');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Ignore history API errors
    }
    if (manga && activeChapter && pages.length > 0) {
      saveReadingProgress({
        slug,
        title: manga.title,
        banglaTitle: manga.titleBn,
        coverImage: manga.coverImage,
        chapterNumber: activeChapter.chapterNumber,
        chapterTitle: activeChapter.title,
        page: 1,
        offsetRatio: 0,
        totalPages: pages.length,
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeChapter, clearResumeTimers, manga, pages.length, slug]);

  // Safe center-tap chrome toggle (ignores scrolling, pinch-zoom, long-press, and interactive elements)
  const handleReaderPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    activePointersRef.current.add(e.pointerId);
    if (activePointersRef.current.size > 1) {
      if (pointerDownRef.current) pointerDownRef.current.multi = true;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target?.closest('a, button, input, textarea, select, label, [role="dialog"], [data-reader-chrome="true"]')
    ) {
      pointerDownRef.current = null;
      return;
    }
    pointerDownRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      multi: false,
    };
  }, []);

  const handleReaderPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (!pointerDownRef.current) return;
    const dx = e.clientX - pointerDownRef.current.x;
    const dy = e.clientY - pointerDownRef.current.y;
    if (Math.hypot(dx, dy) > 8) {
      pointerDownRef.current = null;
    }
  }, []);

  const handleReaderPointerUp = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const start = pointerDownRef.current;
    activePointersRef.current.delete(e.pointerId);
    if (!start) return;
    pointerDownRef.current = null;

    if (start.multi) return;
    if (Date.now() - start.time > 450) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 8) return;

    // Ignore accidental taps on bottom/top if text is selected
    const selection = window.getSelection?.();
    if (selection && selection.toString().length > 0) return;

    setChromeVisible((prev) => !prev);
  }, []);

  const handleReaderPointerCancel = useCallback((e: React.PointerEvent<HTMLElement>) => {
    activePointersRef.current.delete(e.pointerId);
    pointerDownRef.current = null;
  }, []);

  const handleBackToTop = useCallback(() => {
    setChromeVisible(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Desktop keyboard navigation: ArrowLeft / ArrowRight for Prev / Next chapter
  useEffect(() => {
    if (!manga || manga.isAdult || settingsOpen || jumpOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]'))
      ) {
        return;
      }

      if (e.key === 'ArrowLeft' && prevChapter) {
        e.preventDefault();
        router.push(`/read/${encodeURIComponent(slug)}/${prevChapter.chapterNumber}`);
      } else if (e.key === 'ArrowRight' && nextChapter) {
        e.preventDefault();
        router.push(`/read/${encodeURIComponent(slug)}/${nextChapter.chapterNumber}`);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [jumpOpen, manga, nextChapter, prevChapter, router, settingsOpen, slug]);

  const canvasHex = READER_CANVAS_HEX[settings.canvasTone];
  const effectiveChromeVisible = chromeVisible || settingsOpen || jumpOpen;

  if (loading) {
    return (
      <div
        className="min-h-screen text-white flex flex-col items-center justify-center px-4"
        style={{ background: canvasHex }}
      >
        <Loader2 size={28} className="animate-spin text-[var(--accent)] mb-3" />
        <p className="text-sm text-zinc-400">Loading chapter...</p>
      </div>
    );
  }

  if (error || !manga) {
    return (
      <div
        className="min-h-screen text-white flex flex-col items-center justify-center px-4 text-center"
        style={{ background: canvasHex }}
      >
        <BookOpen size={36} className="text-zinc-500 mb-3" />
        <h1 className="ink-display-crimson text-2xl font-bold mb-2">Series Not Found</h1>
        <p className="text-sm text-zinc-400 mb-6">{error || 'Unable to find this manga.'}</p>
        <Link href="/browse" className="btn-accent min-h-[44px] px-6 inline-flex items-center gap-2 text-sm">
          <ArrowLeft size={15} />
          Browse Catalog
        </Link>
      </div>
    );
  }

  if (manga.isAdult) {
    return (
      <div className="min-h-screen bg-[#060608] text-white flex flex-col items-center justify-center px-5 text-center">
        <div className="w-16 h-16 mb-5 rounded-full border border-[#E11D48]/30 bg-[#E11D48]/[0.1] flex items-center justify-center">
          <ShieldAlert size={28} className="text-[var(--accent)]" />
        </div>
        <h1 className="ink-display-crimson text-2xl font-bold tracking-tight mb-2">
          18+ Restricted Content
        </h1>
        <p className="text-sm text-zinc-400 max-w-md mb-6">
          This series is marked as mature (18+) and is hidden while Family Mode is active.
        </p>
        <Link href={`/manga/${slug}`} className="btn-accent min-h-[44px] px-6 inline-flex items-center gap-2 text-sm">
          <ArrowLeft size={15} />
          Back to Series
        </Link>
      </div>
    );
  }

  if (!activeChapter) {
    return (
      <div
        className="min-h-screen text-white flex flex-col items-center justify-center px-4 text-center"
        style={{ background: canvasHex }}
      >
        <BookOpen size={36} className="text-zinc-500 mb-3" />
        <h1 className="ink-display-crimson text-2xl font-bold mb-2">Chapter Not Found</h1>
        <p className="text-sm text-zinc-400 mb-6">
          Chapter {chapterParam} of {manga.title} could not be found.
        </p>
        <Link href={`/manga/${slug}`} className="btn-accent min-h-[44px] px-6 inline-flex items-center gap-2 text-sm">
          <List size={15} />
          All Chapters
        </Link>
      </div>
    );
  }

  const externalReadUrl =
    activeChapter.readLink &&
    /^https?:\/\//i.test(activeChapter.readLink)
      ? activeChapter.readLink
      : null;

  const cleanChapterTitle =
    activeChapter.title &&
    activeChapter.title.toLowerCase() !== `chapter ${activeChapter.chapterNumber}`
      ? activeChapter.title
      : '';

  return (
    <div
      className="min-h-screen text-white flex flex-col transition-colors duration-200"
      style={{ background: canvasHex }}
    >
      {/* Razor-thin Surgical Crimson Reading Progress Bar (always visible) */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-50 h-[2px] bg-white/[0.06] pointer-events-none"
      >
        <div
          className="h-full bg-[#E11D48] transition-[width] duration-100 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Floating Frosted Top Reader Chrome (auto-hide on center tap) */}
      <header
        data-reader-chrome="true"
        className={`fixed top-[2px] inset-x-0 z-40 border-b border-white/[0.08] bg-[#060608]/88 backdrop-blur-xl transition-all duration-200 ease-out ${
          effectiveChromeVisible
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-5xl mx-auto px-2.5 sm:px-5 h-12 sm:h-[54px] flex items-center justify-between gap-2">
          {/* Left: Back to series + Title/Quick Jump trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Link
              href={`/manga/${slug}`}
              className="shrink-0 w-9 h-9 sm:w-auto sm:px-3 rounded-full text-[11px] font-medium bg-white/[0.07] hover:bg-white/[0.15] border border-white/[0.08] text-zinc-100 inline-flex items-center justify-center gap-1.5 transition-colors"
              aria-label="Back to series chapters"
              title="Back to series"
            >
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">Series</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setJumpOpen(true);
              }}
              className="min-w-0 flex items-center gap-1.5 px-2.5 py-1 min-h-[36px] rounded-full hover:bg-white/[0.07] text-left transition-colors cursor-pointer"
              title="Quick chapter jump"
              aria-label="Open quick chapter jump"
            >
              <span className="min-w-0">
                <span className="block text-[10px] text-zinc-400 truncate leading-tight">
                  {manga.title}
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-white truncate leading-tight">
                  <span className="font-mono-num tabular-nums">
                    Ch. {activeChapter.chapterNumber}
                  </span>
                  {cleanChapterTitle ? (
                    <span className="hidden md:inline font-normal text-zinc-300 truncate">
                      — {cleanChapterTitle}
                    </span>
                  ) : null}
                  <ChevronDown size={12} className="text-zinc-400 shrink-0" />
                </span>
              </span>
            </button>
          </div>

          {/* Right: Page counter + Settings + Prev/Next */}
          <div className="flex items-center gap-1 shrink-0">
            {pages.length > 0 && (
              <span
                className="font-mono-num tabular-nums text-[11px] font-medium text-zinc-200 px-2.5 min-h-[32px] rounded-full bg-white/[0.05] border border-white/[0.08] inline-flex items-center whitespace-nowrap"
                aria-label={`Page ${currentPageIdx + 1} of ${pages.length}`}
              >
                {currentPageIdx + 1} / {pages.length}
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                setJumpOpen(false);
                setSettingsOpen((prev) => !prev);
              }}
              aria-label="Reader settings"
              aria-expanded={settingsOpen}
              className={`min-w-[34px] min-h-[34px] px-2 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
                settingsOpen
                  ? 'bg-[#E11D48]/[0.16] border-[#E11D48]/50 text-[#FB7185]'
                  : 'bg-white/[0.07] hover:bg-white/[0.15] border-white/[0.08] text-zinc-100'
              }`}
              title="Reader settings"
            >
              <SlidersHorizontal size={14} />
            </button>

            {prevChapter ? (
              <Link
                href={`/read/${slug}/${prevChapter.chapterNumber}`}
                className="hidden sm:inline-flex min-w-[34px] min-h-[34px] px-2.5 rounded-full text-xs font-medium bg-white/[0.07] hover:bg-white/[0.15] border border-white/[0.08] items-center justify-center gap-1 transition-colors"
                aria-label={`Previous chapter ${prevChapter.chapterNumber}`}
              >
                <ChevronLeft size={14} />
                <span className="hidden md:inline">Prev</span>
              </Link>
            ) : (
              <span className="hidden sm:inline-flex min-w-[34px] min-h-[34px] px-2.5 rounded-full text-xs font-medium bg-white/[0.03] text-zinc-600 border border-white/[0.05] items-center justify-center gap-1 cursor-not-allowed">
                <ChevronLeft size={14} />
                <span className="hidden md:inline">Prev</span>
              </span>
            )}

            {nextChapter ? (
              <Link
                href={`/read/${slug}/${nextChapter.chapterNumber}`}
                className="hidden sm:inline-flex min-w-[34px] min-h-[34px] px-3 rounded-full text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white items-center justify-center gap-1 transition-colors"
                aria-label={`Next chapter ${nextChapter.chapterNumber}`}
              >
                <span className="hidden md:inline">Next</span>
                <ChevronRight size={14} />
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Reader Area (spacer clears fixed header initially) */}
      <main
        className="flex-1 w-full pt-12 sm:pt-[56px] pb-20 sm:pb-16"
        onPointerDown={handleReaderPointerDown}
        onPointerMove={handleReaderPointerMove}
        onPointerUp={handleReaderPointerUp}
        onPointerCancel={handleReaderPointerCancel}
      >
        {pages.length > 0 ? (
          <div className={WIDTH_CONTAINER_CLASS[settings.widthMode]}>
            <div
              ref={pagesContainerRef}
              className={`flex flex-col m-0 p-0 leading-[0] select-none transition-[filter] duration-150 ${
                settings.pageGap ? 'gap-2.5 sm:gap-3.5' : 'gap-0'
              }`}
              style={{
                filter: settings.brightness < 100 ? `brightness(${settings.brightness}%)` : undefined,
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              {pages.map((page, index) => (
                <ReaderPageImage
                  key={`${activeChapter.id}-${page.pageNumber}-${page.fileId}`}
                  page={page}
                  totalPages={pages.length}
                  mangaTitle={manga.title}
                  chapterNumber={activeChapter.chapterNumber}
                  onVisible={handlePageVisible}
                  onImageSettled={handleImageSettled}
                  eager={
                    resumeTargetIdx !== null && Math.abs(index - resumeTargetIdx) <= 2
                  }
                  index={index}
                  canvasHex={canvasHex}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-lg mx-auto px-5 py-20 text-center" data-reader-chrome="true">
            <div className="border-y border-white/[0.08] py-10">
              <ExternalLink size={28} className="mx-auto mb-3 text-[var(--accent)]" />
              <h2 className="ink-display-crimson text-xl font-bold tracking-tight mb-2">
                External Chapter Source
              </h2>
              <p className="text-sm text-zinc-400 mb-6 leading-relaxed">
                This chapter is hosted on an external source and does not have internal CDN pages yet.
              </p>
              {externalReadUrl ? (
                <a
                  href={externalReadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-accent min-h-[44px] px-6 inline-flex items-center gap-2 text-sm"
                >
                  Open External Source
                  <ExternalLink size={15} />
                </a>
              ) : (
                <p className="text-xs text-zinc-500">
                  No external read link is available for this chapter.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Dynamic Inline SVG Chapter End Cap */}
        {pages.length > 0 && (
          <ChapterEndCap
            chapterNumber={activeChapter.chapterNumber}
            hasNextChapter={Boolean(nextChapter)}
          />
        )}

        {/* End-of-Chapter High-Contrast Next Chapter CTA & Quick Nav */}
        <section
          data-reader-chrome="true"
          className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-2 pb-4"
        >
          <div className="border-y border-white/[0.08] py-8 sm:py-10 text-center space-y-5">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-400">
                End of Chapter {activeChapter.chapterNumber}
              </p>
              <p className="text-sm text-zinc-300 mt-1 truncate">{manga.title}</p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              {nextChapter ? (
                <Link
                  href={`/read/${slug}/${nextChapter.chapterNumber}`}
                  className="btn-accent w-full sm:w-auto min-h-[50px] px-8 inline-flex items-center justify-center gap-2 text-sm sm:text-base font-bold"
                >
                  Next: Chapter {nextChapter.chapterNumber}
                  <ChevronRight size={17} />
                </Link>
              ) : (
                <Link
                  href={`/manga/${slug}`}
                  className="btn-accent w-full sm:w-auto min-h-[50px] px-8 inline-flex items-center justify-center gap-2 text-sm sm:text-base font-bold"
                >
                  <List size={16} />
                  Back to All Chapters
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {prevChapter && (
                <Link
                  href={`/read/${slug}/${prevChapter.chapterNumber}`}
                  className="px-4 min-h-[38px] rounded-full text-xs font-medium bg-white/[0.06] hover:bg-white/[0.13] border border-white/[0.09] text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <ChevronLeft size={14} />
                  Ch. {prevChapter.chapterNumber}
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(false);
                  setJumpOpen(true);
                }}
                className="px-4 min-h-[38px] rounded-full text-xs font-medium bg-white/[0.06] hover:bg-white/[0.13] border border-white/[0.09] text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <List size={13} />
                Jump Chapter
              </button>

              <button
                type="button"
                onClick={handleBackToTop}
                className="px-4 min-h-[38px] rounded-full text-xs font-medium bg-white/[0.06] hover:bg-white/[0.13] border border-white/[0.09] text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowUp size={13} />
                Back to Top
              </button>
            </div>
          </div>
        </section>

        {/* End-of-Chapter Reader Review & Comment Box */}
        <ChapterReviewSection
          mangaSlug={slug}
          mangaTitle={manga.title}
          chapterNumber={activeChapter.chapterNumber}
        />
      </main>

      {/* Floating Bottom Frosted Quick Pill Bar (one-handed mobile control, auto-hides on center tap) */}
      <nav
        aria-label="Reader quick controls"
        data-reader-chrome="true"
        className={`fixed inset-x-0 z-40 px-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] flex justify-center transition-all duration-200 ease-out ${
          effectiveChromeVisible
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-24 opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="inline-flex items-center gap-1 p-1.5 rounded-full text-white"
          style={{
            background: 'rgba(10, 10, 14, 0.86)',
            backdropFilter: 'blur(24px) saturate(140%)',
            WebkitBackdropFilter: 'blur(24px) saturate(140%)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            boxShadow: '0 16px 48px -12px rgba(0, 0, 0, 0.72)',
          }}
        >
          {prevChapter ? (
            <Link
              href={`/read/${slug}/${prevChapter.chapterNumber}`}
              aria-label={`Previous chapter ${prevChapter.chapterNumber}`}
              className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-200 hover:text-white hover:bg-white/[0.1] transition-colors"
            >
              <ChevronLeft size={17} />
            </Link>
          ) : (
            <span className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-600 cursor-not-allowed">
              <ChevronLeft size={17} />
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setSettingsOpen(false);
              setJumpOpen(true);
            }}
            className="min-h-[40px] px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.13] border border-white/[0.08] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
          >
            <List size={13} className="text-[#E11D48]" />
            <span className="font-mono-num tabular-nums">Ch. {activeChapter.chapterNumber}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setJumpOpen(false);
              setSettingsOpen((prev) => !prev);
            }}
            aria-label="Open reader display settings"
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              settingsOpen
                ? 'bg-[#E11D48]/[0.2] text-[#FB7185]'
                : 'text-zinc-200 hover:text-white hover:bg-white/[0.1]'
            }`}
          >
            <SlidersHorizontal size={16} />
          </button>

          <button
            type="button"
            onClick={handleBackToTop}
            aria-label="Scroll back to top"
            className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-200 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
          >
            <ArrowUp size={16} />
          </button>

          {nextChapter ? (
            <Link
              href={`/read/${slug}/${nextChapter.chapterNumber}`}
              aria-label={`Next chapter ${nextChapter.chapterNumber}`}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-[#E11D48] hover:bg-[#BE123C] text-white transition-colors"
            >
              <ChevronRight size={17} />
            </Link>
          ) : (
            <span className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-600 cursor-not-allowed">
              <ChevronRight size={17} />
            </span>
          )}
        </div>
      </nav>

      {/* Auto-Resume Floating Status Pill (auto-hides after 4s) */}
      {resumePillPage !== null && (
        <div
          role="status"
          aria-live="polite"
          data-reader-chrome="true"
          data-resume-pill="true"
          className="fixed inset-x-0 z-50 px-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] flex justify-center pointer-events-none"
        >
          <div
            className="pointer-events-auto inline-flex items-center gap-2.5 pl-3.5 pr-2 py-1.5 rounded-full text-xs text-zinc-100"
            style={{
              background: 'rgba(10, 10, 14, 0.9)',
              backdropFilter: 'blur(20px) saturate(140%)',
              WebkitBackdropFilter: 'blur(20px) saturate(140%)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              boxShadow: '0 12px 36px -10px rgba(0, 0, 0, 0.72)',
            }}
          >
            <span className="font-medium whitespace-nowrap">
              Resumed at Page <span className="font-mono-num font-bold text-[#FB7185]">{resumePillPage}</span>
            </span>
            <button
              type="button"
              onClick={handleStartFromPageOne}
              className="px-2.5 min-h-[28px] rounded-full text-[11px] font-semibold bg-white/[0.1] hover:bg-[#E11D48] text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Start from Page 1
            </button>
          </div>
        </div>
      )}

      {/* Sheets */}
      <ReaderSettingsSheet
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
      />

      <ChapterJumpSheet
        isOpen={jumpOpen}
        onClose={() => setJumpOpen(false)}
        slug={slug}
        mangaTitle={manga.title}
        chapters={ascChapters}
        activeChapterNumber={activeChapter.chapterNumber}
      />
    </div>
  );
}
