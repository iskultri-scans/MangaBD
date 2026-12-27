import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getDocs, collection, query, where, limit } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import { MangaDetailClient } from './MangaDetailClient';
import type { Manga, Genre, Chapter } from '@/lib/firestore';
import { getAllGenres, getChaptersByMangaId } from '@/lib/firestore';
import { getDemoMangaWithChapters } from '@/lib/demo-catalog';
import { SITE_URL } from '@/lib/site-url';

// Enable dynamic rendering for all manga slugs (fixes 404 on direct URL access)
export const dynamicParams = true;

// Revalidate every 5 minutes (ISR — balances freshness with performance)
export const revalidate = 300;

// ─── Server-side manga fetch ──────────────────────────────────────
// Priority: 1) Firebase Client SDK (works with Firestore Security Rules)
//           2) Firebase Admin SDK (bypasses rules, needs service-account env vars)
//           3) Curated Demo Catalog fallback (when Firestore manga collection is empty)

async function getMangaForServer(slug: string): Promise<{ manga: Manga; docId: string } | null> {
  let collectionIsEmpty = false;

  // Method 1: Firebase Client SDK
  try {
    const db = getFirebaseDb();
    const q = query(collection(db, 'manga'), where('slug', '==', slug), limit(1));
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const docSnap = snapshot.docs[0];
      const manga = { id: docSnap.id, ...docSnap.data() } as Manga;
      const chapters = await getChaptersByMangaId(manga.id);
      manga.chapters = chapters;
      return { manga, docId: docSnap.id };
    }

    const anyDoc = await getDocs(query(collection(db, 'manga'), limit(1)));
    collectionIsEmpty = anyDoc.empty;
  } catch (error) {
    console.error('[getMangaForServer] Client SDK error:', error);
    collectionIsEmpty = true;
  }

  // Method 2: Firebase Admin SDK fallback
  try {
    const { getAdminFirestore } = await import('@/lib/firebase-admin');
    const adminDb = getAdminFirestore();

    const snapshot = await adminDb
      .collection('manga')
      .where('slug', '==', slug)
      .limit(1)
      .get();

    if (!snapshot.empty) {
      const docSnap = snapshot.docs[0];
      const manga = { id: docSnap.id, ...docSnap.data() } as Manga;
      const chaptersSnap = await adminDb
        .collection('manga')
        .doc(docSnap.id)
        .collection('chapters')
        .orderBy('chapterNumber', 'desc')
        .get();
      manga.chapters = chaptersSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Chapter);
      return { manga, docId: docSnap.id };
    }
  } catch {
    // Admin SDK optional when env vars aren't set
  }

  // Method 3: Demo catalog fallback when Firestore has not been seeded yet
  if (collectionIsEmpty) {
    const demo = getDemoMangaWithChapters(slug);
    if (demo) {
      return { manga: demo, docId: demo.id };
    }
  }

  return null;
}

// ─── Generate dynamic metadata for OG previews ──────────────────────

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getMangaForServer(slug);

  if (!result) {
    return {
      title: 'Manga Not Found — MangaBD',
      description: 'The manga you are looking for could not be found.',
    };
  }

  const manga = result.manga;
  const title = manga.title || 'Manga';
  const titleBn = manga.titleBn;
  const synopsis = (manga.description || '').replace(/\s+/g, ' ').trim();
  const description = synopsis
    ? `${synopsis.slice(0, 140)}${synopsis.length > 140 ? '…' : ''} — পড়ুন MangaBD-তে।`
    : `${title} পড়ুন বিনামূল্যে MangaBD-তে — Discover, track, and read on MangaBD.`;
  const pageUrl = `${SITE_URL}/manga/${encodeURIComponent(slug)}`;
  const ogImageUrl = `${pageUrl}/opengraph-image`;

  return {
    title: `${title} — MangaBD`,
    description: description.slice(0, 200),
    alternates: {
      canonical: pageUrl,
    },
    openGraph: {
      title: titleBn ? `${title} (${titleBn}) — MangaBD` : `${title} — MangaBD`,
      description: description.slice(0, 200),
      url: pageUrl,
      siteName: 'MangaBD',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${title} — MangaBD`,
        },
      ],
      type: 'article',
      authors: [manga.author || 'MangaBD'],
    },
    twitter: {
      card: 'summary_large_image',
      title: titleBn ? `${title} (${titleBn}) — MangaBD` : `${title} — MangaBD`,
      description: description.slice(0, 200),
      images: [ogImageUrl],
    },
  };
}

// ─── Server component wrapper ───────────────────────────────────────

export default async function MangaDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getMangaForServer(slug);

  if (!result) {
    notFound();
  }

  // ✅ Pass manga data as plain serialized prop — no duplicate fetch on client
  const genres = await getAllGenres().catch(() => [] as Genre[]);
  const genreSlugs = genres.map((g) => ({ name: g.name, slug: g.slug }));
  const plainManga = JSON.parse(JSON.stringify(result.manga)) as Manga;

  const pageUrl = `${SITE_URL}/manga/${encodeURIComponent(slug)}`;
  const validRating =
    typeof plainManga.rating === 'number' &&
    Number.isFinite(plainManga.rating) &&
    plainManga.rating > 0 &&
    plainManga.rating <= 10;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'ComicSeries',
    name: plainManga.title,
    ...(plainManga.titleBn ? { alternateName: plainManga.titleBn } : {}),
    url: pageUrl,
    ...(plainManga.description ? { description: plainManga.description.slice(0, 500) } : {}),
    ...(plainManga.coverImage && /^https?:\/\//i.test(plainManga.coverImage)
      ? { image: plainManga.coverImage }
      : {}),
    ...(plainManga.author ? { author: { '@type': 'Person', name: plainManga.author } } : {}),
    ...(Array.isArray(plainManga.genres) && plainManga.genres.length > 0
      ? { genre: plainManga.genres }
      : {}),
    inLanguage: plainManga.language === 'bn' ? 'bn' : 'en',
    ...(typeof plainManga.totalChapters === 'number' && plainManga.totalChapters > 0
      ? { numberOfEpisodes: plainManga.totalChapters }
      : {}),
    ...(validRating
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: plainManga.rating,
            bestRating: 10,
            worstRating: 1,
            ratingCount: Math.max(1, plainManga.totalChapters || 1),
          },
        }
      : {}),
  };

  return (
    <>
      {!plainManga.isAdult && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <MangaDetailClient manga={plainManga} genreSlugs={genreSlugs} />
    </>
  );
}
