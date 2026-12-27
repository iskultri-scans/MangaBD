'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { HeroBanner } from '@/components/home/HeroBanner';
import { TrendingSection } from '@/components/home/TrendingSection';
import { LatestUpdates } from '@/components/home/LatestUpdates';
import { GenreBar } from '@/components/home/GenreBar';
import { LanguageSection } from '@/components/home/LanguageSection';
import { AnnouncementBar } from '@/components/home/AnnouncementBar';
import { ContinueReadingSection } from '@/components/home/ContinueReadingSection';
import { UpcomingSection } from '@/components/home/UpcomingSection';
import { useContentMode } from '@/context/ContentModeContext';
import { SITE_CONFIG } from '@/lib/config';
import { TELEGRAM_BANNER_ASSET } from '@/lib/assets';
import { Send, Facebook, ArrowUpRight } from 'lucide-react';
import type { Manga, Genre, Announcement, UpcomingRelease } from '@/lib/firestore';

interface HomeContentProps {
  genres: Genre[];
  featured: Manga[];
  trending: Manga[];
  latest: Manga[];
  bnManga: Manga[];
  announcements: Announcement[];
  upcoming: UpcomingRelease[];
  genreSlugs: { name: string; slug: string }[];
}

export function HomeContent({
  featured,
  trending,
  latest,
  bnManga,
  announcements,
  upcoming,
  genreSlugs,
}: HomeContentProps) {
  const { filterByMode } = useContentMode();

  const visibleFeatured = useMemo(() => filterByMode(featured), [filterByMode, featured]);
  const visibleTrending = useMemo(() => filterByMode(trending), [filterByMode, trending]);
  const visibleLatest = useMemo(() => filterByMode(latest), [filterByMode, latest]);
  const visibleBnManga = useMemo(() => filterByMode(bnManga), [filterByMode, bnManga]);

  return (
    <div className="w-full overflow-x-clip">
      {/* Full-Bleed Edge-to-Edge Cinematic 3D Hero Stage */}
      <HeroBanner manga={visibleFeatured} loading={false} />

      {/* Editorial Content Canvas with Generous Negative Space */}
      <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Ultra-Clean One-Line Announcement Ticker Strip */}
        <AnnouncementBar announcements={announcements} loading={false} />

        {/* Local-First Continue Reading Rail (hidden when history is empty) */}
        <ContinueReadingSection />

        {/* 3D Perspective Top-10 Horizontal Poster Deck */}
        <TrendingSection manga={visibleTrending} loading={false} />

        {/* Asymmetric Bento / Editorial Drop Feed */}
        <LatestUpdates manga={visibleLatest} loading={false} />

        {/* Wide Cinema Ticket Countdown Spotlight */}
        <UpcomingSection releases={upcoming} loading={false} />

        {/* Single-Line Horizontal Typographic Genre Strip */}
        <GenreBar genres={genreSlugs} />

        {/* Bengali Editions Horizontal Gallery Rail */}
        <LanguageSection bnManga={visibleBnManga} loading={false} />

        {/* Sleek Minimal Split Telegram Dispatch */}
        <section
          className="py-12 sm:py-16 border-t"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-secondary)]">
            <div className="lg:col-span-7 p-5 sm:p-10 lg:p-14 flex flex-col justify-center min-w-0">
              <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-3">
                Instant Dispatch
              </span>
              <h2 className="font-display ink-display-crimson text-[1.75rem] sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.08] tracking-[-0.03em] mb-4 text-balance">
                Never Miss a Chapter Drop.
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed mb-6 sm:mb-7 max-w-lg">
                Connect with our Telegram channel for direct reading links and chapter alerts the moment new pages go live.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <a
                  href={SITE_CONFIG.social.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-accent inline-flex items-center gap-2 text-sm min-h-[44px]"
                >
                  <Send size={14} />
                  Join Telegram
                </a>
                <a
                  href={SITE_CONFIG.social.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-tactile-secondary inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm"
                >
                  <Facebook size={14} />
                  Facebook
                </a>
                <Link
                  href="/requests"
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Request a Series
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[340px] bg-[#060608]">
              <Image
                src={TELEGRAM_BANNER_ASSET}
                alt="MangaBD manuscript desk"
                fill
                className="object-cover opacity-85"
                referrerPolicy="no-referrer"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[var(--bg-secondary)]/45 via-transparent to-transparent hidden lg:block"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
