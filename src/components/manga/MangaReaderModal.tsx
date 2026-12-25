'use client';

import React, { useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';
import type { Chapter } from '@/lib/firestore';

interface MangaReaderModalProps {
  chapter: Chapter | null;
  mangaTitle: string;
  onClose: () => void;
  onSelectChapter?: (chapter: Chapter) => void;
  prevChapter?: Chapter | null;
  nextChapter?: Chapter | null;
}

export function MangaReaderModal({
  chapter,
  mangaTitle,
  onClose,
  onSelectChapter,
  prevChapter,
  nextChapter,
}: MangaReaderModalProps) {
  useEffect(() => {
    if (!chapter) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [chapter, onClose]);

  if (!chapter) return null;

  const pages = [...(chapter.pages || [])].sort((a, b) => a.pageNumber - b.pageNumber);

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-[#0B0B0E] text-white"
      role="dialog"
      aria-modal="true"
      aria-label={`${mangaTitle} — ${chapter.title}`}
    >
      {/* Compact Frosted Hairline Sticky Reader Header */}
      <header className="h-12 sm:h-[52px] px-2.5 sm:px-5 flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#060608]/88 backdrop-blur-xl shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen size={15} className="text-[var(--accent)] shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] text-zinc-400 truncate leading-tight">{mangaTitle}</p>
            <h2 className="text-xs font-semibold text-white truncate leading-tight">
              Ch. {chapter.chapterNumber}: {chapter.title || `Chapter ${chapter.chapterNumber}`}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="hidden sm:inline font-mono-num text-[11px] text-zinc-300 px-2 py-1 rounded-full bg-white/[0.05] border border-white/[0.06] mr-1">
            {pages.length} {pages.length === 1 ? 'page' : 'pages'}
          </span>

          {prevChapter && onSelectChapter && (
            <button
              type="button"
              onClick={() => onSelectChapter(prevChapter)}
              className="min-w-[34px] min-h-[34px] px-2 sm:px-2.5 rounded-full text-xs font-medium bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.08] flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <ChevronLeft size={14} />
              <span className="hidden sm:inline">Prev</span>
            </button>
          )}

          {nextChapter && onSelectChapter && (
            <button
              type="button"
              onClick={() => onSelectChapter(nextChapter)}
              className="min-w-[34px] min-h-[34px] px-2.5 sm:px-3 rounded-full text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight size={14} />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full bg-white/[0.08] hover:bg-[var(--accent)] border border-white/[0.08] transition-colors cursor-pointer ml-0.5"
            aria-label="Close reader"
          >
            <X size={16} />
          </button>
        </div>
      </header>

      {/* Vertical Webtoon / Manga Page Stream */}
      <div className="flex-1 overflow-y-auto">
        <div
          className="max-w-3xl mx-auto p-0 sm:px-4 sm:py-4 flex flex-col gap-0 leading-[0] select-none"
          onContextMenu={(e) => e.preventDefault()}
        >
          {pages.length === 0 ? (
            <div className="py-24 text-center text-zinc-400 text-sm leading-normal">
              No hosted pages found for this chapter.
            </div>
          ) : (
            pages.map((page, index) => {
              const src = `/api/image/${encodeURIComponent(page.fileId)}`;
              return (
                <figure
                  key={`${page.pageNumber}-${page.fileId}`}
                  onContextMenu={(e) => e.preventDefault()}
                  onDragStart={(e) => e.preventDefault()}
                  className="relative w-full m-0 p-0 border-0 rounded-none leading-[0] bg-[#0B0B0E] select-none"
                >
                  <img
                    src={src}
                    alt={`${mangaTitle} Chapter ${chapter.chapterNumber} — Page ${page.pageNumber}`}
                    loading={index < 2 ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    onDragStart={(e) => e.preventDefault()}
                    className="protected-page-img w-full h-auto block m-0 p-0 border-0 rounded-none select-none"
                  />
                  <div
                    aria-hidden="true"
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    onDragStart={(e) => e.preventDefault()}
                    className="protected-page-img absolute inset-0 z-10 pointer-events-auto bg-transparent touch-auto select-none"
                  />
                </figure>
              );
            })
          )}
        </div>

        {/* Compact Bottom Chapter Navigation */}
        <div className="max-w-3xl mx-auto px-3 sm:px-5 py-5 flex items-center justify-between gap-2.5 border-t border-white/[0.08]">
          {prevChapter && onSelectChapter ? (
            <button
              type="button"
              onClick={() => onSelectChapter(prevChapter)}
              className="px-4 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.08] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ChevronLeft size={15} />
              Previous
            </button>
          ) : (
            <div />
          )}

          {nextChapter && onSelectChapter ? (
            <button
              type="button"
              onClick={() => onSelectChapter(nextChapter)}
              className="btn-accent text-xs sm:text-sm px-4 py-2 min-h-[40px] flex items-center gap-1.5 cursor-pointer"
            >
              Next Chapter
              <ChevronRight size={15} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.08] transition-colors cursor-pointer"
            >
              Back to Series
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
