import React from 'react';
import { BrandMark } from '@/components/layout/BrandLogo';

const LETTERS: { char: string; accent: boolean; delay: string }[] = [
  { char: 'M', accent: false, delay: '0ms' },
  { char: 'a', accent: false, delay: '80ms' },
  { char: 'n', accent: false, delay: '160ms' },
  { char: 'g', accent: false, delay: '240ms' },
  { char: 'a', accent: false, delay: '320ms' },
  { char: 'B', accent: true, delay: '400ms' },
  { char: 'D', accent: true, delay: '480ms' },
];

export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading MangaBD"
      aria-live="polite"
      className="min-h-[72vh] w-full flex flex-col items-center justify-center px-6 py-24 select-none"
      style={{ background: 'var(--bg-primary)' }}
    >
      <div className="flex flex-col items-center gap-6">
        {/* Minimal Brand Mark with subtle crimson diamond halo */}
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="mangabd-loader-mark-ring absolute w-14 h-14 rotate-45 rounded-xl border border-[#E11D48]/35 pointer-events-none"
          />
          <div className="relative z-10">
            <BrandMark size={38} />
          </div>
        </div>

        {/* Letter-by-letter kinetic "MangaBD" wordmark */}
        <div
          className="mangabd-loader-wordmark inline-flex items-baseline font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-none"
          aria-hidden="true"
        >
          {LETTERS.map((item, idx) => (
            <span
              key={`${item.char}-${idx}`}
              className={`mangabd-loader-letter ${
                item.accent ? 'text-[#E11D48]' : 'text-[var(--text-primary)]'
              }`}
              style={{ animationDelay: item.delay }}
            >
              {item.char}
            </span>
          ))}
        </div>

        {/* Razor hairline track with crimson sweeping progress beam */}
        <div
          aria-hidden="true"
          className="relative w-44 sm:w-52 h-[2px] overflow-hidden rounded-full"
          style={{ background: 'var(--border-hairline)' }}
        >
          <span className="mangabd-loader-progress-beam block h-full rounded-full bg-[#E11D48]" />
        </div>

        {/* Subtle uppercase caption */}
        <span className="text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.34em] text-[var(--text-muted)]">
          Loading
        </span>
      </div>
    </div>
  );
}
