'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { formatRelativeTime, formatDate } from '@/lib/utils';
import { FALLBACK_COVER_ASSET } from '@/lib/assets';
import type { Manga } from '@/lib/firestore';

interface LatestUpdatesProps {
  manga: Manga[];
  loading?: boolean;
}

export function LatestUpdates({ manga, loading = false }: LatestUpdatesProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const featuredDrop = manga[0];
  const timelineDrops = manga.slice(1, 7);

  return (
    <section
      className="py-12 sm:py-16 border-t"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex items-end justify-between gap-4 mb-8 sm:mb-10">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Editorial Feed
          </p>
          <h2 className="font-display ink-display-crimson font-bold text-3xl sm:text-4xl tracking-[-0.03em]">
            Latest Drops
          </h2>
        </div>
        <Link
          href="/browse"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
        >
          View All
          <ArrowRight size={14} />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="skeleton lg:col-span-5 h-[420px] rounded-2xl" />
          <div className="lg:col-span-7 space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-20 rounded-xl" />
            ))}
          </div>
        </div>
      ) : !featuredDrop ? (
        <p className="py-12 text-center text-sm text-[var(--text-muted)] border-y border-[var(--border-hairline)]">
          No recent updates.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left: Oversized Featured Latest Drop Card */}
          <Link
            href={`/manga/${featuredDrop.slug}`}
            className="group lg:col-span-5 relative rounded-2xl overflow-hidden min-h-[420px] sm:min-h-[480px] lg:min-h-[540px] flex flex-col justify-end bg-[#0D0D12]"
            style={{ boxShadow: 'var(--shadow-poster)' }}
          >
            <img
              src={featuredDrop.coverImage || FALLBACK_COVER_ASSET.src}
              alt={featuredDrop.title}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = FALLBACK_COVER_ASSET.src;
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#060608] via-[#060608]/50 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl border border-white/[0.10]"
            />

            <div className="relative z-10 p-6 sm:p-8 text-[#F4F4F2]">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] mb-3">
                <span className="px-2.5 py-1 rounded-full bg-[var(--accent)] text-white font-semibold">
                  Latest Drop
                </span>
                <span className="font-mono-num text-white/80">
                  {mounted ? formatRelativeTime(featuredDrop.createdAt) : formatDate(featuredDrop.createdAt)}
                </span>
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-bold leading-[1.08] tracking-[-0.02em] mb-1.5 line-clamp-2">
                {featuredDrop.title}
              </h3>

              {featuredDrop.titleBn && (
                <p className="text-sm text-white/80 font-medium mb-3 line-clamp-1">
                  {featuredDrop.titleBn}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/15">
                <span className="font-mono-num text-[11px] sm:text-xs text-white/80 min-w-0 truncate">
                  Ch. {featuredDrop.totalChapters} · {featuredDrop.language.toUpperCase()} · {featuredDrop.genres[0] || 'Manga'}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-white group-hover:text-[var(--accent)] transition-colors shrink-0">
                  Read
                  <ArrowUpRight size={14} />
                </span>
              </div>
            </div>
          </Link>

          {/* Right: Asymmetric Hairline Timeline Drop Feed with 3D Tilted Thumbnails */}
          <div className="lg:col-span-7 flex flex-col justify-between min-w-0">
            {timelineDrops.map((m, i) => (
              <Link
                key={m.id}
                href={`/manga/${m.slug}`}
                className="group py-3.5 sm:py-5 first:pt-0 last:pb-0 flex items-center gap-3 sm:gap-5 border-b last:border-b-0 transition-colors min-w-0"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <span className="hidden sm:block font-mono-num text-xs text-[var(--text-muted)] w-6 shrink-0">
                  {String(i + 2).padStart(2, '0')}
                </span>

                {/* Small 3D Tilted Thumbnail */}
                <div className="thumb-3d-wrap shrink-0">
                  <div
                    className="thumb-3d relative w-[46px] sm:w-[60px] rounded-md overflow-hidden bg-[var(--bg-secondary)] border border-[var(--border-hairline)]"
                    style={{ aspectRatio: '2/3' }}
                  >
                    <img
                      src={m.coverImage || FALLBACK_COVER_ASSET.src}
                      alt={m.title}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = FALLBACK_COVER_ASSET.src;
                      }}
                    />
                  </div>
                </div>

                {/* Title & Bilingual Metadata */}
                <div className="flex-1 min-w-0">
                  <h3 className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                    {m.title}
                  </h3>
                  {m.titleBn && (
                    <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                      {m.titleBn}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--text-muted)] mt-1 flex items-center gap-1.5 truncate">
                    <span className="truncate">{m.genres[0] || 'Manga'}</span>
                    <span aria-hidden="true" className="shrink-0">·</span>
                    <span className="shrink-0">{m.language.toUpperCase()}</span>
                    {m.isAdult && (
                      <>
                        <span aria-hidden="true" className="shrink-0">·</span>
                        <span className="text-[var(--accent)] font-semibold shrink-0">18+</span>
                      </>
                    )}
                  </p>
                </div>

                {/* Chapter Pill & Timestamp */}
                <div className="flex flex-col items-end gap-1 sm:gap-1.5 shrink-0">
                  <span
                    className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full font-mono-num text-[10px] sm:text-[11px] font-semibold text-[var(--text-primary)] border group-hover:border-[var(--accent)] group-hover:text-[var(--accent)] transition-colors whitespace-nowrap"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    Ch. {m.totalChapters}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-mono-num text-[var(--text-muted)] whitespace-nowrap">
                    {mounted ? formatRelativeTime(m.createdAt) : formatDate(m.createdAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
