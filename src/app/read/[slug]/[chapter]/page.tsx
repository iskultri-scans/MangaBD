'use client';

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  List,
  ExternalLink,
  RotateCcw,
  ShieldAlert,
  ArrowLeft,
  BookOpen,
  Loader2,
} from 'lucide-react';
import { getMangaBySlug, type Manga, type Chapter, type ChapterPage } from '@/lib/firestore';

interface ReaderPageProps {
  page: ChapterPage;
  totalPages: number;
  mangaTitle: string;
  chapterNumber: number;
  onVisible: (index: number) => void;
  index: number;
}

function ReaderPageImage({
  page,
  totalPages,
  mangaTitle,
  chapterNumber,
  onVisible,
  index,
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

  const baseSrc = `/api/image/${encodeURIComponent(page.fileId)}`;
  const src = retryCount > 0 ? `${baseSrc}?retry=${retryCount}` : baseSrc;

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setStatus('loaded');
    }
  }, [src]);

  const handleRetry = () => {
    setStatus('loading');
    setRetryCount((prev) => prev + 1);
  };

  return (
    <figure
      ref={figureRef}
      data-page-index={index}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className="relative w-full m-0 p-0 border-0 rounded-none leading-[0] bg-[#0B0B0E] select-none"
    >
      {status === 'loading' && (
        <div className="w-full min-h-[280px] sm:min-h-[420px] flex flex-col items-center justify-center gap-2 text-zinc-400 leading-normal bg-[#131317]">
          <Loader2 size={22} className="animate-spin text-[var(--accent)]" />
          <span className="font-mono-num text-xs">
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
            loading={index < 2 ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={index === 0 ? 'high' : 'auto'}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            onLoad={() => setStatus('loaded')}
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

export default function ChapterReaderPage() {
  const params = useParams<{ slug: string; chapter: string }>();
  const slug = typeof params?.slug === 'string' ? decodeURIComponent(params.slug) : '';
  const chapterParam = typeof params?.chapter === 'string' ? decodeURIComponent(params.chapter) : '';

  const [manga, setManga] = useState<Manga | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const preloadedFileIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setCurrentPageIdx(0);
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

  // Preload next 3 pages from current scroll position
  useEffect(() => {
    if (pages.length === 0 || typeof window === 'undefined') return;
    const targets = [
      pages[currentPageIdx + 1],
      pages[currentPageIdx + 2],
      pages[currentPageIdx + 3],
    ].filter((p): p is ChapterPage => Boolean(p && p.fileId));

    for (const p of targets) {
      if (preloadedFileIds.current.has(p.fileId)) continue;
      preloadedFileIds.current.add(p.fileId);
      const img = new window.Image();
      img.decoding = 'async';
      img.src = `/api/image/${encodeURIComponent(p.fileId)}`;
    }
  }, [currentPageIdx, pages]);

  const handlePageVisible = useCallback((idx: number) => {
    setCurrentPageIdx((prev) => (prev === idx ? prev : idx));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0B0E] text-white flex flex-col items-center justify-center px-4">
        <Loader2 size={28} className="animate-spin text-[var(--accent)] mb-3" />
        <p className="text-sm text-zinc-400">Loading chapter...</p>
      </div>
    );
  }

  if (error || !manga) {
    return (
      <div className="min-h-screen bg-[#0B0B0E] text-white flex flex-col items-center justify-center px-4 text-center">
        <BookOpen size={36} className="text-zinc-500 mb-3" />
        <h1 className="font-display text-2xl font-bold mb-2">Series Not Found</h1>
        <p className="text-sm text-zinc-400 mb-6">{error || 'Unable to find this manga.'}</p>
        <Link href="/browse" className="btn-accent inline-flex items-center gap-2 text-sm">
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
        <h1 className="font-display text-2xl font-bold tracking-tight mb-2">18+ Restricted Content</h1>
        <p className="text-sm text-zinc-400 max-w-md mb-6">
          This series is marked as mature (18+) and is hidden while Family Mode is active.
        </p>
        <Link href={`/manga/${slug}`} className="btn-accent inline-flex items-center gap-2 text-sm">
          <ArrowLeft size={15} />
          Back to Series
        </Link>
      </div>
    );
  }

  if (!activeChapter) {
    return (
      <div className="min-h-screen bg-[#0B0B0E] text-white flex flex-col items-center justify-center px-4 text-center">
        <BookOpen size={36} className="text-zinc-500 mb-3" />
        <h1 className="font-display text-2xl font-bold mb-2">Chapter Not Found</h1>
        <p className="text-sm text-zinc-400 mb-6">
          Chapter {chapterParam} of {manga.title} could not be found.
        </p>
        <Link href={`/manga/${slug}`} className="btn-accent inline-flex items-center gap-2 text-sm">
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

  return (
    <div className="min-h-screen bg-[#0B0B0E] text-white flex flex-col">
      {/* Compact Frosted Hairline Sticky Reader Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#060608]/88 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-2.5 sm:px-5 h-12 sm:h-[52px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href={`/manga/${slug}`}
              className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-full text-[11px] font-medium bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.08] text-zinc-100 transition-colors"
              title="All chapters"
            >
              <List size={13} />
              <span className="hidden sm:inline">Chapters</span>
            </Link>

            <div className="min-w-0">
              <p className="text-[10px] text-zinc-400 truncate leading-tight">{manga.title}</p>
              <h1 className="text-xs font-semibold text-white truncate leading-tight">
                Ch. {activeChapter.chapterNumber}
                {activeChapter.title &&
                activeChapter.title.toLowerCase() !== `chapter ${activeChapter.chapterNumber}`
                  ? ` — ${activeChapter.title}`
                  : ''}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {pages.length > 0 && (
              <span className="font-mono-num text-[11px] text-zinc-300 px-2 py-1 rounded-full bg-white/[0.05] border border-white/[0.06]">
                {currentPageIdx + 1}/{pages.length}
              </span>
            )}

            {prevChapter ? (
              <Link
                href={`/read/${slug}/${prevChapter.chapterNumber}`}
                className="min-w-[34px] min-h-[34px] px-2 sm:px-2.5 rounded-full text-xs font-medium bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.08] inline-flex items-center justify-center gap-1 transition-colors"
                aria-label={`Previous chapter ${prevChapter.chapterNumber}`}
              >
                <ChevronLeft size={14} />
                <span className="hidden sm:inline">Prev</span>
              </Link>
            ) : (
              <span className="min-w-[34px] min-h-[34px] px-2 sm:px-2.5 rounded-full text-xs font-medium bg-white/[0.03] text-zinc-600 border border-white/[0.05] inline-flex items-center justify-center gap-1 cursor-not-allowed">
                <ChevronLeft size={14} />
                <span className="hidden sm:inline">Prev</span>
              </span>
            )}

            {nextChapter ? (
              <Link
                href={`/read/${slug}/${nextChapter.chapterNumber}`}
                className="min-w-[34px] min-h-[34px] px-2.5 sm:px-3 rounded-full text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white inline-flex items-center justify-center gap-1 transition-colors"
                aria-label={`Next chapter ${nextChapter.chapterNumber}`}
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight size={14} />
              </Link>
            ) : (
              <span className="min-w-[34px] min-h-[34px] px-2.5 sm:px-3 rounded-full text-xs font-medium bg-white/[0.03] text-zinc-600 border border-white/[0.05] inline-flex items-center justify-center gap-1 cursor-not-allowed">
                <span className="hidden sm:inline">Next</span>
                <ChevronRight size={14} />
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Reader Content */}
      <main className="flex-1 w-full">
        {pages.length > 0 ? (
          <div className="w-full max-w-3xl mx-auto p-0 sm:px-4 sm:py-4">
            <div
              className="flex flex-col gap-0 m-0 p-0 leading-[0] select-none"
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
                  index={index}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-lg mx-auto px-5 py-20 text-center">
            <div className="border-y border-white/[0.08] py-10">
              <ExternalLink size={28} className="mx-auto mb-3 text-[var(--accent)]" />
              <h2 className="font-display text-xl font-bold tracking-tight mb-2">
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
      </main>

      {/* Compact Bottom Chapter Navigation Pill Bar */}
      <footer className="border-t border-white/[0.08] bg-[#060608]/95 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-3 sm:px-5 py-4 sm:py-5 flex items-center justify-between gap-2.5">
          {prevChapter ? (
            <Link
              href={`/read/${slug}/${prevChapter.chapterNumber}`}
              className="px-3.5 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.08] inline-flex items-center gap-1.5 transition-colors"
            >
              <ChevronLeft size={15} />
              Ch. {prevChapter.chapterNumber}
            </Link>
          ) : (
            <div />
          )}

          <Link
            href={`/manga/${slug}`}
            className="px-3.5 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-medium bg-white/[0.04] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <List size={14} />
            Chapters
          </Link>

          {nextChapter ? (
            <Link
              href={`/read/${slug}/${nextChapter.chapterNumber}`}
              className="btn-accent text-xs sm:text-sm px-4 py-2 min-h-[40px] inline-flex items-center gap-1.5"
            >
              Ch. {nextChapter.chapterNumber}
              <ChevronRight size={15} />
            </Link>
          ) : (
            <div />
          )}
        </div>
      </footer>
    </div>
  );
}
