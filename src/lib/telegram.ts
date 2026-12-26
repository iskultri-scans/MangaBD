// Server-side Telegram Bot API helper — never import this in client components.
import { SITE_URL, absoluteUrl } from './site-url';

export interface TelegramInlineButton {
  text: string;
  url: string;
}

export interface TelegramBroadcastPayload {
  title: string;
  message?: string;
  url?: string;
  coverImage?: string;
  tag?: string;
  buttonLabel?: string;
  cardType?: 'chapter' | 'manga' | 'announcement';
  seriesTitle?: string;
  titleBn?: string;
  chapterNumber?: number | string;
  chapterTitle?: string;
  pageCount?: number;
  genres?: string[];
  status?: string;
  language?: string;
  synopsis?: string;
  slug?: string;
  readUrl?: string;
  seriesUrl?: string;
  buttons?: TelegramInlineButton[][];
}

export interface TelegramBroadcastResult {
  ok: boolean;
  method?: 'sendPhoto' | 'sendMessage';
  messageId?: number;
  blocked?: boolean;
  error?: string;
}

export interface TelegramUploadResult {
  ok: boolean;
  fileId?: string;
  fileUniqueId?: string;
  fileSize?: number;
  mimeType?: string;
  messageId?: number;
  retryAfterSeconds?: number;
  error?: string;
}

export interface TelegramFileStreamResult {
  ok: boolean;
  stream?: ReadableStream<Uint8Array>;
  contentType?: string;
  contentLength?: string | null;
  etag?: string | null;
  lastModified?: string | null;
  status?: number;
  error?: string;
}

// ─── In-Memory TTL LRU Cache for Telegram file_id -> file_path ───────────────
// Telegram guarantees file_path is valid for ~1 hour; cache for 40 min safely.
const FILE_PATH_TTL_MS = 40 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2000;

interface CachedFilePath {
  filePath: string;
  expiresAt: number;
}

const globalForTelegram = globalThis as typeof globalThis & {
  __mangabdFilePathCache?: Map<string, CachedFilePath>;
};

const filePathCache =
  globalForTelegram.__mangabdFilePathCache ??
  (globalForTelegram.__mangabdFilePathCache = new Map<string, CachedFilePath>());

function getCachedFilePath(fileId: string): string | null {
  const entry = filePathCache.get(fileId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    filePathCache.delete(fileId);
    return null;
  }
  // Refresh insertion order for LRU behavior
  filePathCache.delete(fileId);
  filePathCache.set(fileId, entry);
  return entry.filePath;
}

function setCachedFilePath(fileId: string, filePath: string): void {
  if (filePathCache.has(fileId)) {
    filePathCache.delete(fileId);
  } else if (filePathCache.size >= MAX_CACHE_ENTRIES) {
    // Evict least-recently-used entry (Map preserves insertion order)
    const oldestKey = filePathCache.keys().next().value;
    if (oldestKey) filePathCache.delete(oldestKey);
  }
  filePathCache.set(fileId, {
    filePath,
    expiresAt: Date.now() + FILE_PATH_TTL_MS,
  });
}

// ─── Environment Helpers ─────────────────────────────────────────────────────

export function getTelegramBotToken(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
}

export function getTelegramMainChannelId(): string | null {
  return (
    process.env.TELEGRAM_MAIN_CHANNEL_ID?.trim() ||
    process.env.TELEGRAM_CHAT_ID?.trim() ||
    null
  );
}

export function getTelegramStorageChannelId(): string | null {
  return process.env.TELEGRAM_STORAGE_CHANNEL_ID?.trim() || null;
}

export function getTelegramBackupStorageChannelId(): string | null {
  return process.env.TELEGRAM_BACKUP_STORAGE_CHANNEL_ID?.trim() || null;
}

export function getTelegramBotUsername(): string | null {
  const raw = process.env.TELEGRAM_BOT_USERNAME?.trim();
  if (!raw) return null;
  return raw.replace(/^@/, '');
}

export function isTelegramConfigured(): boolean {
  return Boolean(getTelegramBotToken() && getTelegramMainChannelId());
}

