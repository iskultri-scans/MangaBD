import React from 'react';
import { getDocs, collection, query, where, limit } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import { getDemoMangaWithChapters } from '@/lib/demo-catalog';
import { SITE_URL } from '@/lib/site-url';

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = 'image/png';

const COVER_FETCH_TIMEOUT_MS = 3_500;
const COVER_MAX_BYTES = 3 * 1024 * 1024;
const SUPPORTED_SATORI_MIMES = new Set(['image/jpeg', 'image/png', 'image/gif']);

export interface OgMangaSummary {
  title: string;
  titleBn?: string;
  description?: string;
  coverImage?: string;
  genres: string[];
  status?: string;
  slug: string;
  author?: string;
}

export function getSiteHostname(): string {
  try {
    return new URL(SITE_URL).hostname;
  } catch {
    return 'mangabd.vercel.app';
  }
}

export function formatSlugTitle(slug: string): string {
  const decoded = decodeURIComponent(slug || 'manga');
  return decoded
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function truncateForOg(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, Math.max(0, maxChars - 1)).trimEnd();
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > Math.floor(maxChars * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed}…`;
}

/**
 * Safely fetches a manga cover image as a base64 data URI for Satori (`next/og`).
 * Only accepts JPEG/PNG/GIF under 3MB within a 3.5s timeout so OG routes never 500.
 */
export async function safeFetchCoverDataUrl(rawUrl?: string): Promise<string | null> {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();

  let absolute: string;
  if (/^https?:\/\//i.test(trimmed)) {
    absolute = trimmed;
  } else if (trimmed.startsWith('/')) {
    absolute = `${SITE_URL}${trimmed}`;
  } else {
    return null;
  }

  try {
    const parsed = new URL(absolute);
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      return null;
    }

    const res = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(COVER_FETCH_TIMEOUT_MS),
      headers: {
        Accept: 'image/jpeg, image/png, image/gif',
      },
    });
    if (!res.ok) return null;

    const rawMime = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!SUPPORTED_SATORI_MIMES.has(rawMime)) return null;

    const contentLength = Number(res.headers.get('content-length') || '0');
    if (Number.isFinite(contentLength) && contentLength > COVER_MAX_BYTES) return null;

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > COVER_MAX_BYTES) return null;

    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return `data:${rawMime};base64,${base64}`;
  } catch {
    return null;
  }
}

/**
 * Safe server-side manga metadata lookup for OG cards and metadata generators.
 * Order: Firebase Client SDK → Firebase Admin SDK fallback → Demo catalog fallback.
 */
export async function fetchOgMangaSummary(slug: string): Promise<OgMangaSummary | null> {
  let collectionIsEmpty = false;

  // 1) Firebase Client SDK
  try {
    const db = getFirebaseDb();
    const q = query(collection(db, 'manga'), where('slug', '==', slug), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const data = snap.docs[0].data() as Record<string, unknown>;
      return {
        title: String(data.title || formatSlugTitle(slug)),
        titleBn: typeof data.titleBn === 'string' && data.titleBn.trim() ? data.titleBn.trim() : undefined,
        description: typeof data.description === 'string' ? data.description.trim() : undefined,
        coverImage: typeof data.coverImage === 'string' ? data.coverImage.trim() : undefined,
        genres: Array.isArray(data.genres) ? data.genres.map(String).filter(Boolean) : [],
        status: typeof data.status === 'string' ? data.status.trim() : undefined,
        slug,
        author: typeof data.author === 'string' ? data.author.trim() : undefined,
      };
    }

    const anySnap = await getDocs(query(collection(db, 'manga'), limit(1)));
    collectionIsEmpty = anySnap.empty;
  } catch {
    collectionIsEmpty = true;
  }

  // 2) Firebase Admin SDK fallback
  try {
    const { getAdminFirestore } = await import('@/lib/firebase-admin');
    const adminDb = getAdminFirestore();
    const snap = await adminDb.collection('manga').where('slug', '==', slug).limit(1).get();
    if (!snap.empty) {
      const data = snap.docs[0].data() as Record<string, unknown>;
      return {
        title: String(data.title || formatSlugTitle(slug)),
        titleBn: typeof data.titleBn === 'string' && data.titleBn.trim() ? data.titleBn.trim() : undefined,
        description: typeof data.description === 'string' ? data.description.trim() : undefined,
        coverImage: typeof data.coverImage === 'string' ? data.coverImage.trim() : undefined,
        genres: Array.isArray(data.genres) ? data.genres.map(String).filter(Boolean) : [],
        status: typeof data.status === 'string' ? data.status.trim() : undefined,
        slug,
        author: typeof data.author === 'string' ? data.author.trim() : undefined,
      };
    }
  } catch {
    // Admin SDK optional when env vars aren't configured
  }

  // 3) Demo catalog fallback when Firestore is empty
  if (collectionIsEmpty) {
    const demo = getDemoMangaWithChapters(slug);
    if (demo) {
      return {
        title: demo.title,
        titleBn: demo.titleBn,
        description: demo.description,
        coverImage: demo.coverImage,
        genres: demo.genres || [],
        status: demo.status,
        slug: demo.slug,
        author: demo.author,
      };
    }
  }

  return null;
}

export function buildOgMetaLine(status?: string, genres: string[] = []): string {
  const parts: string[] = [];
  if (status?.trim()) {
    parts.push(status.trim().toUpperCase());
  }
  for (const genre of genres.slice(0, 3)) {
    const clean = genre.trim().toUpperCase();
    if (clean && !parts.includes(clean)) {
      parts.push(clean);
    }
  }
  return parts.length > 0 ? parts.join('  ·  ') : 'MANGA  ·  MANHWA  ·  MANHUA';
}

function getTitleFontSize(title: string): number {
  const len = title.length;
  if (len <= 18) return 68;
  if (len <= 30) return 56;
  if (len <= 44) return 46;
  return 40;
}

export function renderCinematicOgCard(options: {
  badge: string;
  title: string;
  subtitle?: string;
  meta: string;
  coverDataUrl?: string | null;
  host?: string;
}): React.ReactElement {
  const safeTitle = truncateForOg(options.title || 'MangaBD', 64);
  const titleSize = getTitleFontSize(safeTitle);
  const host = options.host || getSiteHostname();
  const initials = safeTitle
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('') || 'MB';

  return (
    <div
      style={{
        width: '1200px',
        height: '630px',
        display: 'flex',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: '#060608',
        color: '#F7F7F5',
        fontFamily: 'sans-serif',
      }}
    >
      {/* Ambient cover wash behind the canvas */}
      {options.coverDataUrl ? (
        <img
          src={options.coverDataUrl}
          alt=""
          style={{
            position: 'absolute',
            top: '-120px',
            right: '-80px',
            width: '900px',
            height: '900px',
            objectFit: 'cover',
            opacity: 0.14,
          }}
        />
      ) : null}

      {/* Deep Ink dark scrim & surgical crimson ambient glows */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          background:
            'radial-gradient(circle at 18% 50%, rgba(225,29,72,0.22) 0%, rgba(6,6,8,0.88) 48%, rgba(6,6,8,0.98) 100%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '-140px',
          right: '-120px',
          width: '520px',
          height: '520px',
          display: 'flex',
          borderRadius: '9999px',
          background:
            'radial-gradient(circle, rgba(225,29,72,0.20) 0%, rgba(225,29,72,0) 70%)',
        }}
      />

      {/* Razor hairline frame */}
      <div
        style={{
          position: 'absolute',
          top: '20px',
          left: '20px',
          right: '20px',
          bottom: '20px',
          display: 'flex',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '24px',
        }}
      />

      {/* Top surgical crimson accent rail */}
      <div
        style={{
          position: 'absolute',
          top: '20px',
          left: '80px',
          width: '160px',
          height: '3px',
          display: 'flex',
          backgroundColor: '#E11D48',
          borderRadius: '9999px',
        }}
      />

      {/* Main content container */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          width: '100%',
          height: '100%',
          padding: '62px 72px',
          gap: '56px',
          position: 'relative',
        }}
      >
        {/* Left: Poster cover with rounded frame & depth shadow */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '326px',
            height: '482px',
            borderRadius: '20px',
            overflow: 'hidden',
            backgroundColor: '#111116',
            border: '1px solid rgba(255,255,255,0.14)',
            boxShadow: '0 28px 70px rgba(0,0,0,0.75), 0 0 40px rgba(225,29,72,0.16)',
            flexShrink: 0,
            position: 'relative',
          }}
        >
          {options.coverDataUrl ? (
            <img
              src={options.coverDataUrl}
              alt=""
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                height: '100%',
                background:
                  'linear-gradient(155deg, #16161d 0%, #09090d 65%, rgba(225,29,72,0.28) 100%)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '108px',
                  height: '108px',
                  borderRadius: '24px',
                  border: '2px solid rgba(225,29,72,0.65)',
                  backgroundColor: 'rgba(225,29,72,0.12)',
                  color: '#FFFFFF',
                  fontSize: '42px',
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                  marginBottom: '20px',
                }}
              >
                {initials}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: '18px',
                  fontWeight: 700,
                  letterSpacing: '0.26em',
                  color: 'rgba(255,255,255,0.68)',
                }}
              >
                MANGABD
              </div>
            </div>
          )}
        </div>

        {/* Right: Editorial typography stack */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '466px',
            flex: 1,
            minWidth: 0,
          }}
        >
          {/* Top row: Brand mark + crimson pill badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                <rect
                  x="16"
                  y="2.5"
                  width="19"
                  height="19"
                  rx="3.5"
                  transform="rotate(45 16 2.5)"
                  fill="rgba(225,29,72,0.18)"
                  stroke="#E11D48"
                  strokeWidth="2"
                />
                <circle cx="16" cy="16" r="4" fill="#E11D48" />
              </svg>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  fontSize: '30px',
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                }}
              >
                <span style={{ color: '#F7F7F5' }}>Manga</span>
                <span style={{ color: '#E11D48' }}>BD</span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '9px 20px',
                borderRadius: '9999px',
                backgroundColor: 'rgba(225,29,72,0.16)',
                border: '1px solid rgba(225,29,72,0.55)',
                color: '#FDA4AF',
                fontSize: '18px',
                fontWeight: 700,
                letterSpacing: '0.14em',
              }}
            >
              {options.badge}
            </div>
          </div>

          {/* Middle: Bold English title + metadata line */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
            }}
          >
            <div
              style={{
                display: 'flex',
                fontSize: `${titleSize}px`,
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: '-0.03em',
                color: '#FFFFFF',
                wordBreak: 'break-word',
              }}
            >
              {safeTitle}
            </div>

            {options.subtitle ? (
              <div
                style={{
                  display: 'flex',
                  fontSize: '26px',
                  fontWeight: 600,
                  color: '#FDA4AF',
                  letterSpacing: '0.01em',
                }}
              >
                {truncateForOg(options.subtitle, 48)}
              </div>
            ) : null}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                marginTop: '4px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  width: '28px',
                  height: '2px',
                  backgroundColor: '#E11D48',
                  borderRadius: '9999px',
                }}
              />
              <div
                style={{
                  display: 'flex',
                  fontSize: '18px',
                  fontWeight: 600,
                  letterSpacing: '0.16em',
                  color: 'rgba(247,247,245,0.68)',
                }}
              >
                {truncateForOg(options.meta, 46)}
              </div>
            </div>
          </div>

          {/* Bottom strip: Read Free CTA + host */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: '22px',
              borderTop: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 22px',
                borderRadius: '9999px',
                backgroundColor: '#E11D48',
                color: '#FFFFFF',
                fontSize: '17px',
                fontWeight: 800,
                letterSpacing: '0.14em',
              }}
            >
              READ FREE ON MANGABD
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: '19px',
                fontWeight: 600,
                letterSpacing: '0.02em',
                color: 'rgba(247,247,245,0.58)',
              }}
            >
              {host}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
