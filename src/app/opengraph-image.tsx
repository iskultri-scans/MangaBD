import { ImageResponse } from 'next/og';
import { getSiteHostname, renderCinematicOgCard } from '@/lib/og';

export const runtime = 'nodejs';
export const alt = 'MangaBD — Discover, Track & Read Manga Free';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    renderCinematicOgCard({
      badge: 'OFFICIAL HUB',
      title: 'Discover, Track & Read Manga Free',
      subtitle: 'Bengali & English Reader Hub',
      meta: 'TRENDING  ·  ACTION  ·  FANTASY',
      coverDataUrl: null,
      host: getSiteHostname(),
    }),
    { ...size }
  );
}