export function isTelegramStorageConfigured(): boolean {
  return Boolean(getTelegramBotToken() && getTelegramStorageChannelId());
}

export function isTelegramBackupStorageConfigured(): boolean {
  return Boolean(getTelegramBotToken() && getTelegramBackupStorageChannelId());
}

// ─── Formatting Helpers ──────────────────────────────────────────────────────

export function escapeTelegramHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isPublicHttpsUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname !== 'localhost' &&
      parsed.hostname !== '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export function toPublicTelegramUrl(raw: string | undefined): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  if (/^(javascript|data|blob):/i.test(trimmed)) return undefined;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : absoluteUrl(trimmed);
  try {
    const parsed = new URL(candidate);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      if (!isPublicHttpsUrl(SITE_URL)) return undefined;
      return absoluteUrl(`${parsed.pathname}${parsed.search}${parsed.hash}`);
    }
    if (parsed.protocol !== 'https:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function toSafeHashtag(input: string | undefined): string | null {
  if (!input) return null;
  const cleaned = input
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .slice(0, 24);
  if (!cleaned || cleaned.length < 2) return null;
  return `#${cleaned}`;
}

function buildHashtags(seriesTitle?: string, genres?: string[]): string {
  const tags: string[] = ['#MangaBD'];
  const seen = new Set<string>(['#mangabd']);

  const add = (raw?: string) => {
    const tag = toSafeHashtag(raw);
    if (!tag) return;
    const key = tag.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    tags.push(tag);
  };

  add(seriesTitle);
  for (const genre of (genres || []).slice(0, 3)) {
    add(genre);
  }

  return tags.join(' ');
}

