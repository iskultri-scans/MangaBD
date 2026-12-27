'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Star, BookOpen, Play, ExternalLink, ArrowLeft } from 'lucide-react';
import { GenreTags } from './GenreTags';
import { ShareButtons } from './ShareButtons';
import { ChapterList } from './ChapterList';
import { BookmarkButton } from './BookmarkButton';
import { AdultBadge } from './AdultBadge';
import { useBookmarks } from '@/context/BookmarkContext';
import { formatRelativeTime, formatDate } from '@/lib/utils';
import { FALLBACK_COVER_ASSET } from '@/lib/assets';
import {
  READING_HISTORY_EVENT,
  READING_HISTORY_STORAGE_KEY,
  getMangaHistory,
  type ReadingHistoryEntry,
} from '@/lib/reading-history';
import type { Manga, Chapter } from '@/lib/firestore';

interface MangaDetailProps {
  manga: Manga;
}

function getSafeExternalUrl(url?: string): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

export function MangaDetail({ manga }: MangaDetailProps) {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const bookmarked = isBookmarked(manga.id);
  const [mounted, setMounted] = useState(false);
  const [history, setHistory] = useState<ReadingHistoryEntry | null>(null);

  useEffect(() => {
    setMounted(true);
    const sync = () => {
      setHistory(getMangaHistory(manga.slug));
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
  }, [manga.slug]);

  const { firstChapter, latestChapter, resumeChapter } = useMemo<{
    firstChapter: Chapter | null;
    latestChapter: Chapter | null;
    resumeChapter: Chapter | null;
  }>(() => {
    if (!manga.chapters || manga.chapters.length === 0) {
      return { firstChapter: null, latestChapter: null, resumeChapter: null };
    }
    const sorted = [...manga.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
    const matchedResume =
      history !== null
        ? sorted.find((ch) => ch.chapterNumber === history.lastChapterNumber) || null
        : null;
    return {
      firstChapter: sorted[0],
      latestChapter: sorted[sorted.length - 1],
      resumeChapter: matchedResume,
    };
  }, [manga.chapters, history]);

  const isContinuing = Boolean(resumeChapter);
  const primaryChapter = resumeChapter || firstChapter;
  const primaryHasPages = Boolean(primaryChapter && primaryChapter.pages && primaryChapter.pages.length > 0);
  const primaryExternalUrl = getSafeExternalUrl(primaryChapter?.readLink);
  const latestHasPages = Boolean(
    latestChapter &&
      latestChapter.id !== primaryChapter?.id &&
      latestChapter.pages &&
      latestChapter.pages.length > 0
  );

  const backdropSrc = manga.bannerImage?.trim() || manga.coverImage?.trim() || FALLBACK_COVER_ASSET.src;
  const coverSrc = manga.coverImage?.trim() || manga.bannerImage?.trim() || FALLBACK_COVER_ASSET.src;

  return (
    <div className="w-full overflow-x-clip">
      {/* Full-Bleed Blurred Atmospheric Backdrop */}
      <div className="relative w-full h-[240px] sm:h-[300px] lg:h-[350px] overflow-hidden bg-[#060608]">
        <Image
          src={backdropSrc}
          alt={manga.title}
          fill
          className="object-cover object-top scale-110 blur-[2px] opacity-50"
          unoptimized={true}
          priority
          referrerPolicy="no-referrer"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 75% 25%, rgba(225,29,72,0.16) 0%, transparent 52%), linear-gradient(90deg, rgba(6,6,8,0.86) 0%, rgba(6,6,8,0.45) 55%, rgba(6,6,8,0.72) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,6,8,0.55) 0%, rgba(6,6,8,0.15) 45%, var(--bg-primary) 100%)',
          }}
        />

        {/* Back Link */}
        <div className="relative z-10 max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 pt-5 sm:pt-7">
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-white/80 hover:text-white bg-black/35 backdrop-blur-md border border-white/15 transition-colors"
          >
            <ArrowLeft size={13} />
            Back to Catalog
          </Link>
        </div>
      </div>

      {/* Main Spatial Editorial Stage */}
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 -mt-32 sm:-mt-40 lg:-mt-44 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-7 md:gap-10 lg:gap-12 items-start">
          {/* Floating Angled 3D Collector Cover Plate */}
          <div className="md:col-span-4 lg:col-span-4 flex justify-center md:justify-start hero-3d-perspective">
            <div
              className="hero-3d-plate tactile-sheen relative w-[190px] sm:w-[225px] md:w-full max-w-[285px] rounded-xl overflow-hidden bg-[var(--bg-secondary)]"
              style={{ aspectRatio: '2/3' }}
            >
              <Image
                src={coverSrc}
                alt={manga.title}
                fill
                className="object-cover"
                unoptimized={true}
                priority
                referrerPolicy="no-referrer"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -18px 36px rgba(0,0,0,0.24)',
                }}
              />
            </div>
          </div>

          {/* Series Editorial Header & Actions */}
          <div className="md:col-span-8 lg:col-span-8 min-w-0 text-center md:text-left md:pt-12 lg:pt-16">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2.5 gap-y-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-3">
              <span className="text-[var(--accent)] font-semibold">{manga.language.toUpperCase()} Edition</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{manga.status}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono-num text-[var(--text-primary)] font-semibold">
                <Star size={11} className="text-amber-400 fill-amber-400" />
                {manga.rating}
              </span>
              {manga.updatedAt && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline font-mono-num">
                    {mounted ? formatRelativeTime(manga.updatedAt) : formatDate(manga.updatedAt)}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-2">
              <h1 className="font-display ink-display-crimson font-bold text-[1.95rem] sm:text-4xl lg:text-[3.1rem] leading-[1.06] tracking-[-0.03em] text-balance break-words">
                {manga.title}
              </h1>
              {manga.isAdult && <AdultBadge size="md" variant="banner" />}
            </div>

            {manga.titleBn && (
              <p className="text-base sm:text-lg text-[var(--text-secondary)] font-medium mb-6">
                {manga.titleBn}
              </p>
            )}

            {/* Primary High-Contrast Pill Actions */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3 mb-6">
              {primaryChapter && primaryHasPages ? (
                <Link
                  href={`/read/${encodeURIComponent(manga.slug)}/${primaryChapter.chapterNumber}${
                    isContinuing && history?.lastPage && history.lastPage > 1
                      ? `?page=${history.lastPage}`
                      : ''
                  }`}
                  className="btn-accent tactile-sheen inline-flex items-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold"
                >
                  <Play size={14} className="fill-white" />
                  {isContinuing
                    ? `Continue Ch. ${primaryChapter.chapterNumber}`
                    : `Read Now · Ch. ${primaryChapter.chapterNumber}`}
                </Link>
              ) : primaryChapter && primaryExternalUrl ? (
                <a
                  href={primaryExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-accent tactile-sheen inline-flex items-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold"
                >
                  <ExternalLink size={14} />
                  {isContinuing
                    ? `Continue Ch. ${primaryChapter.chapterNumber}`
                    : `Read Ch. ${primaryChapter.chapterNumber}`}
                </a>
              ) : null}

              {latestChapter && latestHasPages && (
                <Link
                  href={`/read/${encodeURIComponent(manga.slug)}/${latestChapter.chapterNumber}`}
                  className="btn-tactile-secondary inline-flex items-center gap-1.5 px-5 py-3 min-h-[46px] text-sm"
                >
                  Latest · Ch. {latestChapter.chapterNumber}
                </Link>
              )}

              <BookmarkButton
                manga={manga}
                isBookmarked={bookmarked}
                onToggle={toggleBookmark}
                variant="button"
                size={17}
                showLabel={true}
              />
            </div>

            {/* Razor-Thin Hairline Metadata Strip */}
            <dl
              className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 py-4 sm:py-5 border-y text-left mb-5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Author
                </dt>
                <dd className="text-sm font-medium text-[var(--text-primary)] truncate mt-1">
                  {manga.author || 'Unknown'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Artist
                </dt>
                <dd className="text-sm font-medium text-[var(--text-primary)] truncate mt-1">
                  {manga.artist || manga.author || 'Unknown'}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Chapters
                </dt>
                <dd className="font-mono-num text-sm font-semibold text-[var(--text-primary)] mt-1">
                  {manga.totalChapters}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Status
                </dt>
                <dd className="text-sm font-medium capitalize text-[var(--text-primary)] mt-1">
                  {manga.status}
                </dd>
              </div>
            </dl>

            <div className="flex justify-center md:justify-start mb-5">
              <GenreTags genres={manga.genres} />
            </div>

            <div className="flex justify-center md:justify-start">
              <ShareButtons
                title={manga.title}
                slug={manga.slug}
                description={manga.description}
                coverImage={manga.coverImage}
              />
            </div>
          </div>
        </div>

        {/* Unboxed Editorial Synopsis */}
        <section
          className="mt-12 sm:mt-14 pt-8 border-t"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Overview
          </p>
          <h2 className="font-display ink-display-crimson text-2xl sm:text-3xl font-bold tracking-[-0.025em] mb-4">
            Synopsis
          </h2>
          <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-[1.8] whitespace-pre-line max-w-4xl">
            {manga.description || 'No synopsis available for this series yet.'}
          </p>
        </section>

        {/* Box-Free Hairline Timeline Chapter List */}
        {manga.chapters && manga.chapters.length > 0 ? (
          <ChapterList
            chapters={manga.chapters}
            mangaTitle={manga.title}
            mangaSlug={manga.slug}
            readChapters={history?.readChapters}
          />
        ) : (
          <section
            className="mt-12 pt-10 pb-6 border-t text-center"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <BookOpen size={28} className="mx-auto mb-3 text-[var(--text-muted)]" />
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              No chapters have been added yet. Check back or subscribe to Telegram alerts for release updates.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
