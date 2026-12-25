'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { MangaDetail } from '@/components/manga/MangaDetail';
import type { Manga } from '@/lib/firestore';

interface MangaDetailClientProps {
  /** Server-fetched manga data — no duplicate fetch on client */
  manga: Manga;
  genreSlugs: { name: string; slug: string }[];
}

export function MangaDetailClient({ manga, genreSlugs }: MangaDetailClientProps) {
  if (manga.isAdult) {
    return (
      <PublicLayout genres={genreSlugs}>
        <AdultContentGate mangaTitle={manga.title} mangaTitleBn={manga.titleBn} />
      </PublicLayout>
    );
  }

  return (
    <PublicLayout genres={genreSlugs}>
      <div className="pb-16">
        <MangaDetail manga={manga} />
      </div>
    </PublicLayout>
  );
}

function AdultContentGate({
  mangaTitle,
  mangaTitleBn,
}: {
  mangaTitle: string;
  mangaTitleBn?: string;
}) {
  return (
    <div className="max-w-md mx-auto px-5 py-24 text-center">
      <div className="w-16 h-16 mx-auto mb-6 rounded-full border border-[#E11D48]/30 bg-[#E11D48]/[0.09] flex items-center justify-center">
        <ShieldAlert size={28} className="text-[var(--accent)]" />
      </div>

      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
        Age Restriction
      </p>
      <h1 className="font-display ink-display-crimson text-3xl sm:text-4xl font-bold tracking-[-0.03em] mb-3">
        18+ Restricted Content
      </h1>
      <p className="text-sm text-[var(--text-secondary)] mb-1">
        <strong className="text-[var(--text-primary)]">{mangaTitle}</strong>
        {mangaTitleBn && <> ({mangaTitleBn})</>}
      </p>
      <p className="text-sm text-[var(--text-muted)] mb-8 leading-relaxed">
        This series is marked as mature (18+). Switch to 18+ Mode using the content toggle in the top navigation bar to view it.
      </p>

      <Link
        href="/"
        className="btn-accent inline-flex items-center gap-2 text-sm min-h-[44px]"
      >
        <ArrowLeft size={15} /> Back to Home
      </Link>
    </div>
  );
}