function truncatePlainText(text: string, maxChars: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (maxChars <= 0) return '';
  if (normalized.length <= maxChars) return normalized;
  const slice = normalized.slice(0, Math.max(0, maxChars - 1)).trimEnd();
  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = lastSpace > Math.floor(maxChars * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.replace(/[,.;:!?-]+$/, '')}…`;
}

function formatStatusLabel(status?: string): string | null {
  if (!status?.trim()) return null;
  const s = status.trim().toLowerCase();
  if (s === 'ongoing') return 'চলমান (Ongoing)';
  if (s === 'completed') return 'সমাপ্ত (Completed)';
  if (s === 'hiatus') return 'বিরতি (Hiatus)';
  return status.trim();
}

function formatLanguageLabel(language?: string): string | null {
  if (!language?.trim()) return null;
  const l = language.trim().toLowerCase();
  if (l === 'bn') return 'বাংলা';
  if (l === 'en') return 'English';
  return language.trim().toUpperCase();
}

function buildCardHtml(
  payload: TelegramBroadcastPayload,
  teaserLimit: number
): string {
  const cardType = payload.cardType ?? 'announcement';
  const genres = (payload.genres || [])
    .map((g) => g.trim())
    .filter(Boolean)
    .slice(0, 3);
  const seriesTitle = (payload.seriesTitle || payload.title).trim();
  const titleBn = payload.titleBn?.trim();
  const publicFallbackUrl =
    toPublicTelegramUrl(payload.readUrl) ||
    toPublicTelegramUrl(payload.seriesUrl) ||
    toPublicTelegramUrl(payload.url);

  if (cardType === 'chapter') {
    const header = '🔥 <b>নতুন চ্যাপ্টার রিলিজ!</b>';
    const titleLines = [`<b>${escapeTelegramHtml(seriesTitle)}</b>`];
    if (titleBn && titleBn.toLowerCase() !== seriesTitle.toLowerCase()) {
      titleLines.push(escapeTelegramHtml(titleBn));
    }

    const quoteLines: string[] = [];
    const chNum =
      payload.chapterNumber !== undefined && String(payload.chapterNumber).trim() !== ''
        ? String(payload.chapterNumber).trim()
        : null;
    const chTitle = payload.chapterTitle?.trim();

    if (chNum) {
      const suffix =
        chTitle && chTitle.toLowerCase() !== `chapter ${chNum}`.toLowerCase()
          ? ` — ${escapeTelegramHtml(chTitle)}`
          : '';
      quoteLines.push(`📖 <b>চ্যাপ্টার:</b> <b>Ch. ${escapeTelegramHtml(chNum)}</b>${suffix}`);
    } else if (chTitle) {
      quoteLines.push(`📖 <b>চ্যাপ্টার:</b> ${escapeTelegramHtml(chTitle)}`);
    }

    if (typeof payload.pageCount === 'number' && payload.pageCount > 0) {
      quoteLines.push(`📄 <b>পেজ:</b> ${payload.pageCount}`);
    }

    if (genres.length > 0) {
      quoteLines.push(`🏷 <b>জনরা:</b> ${genres.map(escapeTelegramHtml).join(', ')}`);
    }

    if (quoteLines.length === 0 && payload.message?.trim()) {
      quoteLines.push(escapeTelegramHtml(truncatePlainText(payload.message, teaserLimit)));
    }

    const parts = [header, '', titleLines.join('\n')];
    if (quoteLines.length > 0) {
      parts.push('', `<blockquote>${quoteLines.join('\n')}</blockquote>`);
    }
    if (!publicFallbackUrl && payload.url?.trim()) {
      parts.push('', `Link: ${escapeTelegramHtml(payload.url.trim())}`);
    }
    parts.push('', '<i>— MangaBD</i>', buildHashtags(seriesTitle, genres));
    return parts.join('\n');
  }

  if (cardType === 'manga') {
    const header = '✨ <b>নতুন সিরিজ যুক্ত হয়েছে!</b>';
    const titleLines = [`<b>${escapeTelegramHtml(seriesTitle)}</b>`];
    if (titleBn && titleBn.toLowerCase() !== seriesTitle.toLowerCase()) {
      titleLines.push(escapeTelegramHtml(titleBn));
    }

    const metaLines: string[] = [];
    const statusLabel = formatStatusLabel(payload.status);
    if (statusLabel) {
      metaLines.push(`📌 <b>স্ট্যাটাস:</b> ${escapeTelegramHtml(statusLabel)}`);
    }
    const langLabel = formatLanguageLabel(payload.language);
    if (langLabel) {
      metaLines.push(`🌐 <b>ভাষা:</b> ${escapeTelegramHtml(langLabel)}`);
    }
    if (genres.length > 0) {
      metaLines.push(`🏷 <b>জনরা:</b> ${genres.map(escapeTelegramHtml).join(', ')}`);
    }

    const rawTeaser = (payload.synopsis || payload.message || '').trim();
    const teaser =
      rawTeaser && teaserLimit > 0 ? truncatePlainText(rawTeaser, teaserLimit) : '';

    const quoteBlocks: string[] = [];
    if (metaLines.length > 0) quoteBlocks.push(metaLines.join('\n'));
    if (teaser) quoteBlocks.push(escapeTelegramHtml(teaser));

    const parts = [header, '', titleLines.join('\n')];
    if (quoteBlocks.length > 0) {
      parts.push('', `<blockquote>${quoteBlocks.join('\n\n')}</blockquote>`);
    }
    if (!publicFallbackUrl && payload.url?.trim()) {
      parts.push('', `Link: ${escapeTelegramHtml(payload.url.trim())}`);
    }
    parts.push('', '<i>— MangaBD</i>', buildHashtags(seriesTitle, genres));
    return parts.join('\n');
  }

  // Generic / announcement card
  const parts: string[] = [];
  if (payload.tag?.trim()) {
    parts.push(`<b>[${escapeTelegramHtml(payload.tag.trim().toUpperCase())}]</b>`);
  }
  parts.push(`<b>${escapeTelegramHtml(payload.title.trim())}</b>`);

  const rawBody = (payload.message || payload.synopsis || '').trim();
  if (rawBody && teaserLimit > 0) {
    parts.push('', `<blockquote>${escapeTelegramHtml(truncatePlainText(rawBody, teaserLimit))}</blockquote>`);
  }
  if (!publicFallbackUrl && payload.url?.trim()) {
    parts.push('', `Link: ${escapeTelegramHtml(payload.url.trim())}`);
  }
  parts.push('', '<i>— MangaBD</i>', '#MangaBD');
  return parts.join('\n');
}

export function formatTelegramHtml(
  payload: TelegramBroadcastPayload,
  maxLength = 4096
): string {
  const initialLimit =
    payload.cardType === 'manga'
      ? Math.min(240, maxLength)
      : maxLength <= 1024
        ? 600
        : 2800;

  let html = buildCardHtml(payload, initialLimit);
  if (html.length <= maxLength) return html;

  // Progressively trim teaser/synopsis safely before HTML escaping so tags stay valid
  for (const limit of [220, 160, 110, 70, 40, 0]) {
    html = buildCardHtml(payload, limit);
    if (html.length <= maxLength) return html;
  }

  return html;
}

export function buildTelegramReplyMarkup(
  payload: TelegramBroadcastPayload
): { inline_keyboard: TelegramInlineButton[][] } | undefined {
  if (payload.buttons && payload.buttons.length > 0) {
    const cleanRows = payload.buttons
      .map((row) =>
        row
          .map((btn) => {
            const safeUrl = toPublicTelegramUrl(btn.url);
            return safeUrl && btn.text.trim()
              ? { text: btn.text.trim(), url: safeUrl }
              : null;
          })
          .filter((b): b is TelegramInlineButton => b !== null)
      )
      .filter((row) => row.length > 0);
    return cleanRows.length > 0 ? { inline_keyboard: cleanRows } : undefined;
  }

  const cardType = payload.cardType ?? 'announcement';
  const readUrl = toPublicTelegramUrl(payload.readUrl || payload.url);
  const seriesUrl = toPublicTelegramUrl(payload.seriesUrl);

  if (cardType === 'chapter') {
    const rows: TelegramInlineButton[][] = [];
    if (readUrl) {
      rows.push([{ text: '📖 এখনই পড়ুন', url: readUrl }]);
    }
    if (seriesUrl && seriesUrl !== readUrl) {
      rows.push([{ text: '📚 সব চ্যাপ্টার', url: seriesUrl }]);
    }
    return rows.length > 0 ? { inline_keyboard: rows } : undefined;
  }

  if (cardType === 'manga') {
    const targetUrl = seriesUrl || readUrl;
    return targetUrl
      ? { inline_keyboard: [[{ text: '📚 বিস্তারিত দেখুন ও পড়ুন', url: targetUrl }]] }
      : undefined;
  }

  return readUrl
    ? {
        inline_keyboard: [
          [{ text: payload.buttonLabel?.trim() || 'Read on MangaBD', url: readUrl }],
        ],
      }
    : undefined;
}

const TELEGRAM_API_TIMEOUT_MS = 10_000;
const TELEGRAM_UPLOAD_TIMEOUT_MS = 45_000;
const TELEGRAM_STREAM_TIMEOUT_MS = 15_000;
const MAX_RETRY_AFTER_MS = 8_000;
const UPLOAD_MAX_RETRY_AFTER_SEC = 15;
const UPLOAD_ROUTE_BUDGET_MS = 52_000; // Stay safely under Vercel maxDuration = 60s

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractRetryAfterSeconds(
  res: Response,
  data?: TelegramJsonPayload | null
): number | undefined {
  const bodyVal = data?.parameters?.retry_after;
  if (typeof bodyVal === 'number' && Number.isFinite(bodyVal) && bodyVal > 0) {
    return Math.ceil(bodyVal);
  }
  const headerVal = res.headers.get('retry-after');
  if (headerVal) {
    const parsed = Number(headerVal);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.ceil(parsed);
    }
  }
  return undefined;
}

function getRetryDelayMs(
  res: Response,
  retryAfterSec?: number,
  options?: { maxRetryAfterMs?: number; retryBufferMs?: number }
): number | null {
  if (res.status !== 429 && retryAfterSec === undefined) return null;
  const maxMs = options?.maxRetryAfterMs ?? MAX_RETRY_AFTER_MS;
  const bufferMs = options?.retryBufferMs ?? 150;
  const headerVal = res.headers.get('retry-after');
  const parsedSec =
    typeof retryAfterSec === 'number' && Number.isFinite(retryAfterSec)
      ? retryAfterSec
      : headerVal
        ? Number(headerVal)
        : 1;
  if (!Number.isFinite(parsedSec) || parsedSec <= 0) return 1000;
  const delayMs = Math.ceil(parsedSec * 1000 + bufferMs);
  return delayMs <= maxMs ? delayMs : null;
}

interface TelegramJsonPayload {
  ok: boolean;
  error_code?: number;
  description?: string;
  parameters?: { retry_after?: number };
  result?: unknown;
}

async function fetchTelegramJsonWithRetry<T extends TelegramJsonPayload>(
  url: string,
  createInit: () => RequestInit,
  timeoutMs = TELEGRAM_API_TIMEOUT_MS,
  maxAttempts = 2,
  retryOptions?: {
    maxRetryAfterMs?: number;
    retryBufferMs?: number;
    deadlineMs?: number;
  }
): Promise<{ res: Response; data: T | null }> {
  let lastRes: Response | null = null;
  let lastData: T | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const remainingBudgetMs =
      retryOptions?.deadlineMs !== undefined
        ? retryOptions.deadlineMs - Date.now()
        : timeoutMs;
    const effectiveTimeoutMs = Math.max(3_000, Math.min(timeoutMs, remainingBudgetMs));

    const res = await fetch(url, {
      ...createInit(),
      signal: AbortSignal.timeout(effectiveTimeoutMs),
    });
    let data: T | null = null;
    try {
      data = (await res.json()) as T;
    } catch {
      data = null;
    }

    lastRes = res;
    lastData = data;

    const isRateLimited = res.status === 429 || data?.error_code === 429;
    if (isRateLimited && attempt < maxAttempts - 1) {
      const retryMs = getRetryDelayMs(res, data?.parameters?.retry_after, retryOptions);
      const fitsDeadline =
        retryMs !== null &&
        (retryOptions?.deadlineMs === undefined ||
          Date.now() + retryMs + 10_000 <= retryOptions.deadlineMs);
      if (retryMs !== null && fitsDeadline) {
        await sleep(retryMs);
        continue;
      }
    }

    return { res, data };
  }

  return { res: lastRes as Response, data: lastData };
}

// ─── Messaging & Broadcasting ────────────────────────────────────────────────

export async function sendTelegramMessageToChat(
  chatId: string | number,
  payload: TelegramBroadcastPayload
): Promise<TelegramBroadcastResult> {
  const token = getTelegramBotToken();
  if (!token) {
    return { ok: false, error: 'Missing TELEGRAM_BOT_TOKEN on server.' };
  }

  const baseUrl = `https://api.telegram.org/bot${token}`;
  const replyMarkup = buildTelegramReplyMarkup(payload);
  const coverUrl = toPublicTelegramUrl(payload.coverImage);
  const photoHtml = formatTelegramHtml(payload, 1024);

  if (coverUrl && photoHtml.length <= 1024) {
    try {
      const { res: photoRes, data: photoData } = await fetchTelegramJsonWithRetry<
        TelegramJsonPayload & { result?: { message_id?: number } }
      >(
        `${baseUrl}/sendPhoto`,
        () => ({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            photo: coverUrl,
            caption: photoHtml,
            parse_mode: 'HTML',
            ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
          }),
        }),
        TELEGRAM_API_TIMEOUT_MS
      );

      if (photoRes.ok && photoData?.ok) {
        return {
          ok: true,
          method: 'sendPhoto',
          messageId: photoData.result?.message_id,
        };
      }
      if (photoRes.status === 403 || photoData?.error_code === 403) {
        return {
          ok: false,
          blocked: true,
          error: photoData?.description || 'User blocked the bot',
        };
      }
      console.warn(
        '[Telegram] sendPhoto failed, falling back to sendMessage:',
        photoData?.description || `HTTP ${photoRes.status}`
      );
    } catch (err) {
      console.warn('[Telegram] sendPhoto error, falling back to sendMessage:', err);
    }
  }

  const msgHtml = formatTelegramHtml(payload, 4096);
  try {
    const { res: msgRes, data: msgData } = await fetchTelegramJsonWithRetry<
      TelegramJsonPayload & { result?: { message_id?: number } }
    >(
      `${baseUrl}/sendMessage`,
      () => ({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: msgHtml,
          parse_mode: 'HTML',
          disable_web_page_preview: false,
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        }),
      }),
      TELEGRAM_API_TIMEOUT_MS
    );

    if (!msgRes.ok || !msgData?.ok) {
      return {
        ok: false,
        blocked: msgRes.status === 403 || msgData?.error_code === 403,
        error: msgData?.description || `Telegram API error (${msgRes.status})`,
      };
    }

    return {
      ok: true,
      method: 'sendMessage',
      messageId: msgData.result?.message_id,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to reach Telegram API',
    };
  }
}

