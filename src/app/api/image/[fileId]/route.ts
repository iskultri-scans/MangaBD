import { NextRequest, NextResponse } from 'next/server';
import { fetchTelegramFileStream } from '@/lib/telegram';

const VALID_FILE_ID = /^[A-Za-z0-9_-]{10,200}$/;
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, s-maxage=31536000, immutable';

function buildWeakEtag(fileId: string): string {
  return `W/"tg-${fileId.slice(0, 64)}"`;
}

function isNotModified(ifNoneMatch: string | null, etag: string): boolean {
  if (!ifNoneMatch) return false;
  return ifNoneMatch
    .split(',')
    .map((tag) => tag.trim())
    .some((tag) => tag === '*' || tag === etag || tag === etag.replace(/^W\//, ''));
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await context.params;

  if (!fileId || !VALID_FILE_ID.test(fileId)) {
    return NextResponse.json({ ok: false, error: 'Invalid Telegram file_id.' }, { status: 400 });
  }

  const rawFallback = request.nextUrl.searchParams.get('fb')?.trim() || '';
  const fallbackFileId =
    rawFallback && rawFallback !== fileId && VALID_FILE_ID.test(rawFallback) ? rawFallback : null;

  const ifNoneMatch = request.headers.get('if-none-match');
  const primaryEtag = buildWeakEtag(fileId);

  // Fast conditional 304 before hitting Telegram (immutable Telegram file_ids)
  if (isNotModified(ifNoneMatch, primaryEtag)) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: primaryEtag,
        'Cache-Control': IMMUTABLE_CACHE_CONTROL,
        'CDN-Cache-Control': IMMUTABLE_CACHE_CONTROL,
      },
    });
  }

  let servedFileId = fileId;
  let usedFailover = false;
  let result = await fetchTelegramFileStream(fileId);

  // Auto-failover to backup channel file_id on 400/404 or missing-file errors
  const shouldFailover =
    !result.ok &&
    Boolean(fallbackFileId) &&
    (result.status === 400 ||
      result.status === 404 ||
      Boolean(result.error && /not found|missing|wrong file|invalid file/i.test(result.error)));

  if (shouldFailover && fallbackFileId) {
    const fallbackResult = await fetchTelegramFileStream(fallbackFileId);
    if (fallbackResult.ok && fallbackResult.stream) {
      result = fallbackResult;
      servedFileId = fallbackFileId;
      usedFailover = true;
    }
  }

  if (!result.ok || !result.stream) {
    return NextResponse.json(
      { ok: false, error: result.error || 'Unable to fetch image.' },
      { status: result.status || 502 }
    );
  }

  const etag = result.etag || buildWeakEtag(servedFileId);
  if (isNotModified(ifNoneMatch, etag)) {
    // Cancel unused body cleanly if client already matches upstream ETag
    try {
      await result.stream.cancel();
    } catch {
      // ignore stream cancel errors
    }
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': IMMUTABLE_CACHE_CONTROL,
        'CDN-Cache-Control': IMMUTABLE_CACHE_CONTROL,
      },
    });
  }

  const headers = new Headers();
  headers.set('Content-Type', result.contentType || 'image/jpeg');
  if (result.contentLength) {
    headers.set('Content-Length', result.contentLength);
  }
  headers.set('ETag', etag);
  if (result.lastModified) {
    headers.set('Last-Modified', result.lastModified);
  }
  // Telegram file_ids are immutable — allow browsers and Vercel edge CDNs to cache aggressively
  headers.set('Cache-Control', IMMUTABLE_CACHE_CONTROL);
  headers.set('CDN-Cache-Control', IMMUTABLE_CACHE_CONTROL);
  headers.set('X-Content-Type-Options', 'nosniff');
  if (usedFailover) {
    headers.set('X-Image-Failover', 'backup');
  }

  return new NextResponse(result.stream, {
    status: 200,
    headers,
  });
}
