import { NextRequest, NextResponse } from 'next/server';
import { getDocs, collection, query, where, limit } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';

// Server-side cache for manga slug lookups
const cache = new Map<string, { data: Record<string, unknown> | null; timestamp: number }>();
const CACHE_TTL = 2 * 60 * 1000; // 2 minutes
const CACHE_MAX_ENTRIES = 200;

function setCacheEntry(key: string, data: Record<string, unknown> | null) {
  const now = Date.now();
  if (cache.has(key)) {
    cache.delete(key);
  }
  cache.set(key, { data, timestamp: now });
  if (cache.size > CACHE_MAX_ENTRIES) {
    for (const [k, v] of cache) {
      if (now - v.timestamp >= CACHE_TTL) {
        cache.delete(k);
      }
    }
    while (cache.size > CACHE_MAX_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined) break;
      cache.delete(oldestKey);
    }
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const slug = searchParams.get('slug');

  if (!slug) {
    return NextResponse.json({ error: 'Slug parameter required' }, { status: 400 });
  }

  // Check cache
  const cacheKey = `manga:${slug}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    if (Date.now() - cached.timestamp < CACHE_TTL) {
      cache.delete(cacheKey);
      cache.set(cacheKey, cached);
      if (cached.data === null) {
        return NextResponse.json({ error: 'Manga not found' }, { status: 404 });
      }
      return NextResponse.json(cached.data);
    }
    cache.delete(cacheKey);
  }

  // Method 1: Firebase Client SDK (works with Firestore Security Rules — "allow read: if true;")
  try {
    const db = getFirebaseDb();
    const q = query(collection(db, 'manga'), where('slug', '==', slug), limit(1));
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      const manga = { id: doc.id, ...doc.data() };
      setCacheEntry(cacheKey, manga as Record<string, unknown>);
      return NextResponse.json(manga);
    }
  } catch (error) {
    console.error('[API /manga/slug] Client SDK error:', error);
  }

  // Method 2: Firebase Admin SDK fallback (bypasses Security Rules, needs service-account env vars)
  try {
    const { getAdminApp } = await import('@/lib/firebase-admin');
    const adminApp = getAdminApp();
    const adminDb = adminApp.firestore();

    const snapshot = await adminDb
      .collection('manga')
      .where('slug', '==', slug)
      .limit(1)
      .get();

    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      const manga = { id: doc.id, ...doc.data() };
      setCacheEntry(cacheKey, manga as Record<string, unknown>);
      return NextResponse.json(manga);
    }
  } catch (error) {
    console.error('[API /manga/slug] Admin SDK error:', error);
  }

  setCacheEntry(cacheKey, null);
  return NextResponse.json({ error: 'Manga not found' }, { status: 404 });
}
