import { NextRequest, NextResponse } from 'next/server';
import { Timestamp } from 'firebase-admin/firestore';
import { authorizeAdminRequest } from '@/lib/server-auth';
import { getAdminFirestore } from '@/lib/firebase-admin';
import { absoluteUrl } from '@/lib/site-url';
import {
  isTelegramConfigured,
  sendTelegramBroadcast,
  sendTelegramMessageToChat,
  type TelegramBroadcastPayload,
} from '@/lib/telegram';

const DM_BATCH_SIZE = 20;
const DM_BATCH_DELAY_MS = 1000;
const BOOKMARK_CHECK_BATCH_SIZE = 25;

interface BroadcastRequestBody {
  type?: 'chapter' | 'manga' | 'announcement';
  mangaId?: string;
  title?: string;
  seriesTitle?: string;
  titleBn?: string;
  chapterNumber?: number | string;
  chapterTitle?: string;
  pageCount?: number;
  genres?: string[];
  slug?: string;
  status?: string;
  language?: string;
  synopsis?: string;
  message?: string;
  url?: string;
  readUrl?: string;
  seriesUrl?: string;
  coverImage?: string;
  tag?: string;
  buttonLabel?: string;
  sendToChannel?: boolean;
  sendDMs?: boolean;
}

interface MangaMetaSnapshot {
  title?: string;
  titleBn?: string;
  slug?: string;
  coverImage?: string;
  genres?: string[];
  status?: string;
  language?: string;
  description?: string;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseChapterNumber(body: BroadcastRequestBody): string | undefined {
  if (body.chapterNumber !== undefined && String(body.chapterNumber).trim() !== '') {
    return String(body.chapterNumber).trim();
  }
  const urlMatch = body.url?.match(/\/read\/[^/]+\/(\d+(?:\.\d+)?)/i);
  if (urlMatch?.[1]) return urlMatch[1];
  const textMatch = `${body.title || ''} ${body.message || ''}`.match(
    /(?:chapter|ch\.?)\s*#?\s*(\d+(?:\.\d+)?)/i
  );
  return textMatch?.[1];
}

function parsePageCount(body: BroadcastRequestBody): number | undefined {
  if (typeof body.pageCount === 'number' && Number.isFinite(body.pageCount) && body.pageCount > 0) {
    return Math.round(body.pageCount);
  }
  const match = body.message?.match(/(\d+)\s+pages?/i);
  if (!match?.[1]) return undefined;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export async function POST(request: NextRequest) {
  try {
    const isAdmin = await authorizeAdminRequest(request);
    if (!isAdmin) {
      return NextResponse.json({ ok: false, error: 'Unauthorized admin request' }, { status: 401 });
    }

    if (!isTelegramConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Telegram is not configured. Set TELEGRAM_BOT_TOKEN and TELEGRAM_MAIN_CHANNEL_ID in server environment variables.',
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as BroadcastRequestBody;
    const type =
      body.type === 'announcement'
        ? 'announcement'
        : body.type === 'manga'
          ? 'manga'
          : 'chapter';
    const sendToChannel = body.sendToChannel !== false;
    const sendDMs = body.sendDMs !== false;

    if (!body.title?.trim() || (!body.message?.trim() && !body.synopsis?.trim())) {
      return NextResponse.json(
        { ok: false, error: 'Title and message are required.' },
        { status: 400 }
      );
    }

    // Auto-enrich coverImage, titleBn, slug, and genres from Firestore when mangaId is provided
    let mangaMeta: MangaMetaSnapshot | null = null;
    if (body.mangaId && (type === 'chapter' || type === 'manga')) {
      try {
        const snap = await getAdminFirestore().collection('manga').doc(body.mangaId).get();
        if (snap.exists) {
          mangaMeta = (snap.data() || null) as MangaMetaSnapshot | null;
        }
      } catch (metaError) {
        console.warn('[API /telegram/broadcast] Failed to enrich manga metadata:', metaError);
      }
    }

    const resolvedSlug = body.slug?.trim() || mangaMeta?.slug?.trim() || undefined;
    const resolvedGenres =
      Array.isArray(body.genres) && body.genres.length > 0
        ? body.genres
        : Array.isArray(mangaMeta?.genres)
          ? mangaMeta.genres
          : undefined;
    const resolvedChapterNumber = type === 'chapter' ? parseChapterNumber(body) : undefined;
    const resolvedPageCount = type === 'chapter' ? parsePageCount(body) : undefined;
    const splitTitle = body.title.trim().split(/\s+[—–-]\s+/);
    const resolvedSeriesTitle =
      body.seriesTitle?.trim() ||
      mangaMeta?.title?.trim() ||
      (type === 'chapter' && splitTitle.length >= 2 ? splitTitle[0].trim() : body.title.trim());
    const resolvedChapterTitle =
      body.chapterTitle?.trim() ||
      (type === 'chapter' && splitTitle.length >= 2
        ? splitTitle.slice(1).join(' — ').trim()
        : undefined);

    const seriesUrl =
      body.seriesUrl?.trim()
        ? absoluteUrl(body.seriesUrl.trim())
        : resolvedSlug
          ? absoluteUrl(`/manga/${encodeURIComponent(resolvedSlug)}`)
          : undefined;
    const readUrl =
      body.readUrl?.trim()
        ? absoluteUrl(body.readUrl.trim())
        : resolvedSlug && resolvedChapterNumber
          ? absoluteUrl(
              `/read/${encodeURIComponent(resolvedSlug)}/${encodeURIComponent(resolvedChapterNumber)}`
            )
          : body.url?.trim()
            ? absoluteUrl(body.url.trim())
            : seriesUrl;

    const payload: TelegramBroadcastPayload = {
      cardType: type,
      title: body.title.trim(),
      seriesTitle: resolvedSeriesTitle,
      titleBn: body.titleBn?.trim() || mangaMeta?.titleBn?.trim() || undefined,
      message: body.message?.trim(),
      synopsis: body.synopsis?.trim() || mangaMeta?.description?.trim() || undefined,
      slug: resolvedSlug,
      chapterNumber: resolvedChapterNumber,
      chapterTitle: resolvedChapterTitle,
      pageCount: resolvedPageCount,
      genres: resolvedGenres,
      status: body.status?.trim() || mangaMeta?.status?.trim() || undefined,
      language: body.language?.trim() || mangaMeta?.language?.trim() || undefined,
      url: readUrl || seriesUrl || (body.url?.trim() ? absoluteUrl(body.url.trim()) : undefined),
      readUrl,
      seriesUrl,
      coverImage: body.coverImage?.trim() || mangaMeta?.coverImage?.trim() || undefined,
      tag: body.tag?.trim() || (type === 'chapter' ? 'New Chapter' : type === 'manga' ? 'New Series' : 'Announcement'),
      buttonLabel: body.buttonLabel?.trim() || (type === 'chapter' ? '📖 এখনই পড়ুন' : 'View on MangaBD'),
    };

    // 1. Post to Main Telegram Channel
    let channelSent = false;
    let channelError: string | undefined;
    if (sendToChannel) {
      const channelRes = await sendTelegramBroadcast(payload);
      channelSent = channelRes.ok;
      if (!channelRes.ok) channelError = channelRes.error;
    }

    // 2. Send Targeted DMs (Bookmark-filtered for chapters; all linked users for global announcements)
    let dmTargeted = 0;
    let dmSent = 0;
    let dmFailed = 0;

    if (sendDMs) {
      try {
        const db = getAdminFirestore();
        const usersSnap = await db
          .collection('users')
          .where('notificationsEnabled', '==', true)
          .get();

        const eligibleTargets: { uid: string; chatId: string }[] = [];
        const candidateDocs = usersSnap.docs.filter((userDoc) => {
          const data = userDoc.data();
          return Boolean(data.telegramChatId) && data.telegramBlocked !== true;
        });

        if (type === 'chapter' && body.mangaId) {
          // Only DM users who bookmarked this specific manga (chunked parallel reads)
          const targetMangaId = body.mangaId;
          for (let i = 0; i < candidateDocs.length; i += BOOKMARK_CHECK_BATCH_SIZE) {
            const chunk = candidateDocs.slice(i, i + BOOKMARK_CHECK_BATCH_SIZE);
            const bookmarkSnaps = await Promise.all(
              chunk.map((userDoc) =>
                userDoc.ref.collection('bookmarks').doc(targetMangaId).get()
              )
            );
            for (let j = 0; j < chunk.length; j += 1) {
              if (bookmarkSnaps[j]?.exists) {
                eligibleTargets.push({
                  uid: chunk[j].id,
                  chatId: String(chunk[j].data().telegramChatId),
                });
              }
            }
          }
        } else {
          for (const userDoc of candidateDocs) {
            eligibleTargets.push({
              uid: userDoc.id,
              chatId: String(userDoc.data().telegramChatId),
            });
          }
        }

        dmTargeted = eligibleTargets.length;

        // Send in rate-limited batches (~20 msg/sec, safely under Telegram's 30 msg/sec limit)
        for (let i = 0; i < eligibleTargets.length; i += DM_BATCH_SIZE) {
          const batch = eligibleTargets.slice(i, i + DM_BATCH_SIZE);

          await Promise.all(
            batch.map(async (target) => {
              const res = await sendTelegramMessageToChat(target.chatId, payload);
              if (res.ok) {
                dmSent += 1;
              } else {
                dmFailed += 1;
                if (res.blocked) {
                  await db
                    .collection('users')
                    .doc(target.uid)
                    .update({
                      telegramBlocked: true,
                      updatedAt: Timestamp.now(),
                    })
                    .catch(() => {});
                }
              }
            })
          );

          if (i + DM_BATCH_SIZE < eligibleTargets.length) {
            await sleep(DM_BATCH_DELAY_MS);
          }
        }

        // Record audit log in Firestore
        await db.collection('broadcastLogs').add({
          type,
          ...(body.mangaId ? { mangaId: body.mangaId } : {}),
          title: payload.title.slice(0, 200),
          channelSent,
          dmTargeted,
          dmSent,
          dmFailed,
          createdAt: Timestamp.now(),
        });
      } catch (dmError) {
        console.error('[API /telegram/broadcast] DM fan-out error:', dmError);
      }
    }

    return NextResponse.json({
      ok: channelSent || dmSent > 0 || (!sendToChannel && dmTargeted === 0),
      channelSent,
      ...(channelError ? { channelError } : {}),
      dmTargeted,
      dmSent,
      dmFailed,
    });
  } catch (error) {
    console.error('[API /telegram/broadcast] Error:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to process Telegram broadcast.' },
      { status: 500 }
    );
  }
}
