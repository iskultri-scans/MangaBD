import { NextRequest, NextResponse } from 'next/server';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getAdminAuth, getAdminFirestore, hasAdminCredentials } from '@/lib/firebase-admin';
import { isAdminUid } from '@/lib/server-auth';

export const runtime = 'nodejs';

const COLLECTION = 'chapterReviews';
const MAX_TEXT_LENGTH = 600;
const MIN_TEXT_LENGTH = 2;
const MAX_HELPFUL_CAP = 500;
const MAX_REVIEWS_PER_USER_PER_CHAPTER = 3;
const POST_COOLDOWN_MS = 60 * 1000; // 60 seconds
const SLUG_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,159}$/;
const DOC_ID_REGEX = /^[A-Za-z0-9_-]{4,128}$/;

interface VerifiedCommentUser {
  uid: string;
  displayName: string;
  photoURL: string | null;
  isAdmin: boolean;
}

interface StoredReviewDoc {
  mangaSlug: string;
  chapterNumber: number;
  uid: string;
  displayName: string;
  photoURL?: string | null;
  rating: number;
  text: string;
  helpfulUids?: string[];
  createdAt?: Timestamp | { toMillis?: () => number };
}

function isValidSlug(value: string): boolean {
  return SLUG_REGEX.test(value);
}

function parseChapterNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100000) return null;
  return num;
}

function safePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function toIsoString(ts: StoredReviewDoc['createdAt']): string {
  if (ts && typeof ts.toMillis === 'function') {
    return new Date(ts.toMillis()).toISOString();
  }
  return new Date(0).toISOString();
}

function toMillis(ts: StoredReviewDoc['createdAt']): number {
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return 0;
}

function toPublicReview(
  id: string,
  data: StoredReviewDoc,
  viewerUid: string | null
) {
  const helpfulUids = Array.isArray(data.helpfulUids) ? data.helpfulUids : [];
  return {
    id,
    mangaSlug: data.mangaSlug,
    chapterNumber: data.chapterNumber,
    isOwner: Boolean(viewerUid && viewerUid === data.uid),
    displayName: data.displayName || 'Reader',
    photoURL: safePhotoUrl(data.photoURL),
    rating: Number(data.rating) || 0,
    text: data.text || '',
    helpfulCount: helpfulUids.length,
    likedByMe: viewerUid ? helpfulUids.includes(viewerUid) : false,
    createdAt: toIsoString(data.createdAt),
  };
}

async function verifyBearerUser(request: NextRequest): Promise<VerifiedCommentUser | null> {
  if (!hasAdminCredentials()) return null;
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    const isAdmin = await isAdminUid(decoded.uid);
    const fallbackName =
      typeof decoded.email === 'string' && decoded.email.includes('@')
        ? decoded.email.split('@')[0]
        : 'Reader';
    const rawName = typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : fallbackName;

    return {
      uid: decoded.uid,
      displayName: rawName.slice(0, 80),
      photoURL: safePhotoUrl(decoded.picture),
      isAdmin,
    };
  } catch {
    return null;
  }
}

function handleFirestoreError(context: string, error: unknown) {
  const code = (error as { code?: number })?.code;
  if (code === 5) {
    return NextResponse.json(
      { ok: false, error: 'Firestore database not found. Check Admin SDK configuration.' },
      { status: 503 }
    );
  }
  console.error(`[API /comments ${context}] Error:`, error);
  return NextResponse.json(
    { ok: false, error: 'Unable to process review request right now.' },
    { status: 500 }
  );
}

