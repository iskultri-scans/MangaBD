import type { MetadataRoute } from 'next';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import { SITE_URL as BASE_URL } from '@/lib/site-url';

// Revalidate once per hour to keep Firestore read usage low on the free tier
export const revalidate = 3600;

const MAX_MANGA_ENTRIES = 500;
const MAX_RECENT_MANGA_FOR_CHAPTERS = 25;
const MAX_CHAPTERS_PER_MANGA = 10;
const MAX_CHAPTER_ENTRIES = 250;
const MAX_GENRE_ENTRIES = 100;
const MAX_BLOG_ENTRIES = 100;

interface SitemapManga {
  id: string;
  slug: string;
  updatedAt: Date;
}

function toSafeDate(ts?: { toMillis?: () => number }): Date {
  if (ts && typeof ts.toMillis === 'function') {
    const ms = ts.toMillis();
    if (Number.isFinite(ms) && ms > 0) return new Date(ms);
  }
  return new Date();
}

function getStaticPages(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: BASE_URL, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${BASE_URL}/browse`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE_URL}/search`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/requests`, lastModified: now, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${BASE_URL}/blog`, lastModified: now, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${BASE_URL}/dmca`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];
}

async function getMangaEntries(): Promise<SitemapManga[]> {
  try {
    const db = getFirebaseDb();
    const snap = await getDocs(
      query(collection(db, 'manga'), orderBy('updatedAt', 'desc'), limit(MAX_MANGA_ENTRIES))
    );

    return snap.docs
      .map((d) => {
        const data = d.data() as {
          slug?: string;
          isAdult?: boolean;
          updatedAt?: { toMillis?: () => number };
        };
        if (!data.slug || data.isAdult) return null;
        return {
          id: d.id,
          slug: data.slug.trim(),
          updatedAt: toSafeDate(data.updatedAt),
        };
      })
      .filter((x): x is SitemapManga => Boolean(x && x.slug));
  } catch (error) {
    console.error('[sitemap] Failed to fetch manga entries:', error);
    return [];
  }
}

async function getRecentChapterPages(mangaList: SitemapManga[]): Promise<MetadataRoute.Sitemap> {
  if (mangaList.length === 0) return [];
  try {
    const db = getFirebaseDb();
    const targets = mangaList.slice(0, MAX_RECENT_MANGA_FOR_CHAPTERS);

    const results = await Promise.allSettled(
      targets.map(async (m) => {
        const snap = await getDocs(
          query(
            collection(db, 'manga', m.id, 'chapters'),
            orderBy('chapterNumber', 'desc'),
            limit(MAX_CHAPTERS_PER_MANGA)
          )
        );
        return snap.docs
          .map((d) => {
            const data = d.data() as {
              chapterNumber?: number;
              pages?: unknown[];
              createdAt?: { toMillis?: () => number };
            };
            if (
              typeof data.chapterNumber !== 'number' ||
              !Number.isFinite(data.chapterNumber) ||
              !Array.isArray(data.pages) ||
              data.pages.length === 0
            ) {
              return null;
            }
            return {
              url: `${BASE_URL}/read/${encodeURIComponent(m.slug)}/${encodeURIComponent(
                String(data.chapterNumber)
              )}`,
              lastModified: toSafeDate(data.createdAt),
              changeFrequency: 'weekly' as const,
              priority: 0.6,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
      })
    );

    const pages: MetadataRoute.Sitemap = [];
    for (const r of results) {
      if (r.status === 'fulfilled') {
        pages.push(...r.value);
      }
      if (pages.length >= MAX_CHAPTER_ENTRIES) break;
    }
    return pages.slice(0, MAX_CHAPTER_ENTRIES);
  } catch (error) {
    console.error('[sitemap] Failed to fetch chapter entries:', error);
    return [];
  }
}

async function getGenrePages(): Promise<MetadataRoute.Sitemap> {
  try {
    const db = getFirebaseDb();
    const snap = await getDocs(query(collection(db, 'genres'), limit(MAX_GENRE_ENTRIES)));
    const now = new Date();
    return snap.docs
      .map((d) => {
        const data = d.data() as { slug?: string };
        const slug = data.slug?.trim();
        if (!slug) return null;
        return {
          url: `${BASE_URL}/genre/${encodeURIComponent(slug)}`,
          lastModified: now,
          changeFrequency: 'weekly' as const,
          priority: 0.6,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  } catch (error) {
    console.error('[sitemap] Failed to fetch genre entries:', error);
    return [];
  }
}

async function getBlogPages(): Promise<MetadataRoute.Sitemap> {
  try {
    const db = getFirebaseDb();
    const snap = await getDocs(
      query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(MAX_BLOG_ENTRIES))
    );
    return snap.docs.map((d) => {
      const data = d.data() as {
        updatedAt?: { toMillis?: () => number };
        createdAt?: { toMillis?: () => number };
      };
      return {
        url: `${BASE_URL}/blog/${encodeURIComponent(d.id)}`,
        lastModified: toSafeDate(data.updatedAt || data.createdAt),
        changeFrequency: 'monthly' as const,
        priority: 0.5,
      };
    });
  } catch (error) {
    console.error('[sitemap] Failed to fetch blog entries:', error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages = getStaticPages();

  const [mangaEntries, genrePages, blogPages] = await Promise.all([
    getMangaEntries(),
    getGenrePages(),
    getBlogPages(),
  ]);

  const mangaPages: MetadataRoute.Sitemap = mangaEntries.map(({ slug, updatedAt }) => ({
    url: `${BASE_URL}/manga/${encodeURIComponent(slug)}`,
    lastModified: updatedAt,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  const chapterPages = await getRecentChapterPages(mangaEntries);

  return [...staticPages, ...genrePages, ...mangaPages, ...chapterPages, ...blogPages];
}
