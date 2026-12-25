'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { FALLBACK_COVER_ASSET } from '@/lib/assets';
import type { Manga } from '@/lib/firestore';

interface LanguageSectionProps {
  bnManga: Manga[];
  loading?: boolean;
}

export function LanguageSection({ bnManga, loading = false }: LanguageSectionProps) {
  const railRef = useRef<HTMLDivElement>(null);

  const scrollRail = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.72), behavior: 'smooth' });
  };

  return (
    <section
      className="py-12 sm:py-16 border-t"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Regional Archive
          </p>
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="font-display ink-display-crimson font-bold text-3xl sm:text-4xl tracking-[-0.03em]">
              Bengali Editions
            </h2>
            <span className="text-xs sm:text-sm text-[var(--text-muted)]">
              বাংলা অনুবাদ ও সংস্করণ
            </span>
          </div>
        </div>

        {bnManga.length > 3 && (
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollRail(-1)}
              aria-label="Scroll Bengali editions left"
              className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => scrollRail(1)}
              aria-label="Scroll Bengali editions right"
              className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex gap-5 overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton shrink-0 w-[180px] sm:w-[210px] aspect-[2/3] rounded-xl" />
          ))}
        </div>
      ) : bnManga.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--text-muted)] border-y border-[var(--border-hairline)]">
          No Bengali-edition manga yet.
        </p>
      ) : (
        <div
          ref={railRef}
          className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-4 -mx-5 px-5 scroll-px-5 sm:mx-0 sm:px-0 sm:scroll-px-0"
        >
          {bnManga.map((m) => (
            <Link
              key={m.id}
              href={`/manga/${m.slug}`}
              className="group snap-start shrink-0 w-[152px] sm:w-[195px] lg:w-[210px] flex flex-col"
            >
              <div
                className="tactile-sheen relative w-full rounded-xl overflow-hidden bg-[var(--bg-secondary)] transition-transform duration-300 ease-out group-hover:-translate-y-1.5"
                style={{ aspectRatio: '2/3', boxShadow: 'var(--shadow-poster)' }}
              >
                <Image
                  src={m.coverImage || FALLBACK_COVER_ASSET.src}
                  alt={m.titleBn || m.title}
                  fill
                  className="object-cover"
                  unoptimized={true}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = FALLBACK_COVER_ASSET.src;
                  }}
                />
              </div>

              <div className="pt-3">
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--accent)] transition-colors">
                  {m.titleBn || m.title}
                </h3>
                <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-[var(--text-muted)] mt-1">
                  <Star size={10} className="text-amber-400 fill-amber-400 shrink-0" />
                  <span className="text-[var(--text-secondary)]">{m.rating}</span>
                  <span aria-hidden="true">·</span>
                  <span>Ch. {m.totalChapters}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
