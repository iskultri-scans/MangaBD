'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Star } from 'lucide-react';
import { TactileCard } from '@/components/ui/TactileCard';
import { BookmarkButton } from './BookmarkButton';
import { useBookmarks } from '@/context/BookmarkContext';
import { FALLBACK_COVER_ASSET } from '@/lib/assets';
import type { Manga } from '@/lib/firestore';

interface MangaCardProps {
  manga: Manga;
  index?: number;
  showRank?: boolean;
  rank?: number;
}

export function MangaCard({ manga, index = 0, showRank = false, rank }: MangaCardProps) {
  const { isBookmarked, toggleBookmark } = useBookmarks();

  return (
    <div className="manga-card group relative h-full" style={{ animationDelay: `${index * 30}ms` }}>
      <TactileCard frameless maxTilt={5} liftPx={4} className="rounded-xl h-full flex flex-col">
        <Link href={`/manga/${manga.slug}`} className="flex-1 flex flex-col">
          <div
            className="tactile-sheen relative overflow-hidden rounded-xl bg-[var(--bg-secondary)]"
            style={{ aspectRatio: '2/3', boxShadow: 'var(--shadow-poster)' }}
          >
            {showRank && rank && (
              <div
                className={`absolute top-2.5 left-2.5 z-10 min-w-[28px] h-7 px-2 flex items-center justify-center rounded-full font-mono-num text-xs font-bold text-white ${
                  rank <= 3 ? 'bg-[var(--accent)]' : 'bg-black/75 backdrop-blur-md border border-white/15'
                }`}
              >
                {String(rank).padStart(2, '0')}
              </div>
            )}

            <Image
              src={manga.coverImage || FALLBACK_COVER_ASSET.src}
              alt={manga.title}
              fill
              className="object-cover group-hover:scale-[1.03] transition-transform duration-400 ease-out"
              unoptimized={true}
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = FALLBACK_COVER_ASSET.src;
              }}
            />
          </div>

          <div className="pt-3 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)] line-clamp-1 leading-snug group-hover:text-[var(--accent)] transition-colors">
                {manga.title}
              </h3>

              {manga.titleBn && (
                <p className="text-xs text-[var(--text-muted)] line-clamp-1 mt-0.5">
                  {manga.titleBn}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] font-mono-num mt-1.5">
              <Star size={10} className="text-amber-400 fill-amber-400 shrink-0" />
              <span className="text-[var(--text-secondary)]">{manga.rating}</span>
              <span aria-hidden="true">·</span>
              <span>Ch. {manga.totalChapters}</span>
              <span aria-hidden="true">·</span>
              <span>{manga.language.toUpperCase()}</span>
              {manga.isAdult && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--accent)] font-semibold">18+</span>
                </>
              )}
            </div>
          </div>
        </Link>

        <BookmarkButton
          manga={manga}
          isBookmarked={isBookmarked(manga.id)}
          onToggle={toggleBookmark}
          variant="overlay"
          size={15}
        />
      </TactileCard>
    </div>
  );
}