export async function sendTelegramBroadcast(
  payload: TelegramBroadcastPayload
): Promise<TelegramBroadcastResult> {
  const chatId = getTelegramMainChannelId();
  if (!chatId) {
    return {
      ok: false,
      error: 'Telegram Main Channel is not configured (missing TELEGRAM_MAIN_CHANNEL_ID or TELEGRAM_CHAT_ID).',
    };
  }
  return sendTelegramMessageToChat(chatId, payload);
}

export async function sendTelegramTextReply(
  chatId: string | number,
  text: string
): Promise<boolean> {
  const token = getTelegramBotToken();
  if (!token) return false;
  try {
    const { res, data } = await fetchTelegramJsonWithRetry(
      `https://api.telegram.org/bot${token}/sendMessage`,
      () => ({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      }),
      TELEGRAM_API_TIMEOUT_MS
    );
    return Boolean(res.ok && data?.ok);
  } catch {
    return false;
  }
}

// ─── Image CDN: Upload & Streaming Proxy ─────────────────────────────────────

interface TelegramMediaItem {
  file_id?: string;
  file_unique_id?: string;
  file_size?: number;
  mime_type?: string;
}

interface TelegramSendMessageResult {
  message_id?: number;
  document?: TelegramMediaItem;
  sticker?: TelegramMediaItem;
  animation?: TelegramMediaItem;
  photo?: TelegramMediaItem[];
  [key: string]: unknown;
}

