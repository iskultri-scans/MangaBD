import { NextRequest, NextResponse } from 'next/server';
import { createSessionCookie, verifyAdminSession } from '@/lib/auth';
import { hasAdminCredentials } from '@/lib/firebase-admin';
import { SESSION_COOKIE_NAME } from '@/lib/server-auth';
import { SITE_URL } from '@/lib/site-url';

function isSameOriginRequest(request: NextRequest): boolean {
  const allowedHosts = new Set<string>();
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase();
  const host = request.headers.get('host')?.trim().toLowerCase();
  if (forwardedHost) allowedHosts.add(forwardedHost);
  if (host) allowedHosts.add(host);
  try {
    allowedHosts.add(new URL(SITE_URL).host.toLowerCase());
  } catch {
    // Ignore invalid SITE_URL fallback
  }

  const candidate =
    request.headers.get('origin')?.trim() || request.headers.get('referer')?.trim() || '';
  if (!candidate) {
    return false;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    return allowedHosts.has(parsed.host.toLowerCase());
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
    }

    if (!hasAdminCredentials()) {
      return NextResponse.json(
        { error: 'Firebase Admin SDK is not configured on the server.' },
        { status: 503 }
      );
    }

    const { idToken } = await request.json();
    if (!idToken || typeof idToken !== 'string') {
      return NextResponse.json({ error: 'Missing idToken' }, { status: 400 });
    }

    const isAdmin = await verifyAdminSession(idToken);
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Cryptographically signed Firebase Auth session cookie (RS256 JWT)
    const sessionCookieValue = await createSessionCookie(idToken);

    const response = NextResponse.json({ success: true });
    response.cookies.set(SESSION_COOKIE_NAME, sessionCookieValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24, // 24 hours
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('[API /admin/session] Session creation error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  return response;
}
