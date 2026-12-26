'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Star,
  Bookmark,
  Search,
  Play,
} from 'lucide-react';
import { HeroSkeleton } from '@/components/ui/Skeleton';
import { useBookmarks } from '@/context/BookmarkContext';
import { HERO_EDITORIAL_ASSET, FALLBACK_COVER_ASSET } from '@/lib/assets';
import type { Manga } from '@/lib/firestore';

interface HeroBannerProps {
  manga: Manga[];
  loading?: boolean;
}

export function HeroBanner({ manga, loading = false }: HeroBannerProps) {
  const router = useRouter();
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const plateRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);

  const safeCurrent = manga.length > 0 ? current % manga.length : 0;

  const next = useCallback(() => {
    if (manga.length === 0) return;
    setCurrent((prev) => (prev + 1) % manga.length);
  }, [manga.length]);

  const prev = useCallback(() => {
    if (manga.length === 0) return;
    setCurrent((prev) => (prev - 1 + manga.length) % manga.length);
  }, [manga.length]);

  useEffect(() => {
    if (paused || manga.length <= 1) return;
    const timer = setInterval(next, 6000);
    return () => clearInterval(timer);
  }, [paused, next, manga.length]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  // Subtle GPU-accelerated 3D parallax on desktop fine pointers only (zero re-renders)
  const handleStagePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const el = plateRef.current;
    if (!el) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;

    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      const ry = -14 + px * 16;
      const rx = 4 - py * 10;
      el.style.transform = `rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) translateZ(24px)`;
      frameRef.current = null;
    });
  };

  const handleStagePointerLeave = () => {
    setPaused(false);
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    if (plateRef.current) {
      plateRef.current.style.transform = '';
    }
  };

  if (loading) {
    return (
      <div className="w-full min-h-[65vh] px-5 sm:px-8 lg:px-12 pt-24 pb-12 max-w-[1400px] mx-auto">
        <HeroSkeleton />
      </div>
    );
  }

  // Fallback cinematic hero when no featured manga exist
  if (manga.length === 0) {
    return (
      <section className="relative w-full min-h-[64vh] sm:min-h-[70vh] flex items-end overflow-hidden bg-[#060608]">
        <Image
          src={HERO_EDITORIAL_ASSET}
          alt="MangaBD Editorial Archive"
          fill
          className="object-cover opacity-55"
          priority
          referrerPolicy="no-referrer"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[var(--bg-primary)] via-[#060608]/65 to-[#060608]/55"
        />
        <div className="relative z-10 max-w-[1400px] w-full mx-auto px-5 sm:px-8 lg:px-12 pt-28 sm:pt-32 pb-14">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent)] mb-3">
            Editorial Archive
          </p>
          <h1 className="font-display hero-display-crimson font-bold text-3xl sm:text-6xl lg:text-7xl tracking-tight max-w-2xl leading-[1.04] sm:leading-[0.98] mb-5 text-balance break-words">
            Discover, Track &amp; Read Manga.
          </h1>
          <form onSubmit={handleSearch} className="max-w-md mb-6">
            <div className="flex items-center rounded-full bg-white/[0.08] backdrop-blur-md border border-white/[0.12] px-4 h-12 focus-within:border-white/35 transition-colors">
              <Search size={16} className="text-white/60 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, author, or genre..."
                className="flex-1 bg-transparent px-3 text-sm text-white placeholder:text-white/50 outline-none"
              />
              <button
                type="submit"
                className="text-xs font-semibold text-white/90 hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                Go
              </button>
            </div>
          </form>
          <Link href="/browse" className="cta-pill-bone inline-flex items-center gap-2 text-sm">
            Explore Catalog
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    );
  }

  const activeManga = manga[safeCurrent];
  const activeBookmarked = isBookmarked(activeManga.id);
  const coverSrc =
    activeManga.coverImage?.trim() || activeManga.bannerImage?.trim() || FALLBACK_COVER_ASSET.src;
  const slideIndexLabel = String(safeCurrent + 1).padStart(2, '0');

  return (
    <section
      className="relative w-full mb-12 sm:mb-16 lg:mb-20"
      onMouseEnter={() => setPaused(true)}
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
    >
      {/* Full-Bleed Edge-to-Edge Cinematic Backdrop */}
      <div className="relative w-full min-h-[62vh] sm:min-h-[68vh] lg:min-h-[74vh] lg:max-h-[820px] flex flex-col justify-end bg-[#060608]">
        {/* Clipped Backdrop & Watermark Layer (keeps desktop 3D cover plate free to break the bottom seam) */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {manga.map((m, i) => {
            const isActive = i === safeCurrent;
            const bg = m.bannerImage?.trim() || m.coverImage?.trim() || FALLBACK_COVER_ASSET.src;
            return (
              <div
                key={m.id}
                className={`hero-slide ${isActive ? 'active' : ''}`}
                aria-hidden={!isActive}
              >
                <Image
                  src={bg}
                  alt=""
                  fill
                  className="object-cover object-top scale-105 opacity-60 sm:opacity-55"
                  unoptimized={true}
                  priority={i === 0}
                  referrerPolicy="no-referrer"
                />
              </div>
            );
          })}

          {/* Atmospheric Scrims fading seamlessly into deep ink / page canvas */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(6,6,8,0.92) 0%, rgba(6,6,8,0.68) 46%, rgba(6,6,8,0.38) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(6,6,8,0.62) 0%, rgba(6,6,8,0.18) 38%, rgba(6,6,8,0.78) 82%, var(--bg-primary) 100%)',
            }}
          />

          {/* Subtle Oversized Outlined Editorial Index Watermark */}
          <div
            aria-hidden="true"
            className="hero-watermark-text font-display font-extrabold absolute right-3 sm:right-[4%] lg:right-[6%] top-[4.25rem] sm:top-[10%] text-[clamp(4rem,18vw,19rem)] leading-none opacity-60 sm:opacity-100 pointer-events-none z-[1]"
          >
            {slideIndexLabel}
          </div>
        </div>

        {/* Content Stage */}
        <div className="relative z-10 max-w-[1400px] w-full mx-auto px-5 sm:px-8 lg:px-12 pt-24 sm:pt-28 lg:pt-32 pb-9 sm:pb-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
            {/* Left Editorial Info & Actions */}
            <div className="lg:col-span-7 min-w-0 sm:pb-12 lg:pb-14">
              {/* Minimal Inline Search Trigger integrated cleanly into Hero */}
              <form onSubmit={handleSearch} className="w-full max-w-[260px] sm:max-w-sm mb-5 sm:mb-7">
                <div className="flex items-center rounded-full bg-white/[0.07] backdrop-blur-md border border-white/[0.12] px-3.5 h-10 focus-within:bg-white/[0.11] focus-within:border-white/30 transition-all">
                  <Search size={14} className="text-white/55 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Find a series, author, or genre..."
                    className="flex-1 min-w-0 bg-transparent px-2.5 text-xs sm:text-[13px] text-white placeholder:text-white/45 outline-none"
                  />
                  {searchQuery.trim() && (
                    <button
                      type="submit"
                      className="text-[11px] font-semibold text-white hover:text-[var(--accent)] px-1.5 cursor-pointer"
                    >
                      Search
                    </button>
                  )}
                </div>
              </form>

              {/* Mobile / Tablet Compact 3D Collector Cover Plate + Metadata (non-overlapping) */}
              <div className="flex lg:hidden items-end gap-4 sm:gap-6 mb-4 sm:mb-5">
                <Link
                  href={`/manga/${activeManga.slug}`}
                  className="shrink-0 hero-3d-perspective rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                  aria-label={`Open ${activeManga.title}`}
                >
                  <div
                    className="hero-3d-plate tactile-sheen relative w-[116px] min-[420px]:w-[130px] sm:w-[152px] rounded-xl overflow-hidden bg-[#121218]"
                    style={{ aspectRatio: '2/3' }}
                  >
                    <Image
                      key={`mobile-${activeManga.id}`}
                      src={coverSrc}
                      alt={activeManga.title}
                      fill
                      className="object-cover"
                      unoptimized={true}
                      priority={true}
                      referrerPolicy="no-referrer"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        boxShadow:
                          'inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -16px 32px rgba(0,0,0,0.26)',
                      }}
                    />
                  </div>
                </Link>

                <div className="flex-1 min-w-0 pb-1 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
                    Featured
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-white/85">
                    <span className="inline-flex items-center gap-1 font-mono-num text-white/95">
                      <Star size={11} className="text-amber-400 fill-amber-400" />
                      {activeManga.rating}
                    </span>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span className="font-mono-num">{activeManga.totalChapters} Ch.</span>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span>{activeManga.language.toUpperCase()}</span>
                  </div>
                  {activeManga.genres.length > 0 && (
                    <p className="text-xs text-white/65 line-clamp-2">
                      {activeManga.genres.slice(0, 3).join(' / ')}
                    </p>
                  )}
                </div>
              </div>

              {/* Desktop Unboxed Editorial Kicker & Metadata */}
              <div className="hidden lg:flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium tracking-[0.12em] uppercase text-white/75 mb-3">
                <span className="text-[var(--accent)] font-semibold">Featured</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num text-white/90">
                  <Star size={11} className="text-amber-400 fill-amber-400" />
                  {activeManga.rating}
                </span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="font-mono-num">{activeManga.totalChapters} Ch.</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>{activeManga.language.toUpperCase()}</span>
                {activeManga.genres.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span className="text-white/65 normal-case tracking-normal">
                      {activeManga.genres.slice(0, 2).join(' / ')}
                    </span>
                  </>
                )}
              </div>

              {/* Bold Bone-White Headline with Subtle Crimson Finish */}
              <h1 className="font-display hero-display-crimson font-bold text-[1.85rem] sm:text-5xl lg:text-[3.75rem] leading-[1.06] sm:leading-[1.02] tracking-[-0.03em] mb-2 max-w-2xl text-balance break-words line-clamp-2">
                {activeManga.title}
              </h1>

              {activeManga.titleBn && (
                <p className="text-sm sm:text-lg text-white/80 font-medium mb-2.5 sm:mb-3 line-clamp-1">
                  {activeManga.titleBn}
                </p>
              )}

              <p className="text-[13px] sm:text-[15px] text-white/65 leading-relaxed max-w-xl line-clamp-2 mb-5 sm:mb-7">
                {activeManga.description}
              </p>

              {/* High-Contrast Sharp Pill Actions */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <Link
                  href={`/manga/${activeManga.slug}`}
                  className="btn-accent tactile-sheen inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[46px] text-sm font-semibold"
                >
                  <Play size={14} className="fill-white" />
                  Read Now
                </Link>

                <button
                  type="button"
                  onClick={() => toggleBookmark(activeManga)}
                  className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[46px] rounded-full text-sm font-medium border transition-colors tactile-press cursor-pointer ${
                    activeBookmarked
                      ? 'bg-white text-[#060608] border-white'
                      : 'bg-white/[0.06] text-white border-white/20 hover:bg-white/[0.14]'
                  }`}
                >
                  <Bookmark size={14} className={activeBookmarked ? 'fill-[#060608]' : ''} />
                  <span>{activeBookmarked ? 'Saved' : 'Save'}</span>
                </button>

                <Link
                  href="/browse"
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-sm font-medium text-white/70 hover:text-white transition-colors"
                >
                  Catalog
                  <ArrowRight size={14} />
                </Link>
              </div>

              {/* Minimal Slide Progress Controls */}
              {manga.length > 1 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-6 sm:mt-9">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {manga.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCurrent(idx)}
                        aria-label={`Slide ${idx + 1}: ${item.title}`}
                        className={`h-[3px] rounded-full transition-all duration-300 cursor-pointer ${
                          idx === safeCurrent
                            ? 'w-8 bg-[var(--accent)]'
                            : 'w-2 bg-white/25 hover:bg-white/50'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-mono-num text-[11px] text-white/60 ml-1">
                    {slideIndexLabel} / {String(manga.length).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      type="button"
                      onClick={prev}
                      aria-label="Previous featured series"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={next}
                      aria-label="Next featured series"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Breaking-Edge Angled 3D Collector Cover Plate */}
            <div className="hidden lg:flex lg:col-span-5 justify-end items-end hero-3d-perspective pr-4 xl:pr-8">
              <Link
                href={`/manga/${activeManga.slug}`}
                className="block translate-y-16 xl:translate-y-20 focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-xl"
                aria-label={`Open ${activeManga.title}`}
              >
                <div
                  ref={plateRef}
                  className="hero-3d-plate tactile-sheen relative w-[250px] xl:w-[290px] rounded-xl overflow-hidden bg-[#121218]"
                  style={{ aspectRatio: '2/3' }}
                >
                  <Image
                    key={activeManga.id}
                    src={coverSrc}
                    alt={activeManga.title}
                    fill
                    className="object-cover"
                    unoptimized={true}
                    priority={true}
                    referrerPolicy="no-referrer"
                  />
                  {/* Subtle collector edge sheen */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      boxShadow:
                        'inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -20px 40px rgba(0,0,0,0.28)',
                    }}
                  />
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Seam Details Link */}
      <div className="sm:hidden relative z-10 max-w-[1400px] mx-auto px-5 -mt-3 flex items-center justify-between gap-4">
        <div className="h-px flex-1 bg-[var(--border-hairline)]" />
        <Link
          href={`/manga/${activeManga.slug}`}
          className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
        >
          View Details →
        </Link>
      </div>
    </section>
  );
}