function extractUploadedMedia(
  result: TelegramSendMessageResult | undefined
): (TelegramMediaItem & { file_id: string }) | null {
  if (!result) return null;

  // Check document first, then sticker (Telegram often classifies .webp as sticker),
  // animation (GIF/animated WebP), and finally largest photo size.
  const candidates: Array<TelegramMediaItem | undefined> = [
    result.document,
    result.sticker,
    result.animation,
    Array.isArray(result.photo) && result.photo.length > 0
      ? result.photo[result.photo.length - 1]
      : undefined,
  ];

  for (const item of candidates) {
    if (item?.file_id) {
      return { ...item, file_id: item.file_id };
    }
  }
  return null;
}

function formatTelegramUploadError(
  status: number,
  data: (TelegramJsonPayload & { result?: TelegramSendMessageResult }) | null
): string {
  if (data && data.ok === false) {
    const code = data.error_code ?? status;
    const desc = data.description?.trim();
    return desc ? `Telegram API error (${code}): ${desc}` : `Telegram upload failed (${code})`;
  }
  if (data?.description?.trim()) {
    const code = data.error_code ?? status;
    return `Telegram API error (${code}): ${data.description.trim()}`;
  }
  if (data?.ok && data.result) {
    const keys = Object.keys(data.result).join(', ') || 'none';
    return `Telegram returned ${status} without file_id (keys: ${keys})`;
  }
  return `Telegram upload failed (${status})`;
}

