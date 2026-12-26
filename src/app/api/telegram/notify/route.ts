import { NextRequest, NextResponse } from 'next/server';
import { authorizeAdminRequest } from '@/lib/server-auth';
import { SITE_CONFIG } from '@/lib/config';
import { absoluteUrl } from '@/lib/site-url';
import { isTelegramConfigured, sendTelegramBroadcast } from '@/lib/telegram';

export async function GET() {
  return NextResponse.json({
    configured: isTelegramConfigured(),
    channelUrl: SITE_CONFIG.social.telegram,
    botUrl: SITE_CONFIG.telegramBotUrl,
  });
}

export async function POST(request: NextRequest) {
  try {
    const isAuthorized = await authorizeAdminRequest(request);
    if (!isAuthorized) {
      return NextResponse.json({ ok: false, error: 'Unauthorized admin request' }, { status: 401 });
    }

    if (!isTelegramConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Telegram is not configured. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in server environment variables.',
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      type?: 'chapter' | 'manga' | 'announcement';
      cardType?: 'chapter' | 'manga' | 'announcement';
      title?: string;
      seriesTitle?: string;
      titleBn?: string;
      slug?: string;
      genres?: string[];
      status?: string;
      language?: string;
      synopsis?: string;
      chapterNumber?: number | string;
      chapterTitle?: string;
      pageCount?: number;
      message?: string;
      url?: string;
      readUrl?: string;
      seriesUrl?: string;
      coverImage?: string;
      tag?: string;
      buttonLabel?: string;
    };

    if (!body.title?.trim() || (!body.message?.trim() && !body.synopsis?.trim())) {
      return NextResponse.json(
        { ok: false, error: 'Title and message are required.' },
        { status: 400 }
      );
    }

    const normalizedTag = body.tag?.trim().toUpperCase() || '';
    const cardType =
      body.cardType ||
      body.type ||
      (normalizedTag === 'NEW SERIES'
        ? 'manga'
        : normalizedTag === 'NEW CHAPTER'
          ? 'chapter'
          : 'announcement');

    const slug = body.slug?.trim();
    const seriesUrl = body.seriesUrl?.trim()
      ? absoluteUrl(body.seriesUrl.trim())
      : slug
        ? absoluteUrl(`/manga/${encodeURIComponent(slug)}`)
        : body.url?.trim()
          ? absoluteUrl(body.url.trim())
          : undefined;
    const readUrl = body.readUrl?.trim()
      ? absoluteUrl(body.readUrl.trim())
      : body.url?.trim()
        ? absoluteUrl(body.url.trim())
        : seriesUrl;

    const result = await sendTelegramBroadcast({
      cardType,
      title: body.title.trim(),
      seriesTitle: body.seriesTitle?.trim() || body.title.trim(),
      titleBn: body.titleBn?.trim() || undefined,
      slug,
      genres: Array.isArray(body.genres) ? body.genres : undefined,
      status: body.status?.trim() || undefined,
      language: body.language?.trim() || undefined,
      synopsis: body.synopsis?.trim() || undefined,
      chapterNumber: body.chapterNumber,
      chapterTitle: body.chapterTitle?.trim() || undefined,
      pageCount: body.pageCount,
      message: body.message?.trim() || body.synopsis?.trim(),
      url: readUrl || seriesUrl,
      readUrl,
      seriesUrl,
      coverImage: body.coverImage?.trim() || undefined,
      tag: body.tag?.trim() || undefined,
      buttonLabel: body.buttonLabel?.trim() || undefined,
    });

    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: 502 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('[API /telegram/notify] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to process Telegram broadcast request.' },
      { status: 500 }
    );
  }
}
