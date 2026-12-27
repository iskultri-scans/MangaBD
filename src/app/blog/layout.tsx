import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site-url';

export const metadata: Metadata = {
  title: 'Announcements & Blog — MangaBD',
  description: 'Release updates, site news, and community announcements from MangaBD.',
  alternates: {
    canonical: `${SITE_URL}/blog`,
  },
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