/**
 * Uploads an image as an uncompressed document to a Telegram Private Storage Channel
 * (defaults to `TELEGRAM_STORAGE_CHANNEL_ID`) and returns the permanent Telegram `file_id`.
 */
export async function uploadImageToTelegram(
  file: Blob,
  filename: string,
  caption?: string,
  targetChannelId?: string | null
): Promise<TelegramUploadResult> {
  const token = getTelegramBotToken();
  const storageChannelId = targetChannelId?.trim() || getTelegramStorageChannelId();

  if (!token || !storageChannelId) {
    return {
      ok: false,
      error: 'Telegram Storage CDN is not configured (missing TELEGRAM_BOT_TOKEN or TELEGRAM_STORAGE_CHANNEL_ID).',
    };
  }

  try {
    const buildFormData = () => {
      const formData = new FormData();
      formData.append('chat_id', storageChannelId);
      formData.append('document', file, filename);
      // Prevent Telegram from auto-converting .webp files into stickers or re-encoding images
      formData.append('disable_content_type_detection', 'true');
      formData.append('disable_notification', 'true');
      if (caption?.trim()) {
        formData.append('caption', caption.trim().slice(0, 1024));
      }
      return formData;
    };

    const deadlineMs = Date.now() + UPLOAD_ROUTE_BUDGET_MS;
    const { res, data } = await fetchTelegramJsonWithRetry<
      TelegramJsonPayload & { result?: TelegramSendMessageResult }
    >(
      `https://api.telegram.org/bot${token}/sendDocument`,
      () => ({
        method: 'POST',
        body: buildFormData(),
      }),
      TELEGRAM_UPLOAD_TIMEOUT_MS,
      2,
      {
        maxRetryAfterMs: UPLOAD_MAX_RETRY_AFTER_SEC * 1000 + 500,
        retryBufferMs: 500,
        deadlineMs,
      }
    );

    const media = res.ok && data?.ok ? extractUploadedMedia(data.result) : null;
    if (!res.ok || !data?.ok || !media) {
      const isRateLimited = res.status === 429 || data?.error_code === 429;
      const retryAfterSeconds = isRateLimited
        ? (extractRetryAfterSeconds(res, data) ?? 10)
        : undefined;
      return {
        ok: false,
        retryAfterSeconds,
        error: formatTelegramUploadError(res.status, data),
      };
    }

    return {
      ok: true,
      fileId: media.file_id,
      fileUniqueId: media.file_unique_id,
      fileSize: media.file_size,
      mimeType: media.mime_type || file.type || undefined,
      messageId: data.result?.message_id,
    };
  } catch (error) {
    const isTimeout =
      error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return {
      ok: false,
      error: isTimeout
        ? `Telegram upload timed out after ${Math.round(TELEGRAM_UPLOAD_TIMEOUT_MS / 1000)}s`
        : error instanceof Error
          ? error.message
          : 'Network error uploading to Telegram',
    };
  }
}

