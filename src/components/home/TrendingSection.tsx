'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { FALLBACK_COVER_ASSET } from '@/lib/assets';
import type { Manga } from '@/lib/firestore';

interface TrendingSectionProps {
  manga: Manga[];
  loading?: boolean;
}

export function TrendingSection({ manga, loading = false }: TrendingSectionProps) {
  const railRef = useRef<HTMLDivElement>(null);

  const scrollRail = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.72), behavior: 'smooth' });
  };

  return (
    <section className="py-12 sm:py-16">
      <div className="flex items-end justify-between gap-4 mb-8 sm:mb-10">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Top Picks
          </p>
          <h2 className="font-display ink-display-crimson font-bold text-3xl sm:text-4xl tracking-[-0.03em]">
            Trending Deck
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollRail(-1)}
            aria-label="Scroll trending deck left"
            className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => scrollRail(1)}
            aria-label="Scroll trending deck right"
            className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 ml-1 text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            All
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex gap-5 sm:gap-8 overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton shrink-0 w-[150px] sm:w-[180px] lg:w-[210px] aspect-[2/3] rounded-xl" />
          ))}
        </div>
      ) : manga.length === 0 ? (
        <p className="py-12 text-center text-sm text-[var(--text-muted)] border-y border-[var(--border-hairline)]">
          No trending manga yet.
        </p>
      ) : (
        <div
          ref={railRef}
          className="deck-perspective flex items-stretch gap-5 sm:gap-7 lg:gap-8 overflow-x-auto snap-x snap-mandatory no-scrollbar pt-4 pb-8 -mx-5 px-5 scroll-px-5 sm:mx-0 sm:px-0 sm:scroll-px-0"
        >
          {manga.map((m, idx) => {
            const rank = idx + 1;
            const isDoubleDigit = rank >= 10;

            return (
              <Link
                key={m.id}
                href={`/manga/${m.slug}`}
                className="deck-item group snap-start shrink-0 relative flex flex-col focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-xl"
              >
                {/* 3D Poster Row with Fluid Outlined Numeral Peeking From Behind */}
                <div
                  className={`relative flex items-end ${
                    isDoubleDigit
                      ? 'pl-[48px] sm:pl-[60px] lg:pl-[70px]'
                      : 'pl-[42px] sm:pl-[52px] lg:pl-[60px]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`outlined-rank-num absolute left-0 bottom-[2px] z-0 pointer-events-none ${
                      isDoubleDigit ? 'outlined-rank-num-double' : ''
                    }`}
                  >
                    {rank}
                  </span>

                  <div
                    className="deck-poster tactile-sheen relative z-10 shrink-0 w-[150px] sm:w-[180px] lg:w-[210px] rounded-xl overflow-hidden bg-[var(--bg-secondary)]"
                    style={{ aspectRatio: '2/3' }}
                  >
                    <Image
                      src={m.coverImage?.trim() || m.bannerImage?.trim() || FALLBACK_COVER_ASSET.src}
                      alt={m.title}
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
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)',
                      }}
                    />
                  </div>
                </div>

                {/* Unboxed Minimal Editorial Caption aligned to Poster */}
                <div
                  className={`pt-3.5 ${
                    isDoubleDigit
                      ? 'pl-[48px] sm:pl-[60px] lg:pl-[70px]'
                      : 'pl-[42px] sm:pl-[52px] lg:pl-[60px]'
                  }`}
                >
                  <div className="w-[150px] sm:w-[180px] lg:w-[210px]">
                    <h3 className="font-display text-sm sm:text-[15px] font-semibold text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--accent)] transition-colors">
                      {m.title}
                    </h3>
                    {m.titleBn && (
                      <p className="text-xs text-[var(--text-muted)] line-clamp-1 mt-0.5">
                        {m.titleBn}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-[var(--text-muted)] mt-1.5 truncate">
                      <Star size={10} className="text-amber-400 fill-amber-400 shrink-0" />
                      <span className="text-[var(--text-secondary)]">{m.rating}</span>
                      <span aria-hidden="true">·</span>
                      <span>Ch. {m.totalChapters}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.language.toUpperCase()}</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
