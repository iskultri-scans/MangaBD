import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site-url';

function formatGenreLabel(slug: string): string {
  return decodeURIComponent(slug || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const label = formatGenreLabel(slug) || 'Genre';
  const canonicalUrl = `${SITE_URL}/genre/${encodeURIComponent(decodeURIComponent(slug || ''))}`;

  return {
    title: `${label} Manga — MangaBD`,
    description: `Explore ${label} manga, manhwa, and webtoons available on MangaBD.`,
    alternates: {
      canonical: canonicalUrl,
    },
  };
}

export default function GenreLayout({ children }: { children: React.ReactNode }) {
  return children;
}
