'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

interface GenreBarProps {
  genres: { name: string; slug: string }[];
}

export function GenreBar({ genres }: GenreBarProps) {
  if (genres.length === 0) return null;

  return (
    <section
      className="py-10 sm:py-12 border-t"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex items-center justify-between gap-4 mb-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--text-muted)]">
          Browse by Genre
        </p>
        <Link
          href="/browse"
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0"
        >
          Full Index
          <ArrowRight size={13} />
        </Link>
      </div>

      {/* Ultra-Clean Single-Line Horizontal Typographic Pill Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-5 px-5 scroll-px-5 sm:mx-0 sm:px-0 sm:scroll-px-0">
        {genres.map((genre) => (
          <Link
            key={genre.slug}
            href={`/genre/${genre.slug}`}
            className="genre-chip shrink-0"
          >
            {genre.name}
          </Link>
        ))}
      </div>
    </section>
  );
}