/**
 * Mirrors an uploaded page into `TELEGRAM_BACKUP_STORAGE_CHANNEL_ID` when configured.
 * Fast-copies by `primaryFileId` first (zero re-upload bandwidth), then falls back to
 * uploading the image blob if needed. Never throws — returns undefined on failure so
 * primary uploads stay completely resilient.
 */
export async function mirrorImageToTelegramBackup(
  primaryFileId: string,
  file: Blob,
  filename: string,
  caption?: string
): Promise<string | undefined> {
  const token = getTelegramBotToken();
  const backupChannelId = getTelegramBackupStorageChannelId();
  const primaryChannelId = getTelegramStorageChannelId();

  if (!token || !backupChannelId) return undefined;
  if (backupChannelId === primaryChannelId) {
    console.warn('[Telegram] Backup storage channel matches primary channel; skipping duplicate mirror.');
    return undefined;
  }

  // 1) Fast server-side copy by Telegram file_id (no binary re-upload)
  try {
    const { res, data } = await fetchTelegramJsonWithRetry<
      TelegramJsonPayload & { result?: TelegramSendMessageResult }
    >(
      `https://api.telegram.org/bot${token}/sendDocument`,
      () => ({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: backupChannelId,
          document: primaryFileId,
          disable_notification: true,
          ...(caption?.trim() ? { caption: caption.trim().slice(0, 1024) } : {}),
        }),
      }),
      TELEGRAM_API_TIMEOUT_MS
    );

    const copiedMedia = res.ok && data?.ok ? extractUploadedMedia(data.result) : null;
    if (copiedMedia?.file_id) {
      return copiedMedia.file_id;
    }
    if (!res.ok || !data?.ok) {
      const isRateLimited = res.status === 429 || data?.error_code === 429;
      if (isRateLimited) {
        const retrySec = extractRetryAfterSeconds(res, data);
        console.warn(
          `[Telegram] Backup mirror hit 429 rate limit${retrySec ? ` (retry after ${retrySec}s)` : ''}; keeping primary upload successful.`
        );
        return undefined;
      }
      console.warn(
        '[Telegram] Backup file_id mirror rejected, trying direct upload:',
        formatTelegramUploadError(res.status, data)
      );
    }
  } catch (err) {
    console.warn('[Telegram] Backup file_id mirror failed, trying direct upload:', err);
  }

  // 2) Fallback: direct blob upload to backup channel
  try {
    const fallbackRes = await uploadImageToTelegram(file, filename, caption, backupChannelId);
    if (fallbackRes.ok && fallbackRes.fileId) {
      return fallbackRes.fileId;
    }
    console.warn('[Telegram] Backup channel upload failed:', fallbackRes.error);
  } catch (err) {
    console.warn('[Telegram] Backup channel upload error:', err);
  }

  return undefined;
}

