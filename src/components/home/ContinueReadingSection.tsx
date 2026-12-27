'use client';

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Play, Trash2 } from 'lucide-react';
import { FALLBACK_COVER_ASSET } from '@/lib/assets';
import {
  READING_HISTORY_EVENT,
  READING_HISTORY_STORAGE_KEY,
  clearReadingHistory,
  getContinueReadingList,
  type ReadingHistoryEntry,
} from '@/lib/reading-history';

const MAX_HOME_ITEMS = 12;

export function ContinueReadingSection() {
  const [items, setItems] = useState<ReadingHistoryEntry[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      setItems(getContinueReadingList(MAX_HOME_ITEMS));
    };
    sync();

    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === READING_HISTORY_STORAGE_KEY) {
        sync();
      }
    };

    window.addEventListener(READING_HISTORY_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(READING_HISTORY_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  if (items.length === 0) return null;

  const scrollRail = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.72), behavior: 'smooth' });
  };

  const handleClear = () => {
    clearReadingHistory();
    setConfirmClear(false);
    setItems([]);
  };

  return (
    <section
      className="py-8 sm:py-10 border-b"
      style={{ borderColor: 'var(--border-hairline)' }}
      aria-labelledby="continue-reading-heading"
    >
      <div className="flex items-end justify-between gap-4 mb-5 sm:mb-6">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-1.5">
            Resume Session
          </p>
          <h2
            id="continue-reading-heading"
            className="font-display ink-display-crimson font-bold text-2xl sm:text-3xl tracking-[-0.03em]"
          >
            Continue Reading
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              aria-label="Clear reading history"
              className="inline-flex items-center gap-1 px-3 h-8 rounded-full text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] border border-transparent hover:border-[var(--border-hairline)] transition-colors cursor-pointer"
            >
              <Trash2 size={12} />
              <span className="hidden sm:inline">Clear</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleClear}
                className="px-3 h-8 rounded-full text-[11px] font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors cursor-pointer"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 h-8 rounded-full text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {items.length > 2 && (
            <>
              <button
                type="button"
                onClick={() => scrollRail(-1)}
                aria-label="Scroll continue reading left"
                className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() => scrollRail(1)}
                aria-label="Scroll continue reading right"
                className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                <ChevronRight size={15} />
              </button>
            </>
          )}
        </div>
      </div>

      <div
        ref={railRef}
        className="deck-perspective flex items-stretch gap-3.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-2 -mx-5 px-5 scroll-px-5 sm:mx-0 sm:px-0 sm:scroll-px-0"
      >
        {items.map((entry) => {
          const pageQuery = entry.lastPage && entry.lastPage > 1 ? `?page=${entry.lastPage}` : '';
          const readHref = `/read/${encodeURIComponent(entry.slug)}/${encodeURIComponent(
            String(entry.lastChapterNumber)
          )}${pageQuery}`;
          const coverSrc = entry.coverImage || FALLBACK_COVER_ASSET.src;
          const hasPageProgress = Boolean(entry.lastPage && entry.totalPages && entry.totalPages > 0);
          const progressPct = hasPageProgress
            ? Math.min(100, Math.max(4, Math.round(((entry.lastPage || 1) / (entry.totalPages || 1)) * 100)))
            : null;
          const progressNote = hasPageProgress
            ? `P. ${entry.lastPage}/${entry.totalPages}`
            : entry.lastPage
              ? `P. ${entry.lastPage}`
              : `${entry.readChapters.length} read`;

          return (
            <Link
              key={entry.slug}
              href={readHref}
              className="group snap-start shrink-0 w-[260px] sm:w-[292px] flex items-center gap-3.5 p-2.5 sm:p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            >
              {/* Compact 3D Collector Cover Plate */}
              <div
                className="deck-poster tactile-sheen relative shrink-0 w-[56px] sm:w-[62px] rounded-lg overflow-hidden bg-[#060608]"
                style={{ aspectRatio: '2/3' }}
              >
                <Image
                  src={coverSrc}
                  alt={entry.title}
                  fill
                  className="object-cover"
                  unoptimized={true}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = FALLBACK_COVER_ASSET.src;
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
                  }}
                />
              </div>

              {/* Meta & Progress */}
              <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)] truncate">
                    Ch. {entry.lastChapterNumber}
                  </p>
                  <h3 className="font-display text-sm font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors mt-0.5">
                    {entry.title}
                  </h3>
                  {entry.banglaTitle && (
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {entry.banglaTitle}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num tabular-nums text-[11px] text-[var(--text-muted)] truncate">
                      {progressNote}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--text-secondary)] group-hover:text-[var(--accent)] transition-colors shrink-0">
                      <Play size={10} className="fill-current" />
                      Resume
                    </span>
                  </div>

                  {progressPct !== null && (
                    <div
                      aria-hidden="true"
                      className="h-[2px] w-full rounded-full bg-[var(--border-hairline)] overflow-hidden"
                    >
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
