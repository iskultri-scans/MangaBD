import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site-url';

export const metadata: Metadata = {
  title: 'Browse Catalog — MangaBD',
  description:
    'Filter curated manga, manhwa, and webtoon editions by language, status, or genre on MangaBD.',
  alternates: {
    canonical: `${SITE_URL}/browse`,
  },
};

export default function BrowseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
