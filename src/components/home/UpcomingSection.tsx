'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Calendar } from 'lucide-react';
import { CountdownTimer } from '@/components/ui/CountdownTimer';
import type { UpcomingRelease } from '@/lib/firestore';

interface UpcomingSectionProps {
  releases: UpcomingRelease[];
  loading?: boolean;
}

function resolveReleaseDate(value: UpcomingRelease['releaseDate']): Date {
  if (typeof (value as unknown as { toDate?: () => Date })?.toDate === 'function') {
    return value.toDate();
  }
  return new Date((value?.seconds || 0) * 1000);
}

function formatShortDate(date: Date): string {
  if (Number.isNaN(date.getTime())) return 'TBA';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function UpcomingSection({ releases, loading = false }: UpcomingSectionProps) {
  if (loading) {
    return (
      <section className="py-12 sm:py-16 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="mb-8">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Premiere Schedule
          </p>
          <h2 className="font-display ink-display-crimson font-bold text-3xl sm:text-4xl tracking-[-0.03em]">
            Upcoming Releases
          </h2>
        </div>
        <div className="skeleton h-56 rounded-2xl w-full" />
      </section>
    );
  }

  if (releases.length === 0) return null;

  const [spotlight, ...rest] = releases;
  const spotlightDate = resolveReleaseDate(spotlight.releaseDate);

  return (
    <section
      className="py-12 sm:py-16 border-t"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex items-end justify-between gap-4 mb-8 sm:mb-10">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Premiere Schedule
          </p>
          <h2 className="font-display ink-display-crimson font-bold text-3xl sm:text-4xl tracking-[-0.03em]">
            Coming Soon
          </h2>
        </div>
      </div>

      {/* Primary Wide Horizontal Cinema Ticket Slab */}
      <div className="cinema-ticket rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 mb-5">
        {/* Left Artwork + Title Panel */}
        <div className="md:col-span-7 min-w-0 relative min-h-[200px] sm:min-h-[240px] flex flex-col justify-end p-5 sm:p-8 lg:p-10 bg-[#0D0D11]">
          {spotlight.coverImage && (
            <img
              src={spotlight.coverImage}
              alt={spotlight.title}
              className="absolute inset-0 w-full h-full object-cover opacity-55"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#060608]/95 via-[#060608]/72 to-[#060608]/45"
          />

          <div className="relative z-10 text-[#F4F4F2]">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono-num uppercase tracking-[0.14em] text-white/75 mb-2.5">
              <span className="text-[var(--accent)] font-semibold">Next Drop</span>
              <span aria-hidden="true">·</span>
              <Calendar size={12} />
              <span>{formatShortDate(spotlightDate)}</span>
            </div>

            <h3 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-[-0.025em] leading-[1.05] mb-1.5 text-balance">
              {spotlight.title}
            </h3>

            {spotlight.titleBn && (
              <p className="text-sm sm:text-base text-white/80 font-medium mb-2">
                {spotlight.titleBn}
              </p>
            )}

            {spotlight.description && (
              <p className="text-xs sm:text-sm text-white/65 max-w-md line-clamp-2">
                {spotlight.description}
              </p>
            )}
          </div>
        </div>

        {/* Right Perforated Ticket Stub with Oversized Countdown */}
        <div
          className="md:col-span-5 min-w-0 relative flex flex-col justify-between p-5 sm:p-8 border-t md:border-t-0 md:border-l border-dashed"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <span aria-hidden="true" className="hidden md:block cinema-notch-top" />
          <span aria-hidden="true" className="hidden md:block cinema-notch-bottom" />

          <div className="min-w-0">
            <p className="text-[11px] font-mono-num uppercase tracking-[0.16em] text-[var(--text-muted)] mb-3.5 sm:mb-4">
              Countdown to release
            </p>
            <CountdownTimer targetDate={spotlightDate} variant="hero" />
          </div>

          <div className="mt-5 sm:mt-6 pt-4 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[10px] sm:text-[11px] font-mono-num uppercase tracking-[0.12em] text-[var(--text-muted)]">
              Admit One · MangaBD
            </span>
            {spotlight.mangaSlug && (
              <Link
                href={`/manga/${spotlight.mangaSlug}`}
                className="btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                Details
                <ArrowUpRight size={13} />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Secondary Compact Horizontal Ticket Stubs */}
      {rest.length > 0 && (
        <div
          className="border-t"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {rest.map((release) => {
            const releaseDate = resolveReleaseDate(release.releaseDate);
            return (
              <div
                key={release.id}
                className="group py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b last:border-b-0 min-w-0"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  {release.coverImage && (
                    <div
                      className="relative w-11 h-[60px] sm:w-12 sm:h-16 rounded-md overflow-hidden shrink-0 bg-[var(--bg-secondary)] border border-[var(--border-hairline)]"
                    >
                      <img
                        src={release.coverImage}
                        alt={release.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-mono-num uppercase tracking-[0.12em] text-[var(--text-muted)] mb-0.5">
                      {formatShortDate(releaseDate)}
                    </p>
                    <h3 className="font-display text-sm sm:text-lg font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                      {release.title}
                    </h3>
                    {release.titleBn && (
                      <p className="text-xs text-[var(--text-muted)] truncate">{release.titleBn}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 sm:gap-5 shrink-0">
                  <CountdownTimer targetDate={releaseDate} variant="compact" />
                  {release.mangaSlug && (
                    <Link
                      href={`/manga/${release.mangaSlug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
                    >
                      Details
                      <ArrowUpRight size={13} />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