export async function GET(request: NextRequest) {
  try {
    if (!hasAdminCredentials()) {
      return NextResponse.json(
        { ok: false, error: 'Reviews service is not configured yet.' },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const mangaSlug = (searchParams.get('mangaSlug') || '').trim();
    const chapterNumber = parseChapterNumber(searchParams.get('chapterNumber'));

    if (!isValidSlug(mangaSlug) || chapterNumber === null) {
      return NextResponse.json(
        { ok: false, error: 'Invalid mangaSlug or chapterNumber.' },
        { status: 400 }
      );
    }

    // Optional auth solely to compute likedByMe/isOwner cleanly without leaking helpfulUids/uid
    const hasBearerHeader = Boolean(request.headers.get('authorization')?.startsWith('Bearer '));
    const viewer = hasBearerHeader ? await verifyBearerUser(request) : null;
    const db = getAdminFirestore();

    // Two equality filters only — no orderBy — avoids requiring a composite Firestore index
    const snapshot = await db
      .collection(COLLECTION)
      .where('mangaSlug', '==', mangaSlug)
      .where('chapterNumber', '==', chapterNumber)
      .limit(200)
      .get();

    const rows = snapshot.docs
      .map((doc) => ({ id: doc.id, data: doc.data() as StoredReviewDoc }))
      .sort((a, b) => toMillis(b.data.createdAt) - toMillis(a.data.createdAt));

    const reviews = rows.map((row) =>
      toPublicReview(row.id, row.data, viewer?.uid ?? null)
    );

    const ratingCount = reviews.length;
    const ratingSum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const average = ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : 0;

    return NextResponse.json(
      {
        ok: true,
        reviews,
        summary: { average, count: ratingCount },
      },
      {
        headers: {
          'Cache-Control': hasBearerHeader
            ? 'private, no-store'
            : 'public, s-maxage=30, stale-while-revalidate=60',
          Vary: 'Authorization',
        },
      }
    );
  } catch (error) {
    return handleFirestoreError('GET', error);
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!hasAdminCredentials()) {
      return NextResponse.json(
        { ok: false, error: 'Reviews service is not configured yet.' },
        { status: 503 }
      );
    }

    const user = await verifyBearerUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: 'Please sign in with Google to post a review.' },
        { status: 401 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
    }

    const mangaSlug = typeof body.mangaSlug === 'string' ? body.mangaSlug.trim() : '';
    const chapterNumber = parseChapterNumber(body.chapterNumber);
    const rating = typeof body.rating === 'number' ? body.rating : Number(body.rating);
    const text = typeof body.text === 'string' ? body.text.trim() : '';

    if (!isValidSlug(mangaSlug) || chapterNumber === null) {
      return NextResponse.json(
        { ok: false, error: 'Invalid mangaSlug or chapterNumber.' },
        { status: 400 }
      );
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { ok: false, error: 'Rating must be a whole number between 1 and 5.' },
        { status: 400 }
      );
    }

    if (text.length < MIN_TEXT_LENGTH) {
      return NextResponse.json(
        { ok: false, error: 'Comment must be at least 2 characters long.' },
        { status: 400 }
      );
    }

    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { ok: false, error: `Comment cannot exceed ${MAX_TEXT_LENGTH} characters.` },
        { status: 400 }
      );
    }

    const db = getAdminFirestore();

    // Anti-spam & duplicate guard (reuses equality query, no composite index required)
    const existingSnap = await db
      .collection(COLLECTION)
      .where('mangaSlug', '==', mangaSlug)
      .where('chapterNumber', '==', chapterNumber)
      .limit(200)
      .get();

    const nowMs = Date.now();
    const userDocs = existingSnap.docs
      .map((d) => d.data() as StoredReviewDoc)
      .filter((d) => d.uid === user.uid);

    if (userDocs.some((d) => nowMs - toMillis(d.createdAt) < POST_COOLDOWN_MS)) {
      return NextResponse.json(
        { ok: false, error: 'Please wait a minute before posting another review.' },
        { status: 429 }
      );
    }

    if (userDocs.length >= MAX_REVIEWS_PER_USER_PER_CHAPTER && !user.isAdmin) {
      return NextResponse.json(
        { ok: false, error: 'You have reached the review limit for this chapter.' },
        { status: 429 }
      );
    }

    const newDoc: StoredReviewDoc = {
      mangaSlug,
      chapterNumber,
      uid: user.uid,
      displayName: user.displayName,
      photoURL: user.photoURL,
      rating,
      text,
      helpfulUids: [],
      createdAt: Timestamp.fromMillis(nowMs),
    };

    const ref = await db.collection(COLLECTION).add(newDoc);

    return NextResponse.json(
      { ok: true, review: toPublicReview(ref.id, newDoc, user.uid) },
      { status: 201 }
    );
  } catch (error) {
    return handleFirestoreError('POST', error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!hasAdminCredentials()) {
      return NextResponse.json(
        { ok: false, error: 'Reviews service is not configured yet.' },
        { status: 503 }
      );
    }

    const user = await verifyBearerUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: 'Please sign in with Google to mark a review helpful.' },
        { status: 401 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
    }

    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!DOC_ID_REGEX.test(id)) {
      return NextResponse.json({ ok: false, error: 'Invalid review ID.' }, { status: 400 });
    }

    const db = getAdminFirestore();
    const docRef = db.collection(COLLECTION).doc(id);

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists) {
        return { notFound: true as const };
      }

      const data = snap.data() as StoredReviewDoc;
      const current = Array.isArray(data.helpfulUids) ? data.helpfulUids : [];
      const alreadyLiked = current.includes(user.uid);

      if (!alreadyLiked && current.length >= MAX_HELPFUL_CAP) {
        return {
          notFound: false as const,
          likedByMe: false,
          helpfulCount: current.length,
        };
      }

      tx.update(docRef, {
        helpfulUids: alreadyLiked
          ? FieldValue.arrayRemove(user.uid)
          : FieldValue.arrayUnion(user.uid),
      });

      return {
        notFound: false as const,
        likedByMe: !alreadyLiked,
        helpfulCount: alreadyLiked ? Math.max(0, current.length - 1) : current.length + 1,
      };
    });

    if (result.notFound) {
      return NextResponse.json({ ok: false, error: 'Review not found.' }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      id,
      likedByMe: result.likedByMe,
      helpfulCount: result.helpfulCount,
    });
  } catch (error) {
    return handleFirestoreError('PATCH', error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!hasAdminCredentials()) {
      return NextResponse.json(
        { ok: false, error: 'Reviews service is not configured yet.' },
        { status: 503 }
      );
    }

    const user = await verifyBearerUser(request);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: 'Authentication required.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();
    if (!DOC_ID_REGEX.test(id)) {
      return NextResponse.json({ ok: false, error: 'Invalid review ID.' }, { status: 400 });
    }

    const db = getAdminFirestore();
    const docRef = db.collection(COLLECTION).doc(id);
    const snap = await docRef.get();

    if (!snap.exists) {
      return NextResponse.json({ ok: false, error: 'Review not found.' }, { status: 404 });
    }

    const data = snap.data() as StoredReviewDoc;
    if (data.uid !== user.uid && !user.isAdmin) {
      return NextResponse.json(
        { ok: false, error: 'You do not have permission to delete this review.' },
        { status: 403 }
      );
    }

    await docRef.delete();

    return NextResponse.json({ ok: true, deletedId: id });
  } catch (error) {
    return handleFirestoreError('DELETE', error);
  }
}
