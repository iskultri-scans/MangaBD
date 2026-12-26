import { ImageResponse } from 'next/og';
import {
  buildOgMetaLine,
  fetchOgMangaSummary,
  formatSlugTitle,
  getSiteHostname,
  renderCinematicOgCard,
  safeFetchCoverDataUrl,
} from '@/lib/og';

export const runtime = 'nodejs';
export const alt = 'MangaBD Chapter Share Card';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 3600;

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string; chapter: string }>;
}) {
  const { slug, chapter } = await params;
  const chapterLabel = String(decodeURIComponent(chapter || '1')).trim().slice(0, 16);

  try {
    const manga = await fetchOgMangaSummary(slug);
    const title = manga?.title || formatSlugTitle(slug);
    const meta = buildOgMetaLine(manga?.status, manga?.genres);
    const coverDataUrl = await safeFetchCoverDataUrl(manga?.coverImage);

    return new ImageResponse(
      renderCinematicOgCard({
        badge: `CHAPTER ${chapterLabel}`,
        title,
        subtitle: `Chapter ${chapterLabel} Now Available`,
        meta,
        coverDataUrl,
        host: getSiteHostname(),
      }),
      { ...size }
    );
  } catch {
    return new ImageResponse(
      renderCinematicOgCard({
        badge: `CHAPTER ${chapterLabel}`,
        title: formatSlugTitle(slug),
        subtitle: `Chapter ${chapterLabel} Now Available`,
        meta: 'MANGA  ·  MANHWA  ·  MANHUA',
        coverDataUrl: null,
        host: getSiteHostname(),
      }),
      { ...size }
    );
  }
}
