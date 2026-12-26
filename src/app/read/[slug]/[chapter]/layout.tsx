import type { Metadata } from 'next';
import { fetchOgMangaSummary, formatSlugTitle } from '@/lib/og';
import { SITE_URL } from '@/lib/site-url';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; chapter: string }>;
}): Promise<Metadata> {
  const { slug, chapter } = await params;
  const chapterLabel = decodeURIComponent(chapter || '1').trim();
  const manga = await fetchOgMangaSummary(slug);
  const title = manga?.title || formatSlugTitle(slug);
  const titleBn = manga?.titleBn;
  const pageUrl = `${SITE_URL}/read/${encodeURIComponent(slug)}/${encodeURIComponent(chapterLabel)}`;
  const ogImageUrl = `${pageUrl}/opengraph-image`;

  const displayTitle = titleBn
    ? `${title} (${titleBn}) — Chapter ${chapterLabel} | MangaBD`
    : `${title} — Chapter ${chapterLabel} | MangaBD`;

  const description = manga?.genres?.length
    ? `${title} Chapter ${chapterLabel} পড়ুন বিনামূল্যে MangaBD-তে। (${manga.genres.slice(0, 3).join(', ')})`
    : `${title} Chapter ${chapterLabel} পড়ুন বিনামূল্যে ও দ্রুত লোডিংয়ে MangaBD-তে — Read free on MangaBD.`;

  return {
    title: displayTitle,
    description,
    alternates: {
      canonical: pageUrl,
    },
    openGraph: {
      title: displayTitle,
      description,
      url: pageUrl,
      siteName: 'MangaBD',
      type: 'article',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${title} — Chapter ${chapterLabel}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} — Chapter ${chapterLabel}`,
      description,
      images: [ogImageUrl],
    },
  };
}

export default function ReaderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