async function resolveTelegramFilePath(fileId: string, bypassCache = false): Promise<string | null> {
  if (!bypassCache) {
    const cached = getCachedFilePath(fileId);
    if (cached) return cached;
  }

  const token = getTelegramBotToken();
  if (!token) return null;

  const { res, data } = await fetchTelegramJsonWithRetry<
    TelegramJsonPayload & { result?: { file_path?: string } }
  >(
    `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
    () => ({ cache: 'no-store' }),
    TELEGRAM_API_TIMEOUT_MS
  );

  if (!res.ok) return null;

  const filePath = data?.result?.file_path;
  if (!data?.ok || !filePath) return null;

  setCachedFilePath(fileId, filePath);
  return filePath;
}

function inferImageContentType(filePath: string, upstreamHeader: string | null): string {
  if (upstreamHeader && upstreamHeader.startsWith('image/')) {
    return upstreamHeader;
  }
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.avif')) return 'image/avif';
  return 'image/jpeg';
}

/**
 * Fetches a Telegram file as a ReadableStream using the 45-minute file_path TTL cache.
 * Automatically retries once if a cached file_path expired early.
 */
export async function fetchTelegramFileStream(fileId: string): Promise<TelegramFileStreamResult> {
  const token = getTelegramBotToken();
  if (!token) {
    return { ok: false, status: 503, error: 'Telegram Bot Token is not configured.' };
  }

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const filePath = await resolveTelegramFilePath(fileId, attempt === 1);
      if (!filePath) {
        return { ok: false, status: 404, error: 'Image not found on Telegram.' };
      }

      const fileRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`, {
        signal: AbortSignal.timeout(TELEGRAM_STREAM_TIMEOUT_MS),
      });
      if (fileRes.ok && fileRes.body) {
        return {
          ok: true,
          stream: fileRes.body,
          contentType: inferImageContentType(filePath, fileRes.headers.get('content-type')),
          contentLength: fileRes.headers.get('content-length'),
          etag: fileRes.headers.get('etag'),
          lastModified: fileRes.headers.get('last-modified'),
        };
      }

      // If Telegram returned 404 on cached path, invalidate cache and retry once
      if (fileRes.status === 404 && attempt === 0) {
        filePathCache.delete(fileId);
        continue;
      }

      return {
        ok: false,
        status: fileRes.status === 404 ? 404 : 502,
        error: `Failed to stream image from Telegram (${fileRes.status})`,
      };
    }
  } catch (error) {
    const isTimeout =
      error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      error: isTimeout
        ? 'Telegram image upstream timed out.'
        : error instanceof Error
          ? error.message
          : 'Failed to reach Telegram image upstream.',
    };
  }

  return { ok: false, status: 502, error: 'Failed to resolve Telegram image stream.' };
}
