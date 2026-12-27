import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showMark?: boolean;
  suffix?: string;
  className?: string;
}

/**
 * Central MangaBD brand mark + wordmark.
 * To swap the logo later, replace `/public/brand/mangabd-mark.png`
 * or set `NEXT_PUBLIC_BRAND_LOGO_URL`.
 */
export const BRAND_ASSET_PATHS = {
  mark: process.env.NEXT_PUBLIC_BRAND_LOGO_URL || '/brand/mangabd-mark.png',
  wordmark: '/brand/mangabd-wordmark.svg',
  favicon: '/icons/favicon-32x32.png',
  ogImage: '/og-default.png',
} as const;

export function BrandMark({
  size = 28,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={BRAND_ASSET_PATHS.mark}
      alt="MangaBD"
      width={size}
      height={size}
      decoding="async"
      className={`shrink-0 rounded-[22%] object-cover ring-1 ring-black/10 dark:ring-white/15 shadow-sm select-none ${className}`}
    />
  );
}

export function BrandLogo({
  size = 'md',
  showMark = true,
  suffix,
  className = '',
}: BrandLogoProps) {
  const markSize = size === 'sm' ? 24 : size === 'lg' ? 34 : 28;
  const textClass =
    size === 'sm'
      ? 'text-lg sm:text-xl'
      : size === 'lg'
        ? 'text-2xl sm:text-3xl'
        : 'text-xl sm:text-2xl';

  return (
    <span
      className={`font-display font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap inline-flex items-center gap-2 ${textClass} ${className}`}
    >
      {showMark && <BrandMark size={markSize} />}
      <span>
        Manga<span className="text-[var(--accent)]">BD</span>
        {suffix ? <span className="ml-1.5 font-semibold">{suffix}</span> : null}
      </span>
    </span>
  );
}
