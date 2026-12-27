import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site-url';

export const metadata: Metadata = {
  title: 'Search Manga — MangaBD',
  description: 'Search manga titles, Bengali editions, and creators across MangaBD.',
  alternates: {
    canonical: `${SITE_URL}/search`,
  },
};

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children;
}
