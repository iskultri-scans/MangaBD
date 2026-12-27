'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { BookOpen, ExternalLink, ChevronUp, Search, ArrowUpRight, Check } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { getMangaHistory } from '@/lib/reading-history';
import type { Chapter } from '@/lib/firestore';

interface ChapterListProps {
  chapters: Chapter[];
  mangaTitle: string;
  mangaSlug: string;
  readChapters?: number[];
}

export function ChapterList({ chapters, mangaTitle, mangaSlug, readChapters }: ChapterListProps) {
  const [expanded, setExpanded] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [localReadChapters, setLocalReadChapters] = useState<number[]>([]);

  useEffect(() => {
    setMounted(true);
    if (readChapters === undefined) {
      const entry = getMangaHistory(mangaSlug);
      setLocalReadChapters(entry?.readChapters || []);
    }
  }, [mangaSlug, readChapters]);

  const readSet = useMemo(() => {
    const source = readChapters !== undefined ? readChapters : localReadChapters;
    return new Set(source);
  }, [readChapters, localReadChapters]);

  const filteredChapters = chapters.filter(
    (ch) =>
      ch.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ch.chapterNumber.toString().includes(searchQuery)
  );

  const sortedChapters = sortAsc
    ? [...filteredChapters].sort((a, b) => a.chapterNumber - b.chapterNumber)
    : filteredChapters;

  return (
    <section
      className="mt-12 sm:mt-14 pt-8 border-t"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      {/* Clean Editorial Header */}
      <div className="flex items-end justify-between gap-4 mb-5">
        <div className="relative flex items-center gap-3 text-left group">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-1.5">
              Release Index
            </p>
            <h2 className="font-display ink-display-crimson text-2xl sm:text-3xl font-bold tracking-[-0.025em] inline-flex items-baseline gap-2.5">
              Chapters
              <span className="font-mono-num text-sm sm:text-base font-medium text-[var(--text-muted)]">
                {chapters.length}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Collapse chapter list' : 'Expand chapter list'}
            className="mt-5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] cursor-pointer after:absolute after:inset-0"
          >
            <ChevronUp
              size={18}
              className={`transition-transform duration-200 ${
                expanded ? '' : 'rotate-180'
              }`}
            />
          </button>
        </div>

        {expanded && (
          <button
            type="button"
            onClick={() => setSortAsc(!sortAsc)}
            className="px-3.5 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer min-h-[38px]"
            style={{
              background: 'transparent',
              borderColor: sortAsc ? 'var(--accent)' : 'var(--border-strong)',
              color: sortAsc ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            {sortAsc ? 'Oldest First' : 'Newest First'}
          </button>
        )}
      </div>

      {expanded && (
        <div>
          {/* Minimal Pill Filter Input */}
          <div className="relative max-w-sm mb-4">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by chapter number or title..."
              className="w-full pl-9 pr-4 py-2.5 rounded-full text-xs sm:text-sm outline-none transition-colors border focus:border-[var(--accent)]"
              style={{
                background: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {/* Box-Free Hairline Timeline Rows */}
          <div
            className="border-t max-h-[560px] overflow-y-auto pr-1"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {sortedChapters.length === 0 ? (
              <div className="text-center py-12 text-[var(--text-muted)] text-sm">
                {chapters.length === 0 ? 'No chapters available yet.' : 'No matching chapters found.'}
              </div>
            ) : (
              sortedChapters.map((chapter) => {
                const hostedCount = chapter.pages?.length || 0;
                const hasPages = hostedCount > 0;
                const internalHref = `/read/${encodeURIComponent(mangaSlug)}/${chapter.chapterNumber}`;
                const safeExternal =
                  chapter.readLink && /^https?:\/\//i.test(chapter.readLink)
                    ? chapter.readLink
                    : null;
                const dateLabel =
                  mounted && chapter.createdAt ? formatDate(chapter.createdAt) : '';
                const isRead = mounted && readSet.has(chapter.chapterNumber);

                const rowInner = (
                  <>
                    <div className="flex items-center gap-3.5 sm:gap-5 flex-1 min-w-0">
                      <span
                        className={`shrink-0 w-10 sm:w-12 font-mono-num text-sm sm:text-base font-bold transition-colors ${
                          isRead
                            ? 'text-[var(--text-muted)] group-hover:text-[var(--accent)]'
                            : 'text-[var(--accent)]/85 group-hover:text-[var(--accent)]'
                        }`}
                      >
                        {String(chapter.chapterNumber).padStart(2, '0')}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm sm:text-[15px] font-medium truncate transition-colors flex items-center gap-1.5 ${
                            isRead
                              ? 'text-[var(--text-muted)] group-hover:text-[var(--accent)]'
                              : 'text-[var(--text-primary)] group-hover:text-[var(--accent)]'
                          }`}
                        >
                          <span className="truncate">
                            {chapter.title || `Chapter ${chapter.chapterNumber}`}
                          </span>
                          {isRead && (
                            <span
                              className="inline-flex items-center justify-center shrink-0 w-4 h-4 rounded-full bg-[var(--accent)]/12 text-[var(--accent)]"
                              title="Already read"
                              aria-label="Read"
                            >
                              <Check size={10} strokeWidth={2.75} />
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] sm:text-xs text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5 truncate font-mono-num">
                          <span>{hasPages ? `${hostedCount} pages` : mangaTitle}</span>
                          {dateLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{dateLabel}</span>
                            </>
                          )}
                          {isRead && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[var(--text-muted)]">Read</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-full text-xs font-semibold transition-colors ${
                        isRead
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-muted)] group-hover:bg-[var(--accent)] group-hover:text-white'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] group-hover:bg-[var(--accent)] group-hover:text-white'
                      }`}
                    >
                      {hasPages ? (
                        <>
                          {isRead ? <Check size={13} /> : <BookOpen size={13} />}
                          {isRead ? 'Read again' : 'Read'}
                        </>
                      ) : safeExternal ? (
                        <>
                          Read
                          <ExternalLink size={12} />
                        </>
                      ) : (
                        <>
                          <ArrowUpRight size={13} />
                        </>
                      )}
                    </span>
                  </>
                );

                const rowClass = `group w-full flex items-center justify-between gap-3 py-3.5 sm:py-4 px-2 sm:px-3 min-h-[60px] border-b last:border-b-0 transition-colors hover:bg-[var(--bg-subtle)] ${
                  isRead ? 'opacity-75 hover:opacity-100' : ''
                }`;

                if (hasPages) {
                  return (
                    <Link
                      key={chapter.id}
                      href={internalHref}
                      className={rowClass}
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {rowInner}
                    </Link>
                  );
                }

                if (safeExternal) {
                  return (
                    <a
                      key={chapter.id}
                      href={safeExternal}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={rowClass}
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      {rowInner}
                    </a>
                  );
                }

                return (
                  <div
                    key={chapter.id}
                    className={rowClass}
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {rowInner}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
