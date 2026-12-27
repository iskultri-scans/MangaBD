/**
 * Local-first Reading History & Read/Unread Chapter Tracking
 * Zero Firestore reads — persisted entirely in browser localStorage.
 */

export const READING_HISTORY_STORAGE_KEY = 'mangabd-reading-history-v1';
export const READING_HISTORY_EVENT = 'mangabd:reading-history-updated';
const MAX_SERIES_COUNT = 100;
const MAX_READ_CHAPTERS_PER_SERIES = 2000;

export interface ReadingHistoryEntry {
  slug: string;
  title: string;
  banglaTitle?: string;
  coverImage: string;
  lastChapterNumber: number;
  lastChapterTitle?: string;
  /** 1-indexed page number */
  lastPage?: number;
  /** Scroll offset ratio within lastPage, clamped to 0..1 */
  lastPageOffsetRatio?: number;
  totalPages?: number;
  readChapters: number[];
  /** Unix timestamp in milliseconds */
  updatedAt: number;
}

export interface MarkChapterReadInput {
  slug: string;
  title: string;
  banglaTitle?: string;
  coverImage?: string;
  chapterNumber: number;
  chapterTitle?: string;
  totalPages?: number;
}

export interface SaveReadingProgressInput {
  slug: string;
  title: string;
  banglaTitle?: string;
  coverImage?: string;
  chapterNumber: number;
  chapterTitle?: string;
  /** 1-indexed page number */
  page: number;
  /** Scroll offset ratio within page, clamped to 0..1 */
  offsetRatio?: number;
  totalPages?: number;
}

type HistoryMap = Record<string, ReadingHistoryEntry>;

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function sanitizeCoverImage(url?: string): string {
  const trimmed = typeof url === 'string' ? url.trim() : '';
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

function normalizePositiveInt(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded >= 1 ? rounded : undefined;
}

function normalizeRatio(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 10000) / 10000;
}

function normalizeChapterNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return value;
}

function sanitizeReadChapters(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const item of raw) {
    const ch = normalizeChapterNumber(item);
    if (ch !== null) unique.add(ch);
  }
  const sorted = Array.from(unique).sort((a, b) => a - b);
  if (sorted.length > MAX_READ_CHAPTERS_PER_SERIES) {
    return sorted.slice(sorted.length - MAX_READ_CHAPTERS_PER_SERIES);
  }
  return sorted;
}

function sanitizeEntry(raw: unknown, fallbackSlug?: string): ReadingHistoryEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const slug = typeof obj.slug === 'string' && obj.slug.trim() ? obj.slug.trim() : fallbackSlug?.trim() || '';
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : '';
  const lastChapterNumber = normalizeChapterNumber(obj.lastChapterNumber);
  if (!slug || !title || lastChapterNumber === null) return null;

  const banglaTitle =
    typeof obj.banglaTitle === 'string' && obj.banglaTitle.trim() ? obj.banglaTitle.trim() : undefined;
  const coverImage = sanitizeCoverImage(typeof obj.coverImage === 'string' ? obj.coverImage : '');
  const lastChapterTitle =
    typeof obj.lastChapterTitle === 'string' && obj.lastChapterTitle.trim()
      ? obj.lastChapterTitle.trim()
      : undefined;
  const lastPage = normalizePositiveInt(obj.lastPage);
  const lastPageOffsetRatio = normalizeRatio(obj.lastPageOffsetRatio);
  const totalPages = normalizePositiveInt(obj.totalPages);
  const readChapters = sanitizeReadChapters(obj.readChapters);
  if (!readChapters.includes(lastChapterNumber)) {
    readChapters.push(lastChapterNumber);
    readChapters.sort((a, b) => a - b);
  }
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
      ? obj.updatedAt
      : Date.now();

  return {
    slug,
    title,
    ...(banglaTitle ? { banglaTitle } : {}),
    coverImage,
    lastChapterNumber,
    ...(lastChapterTitle ? { lastChapterTitle } : {}),
    ...(lastPage ? { lastPage } : {}),
    ...(lastPageOffsetRatio !== undefined ? { lastPageOffsetRatio } : {}),
    ...(totalPages ? { totalPages } : {}),
    readChapters,
    updatedAt,
  };
}

function readHistoryMap(): HistoryMap {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(READING_HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};

    const clean: HistoryMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const entry = sanitizeEntry(value, key);
      if (entry) {
        clean[entry.slug] = entry;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeHistoryMap(map: HistoryMap): void {
  if (!isBrowser()) return;
  try {
    const entries = Object.values(map)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_SERIES_COUNT);

    const capped: HistoryMap = {};
    for (const entry of entries) {
      capped[entry.slug] = entry;
    }

    window.localStorage.setItem(READING_HISTORY_STORAGE_KEY, JSON.stringify(capped));
    window.dispatchEvent(new CustomEvent(READING_HISTORY_EVENT));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function addChapterToSet(existing: number[], chapterNumber: number): number[] {
  const next = new Set(existing);
  next.add(chapterNumber);
  const sorted = Array.from(next).sort((a, b) => a - b);
  return sorted.length > MAX_READ_CHAPTERS_PER_SERIES
    ? sorted.slice(sorted.length - MAX_READ_CHAPTERS_PER_SERIES)
    : sorted;
}

/**
 * Marks a chapter as read and updates the series' most recent chapter entry.
 */
export function markChapterRead(input: MarkChapterReadInput): ReadingHistoryEntry | null {
  if (!isBrowser()) return null;
  const slug = input.slug?.trim();
  const title = input.title?.trim();
  const chapterNumber = normalizeChapterNumber(input.chapterNumber);
  if (!slug || !title || chapterNumber === null) return null;

  const map = readHistoryMap();
  const prev = map[slug];
  const isSameChapter = prev?.lastChapterNumber === chapterNumber;
  const nextCover = sanitizeCoverImage(input.coverImage) || prev?.coverImage || '';
  const nextBanglaTitle = input.banglaTitle?.trim() || prev?.banglaTitle;
  const nextChapterTitle =
    input.chapterTitle?.trim() || (isSameChapter ? prev?.lastChapterTitle : undefined);
  const nextTotalPages =
    normalizePositiveInt(input.totalPages) ?? (isSameChapter ? prev?.totalPages : undefined);
  const nextLastPage = isSameChapter ? prev?.lastPage : undefined;
  const nextLastPageOffsetRatio = isSameChapter ? prev?.lastPageOffsetRatio : undefined;

  const entry: ReadingHistoryEntry = {
    slug,
    title,
    ...(nextBanglaTitle ? { banglaTitle: nextBanglaTitle } : {}),
    coverImage: nextCover,
    lastChapterNumber: chapterNumber,
    ...(nextChapterTitle ? { lastChapterTitle: nextChapterTitle } : {}),
    ...(nextLastPage ? { lastPage: nextLastPage } : {}),
    ...(nextLastPageOffsetRatio !== undefined ? { lastPageOffsetRatio: nextLastPageOffsetRatio } : {}),
    ...(nextTotalPages ? { totalPages: nextTotalPages } : {}),
    readChapters: addChapterToSet(prev?.readChapters || [], chapterNumber),
    updatedAt: Date.now(),
  };

  map[slug] = entry;
  writeHistoryMap(map);
  return entry;
}

/**
 * Persists the reader's current chapter & page progress (called debounced on scroll).
 */
export function saveReadingProgress(input: SaveReadingProgressInput): ReadingHistoryEntry | null {
  if (!isBrowser()) return null;
  const slug = input.slug?.trim();
  const title = input.title?.trim();
  const chapterNumber = normalizeChapterNumber(input.chapterNumber);
  const page = normalizePositiveInt(input.page);
  if (!slug || !title || chapterNumber === null || !page) return null;

  const map = readHistoryMap();
  const prev = map[slug];
  const isSameChapter = prev?.lastChapterNumber === chapterNumber;
  const totalPages =
    normalizePositiveInt(input.totalPages) ?? (isSameChapter ? prev?.totalPages : undefined);
  const clampedPage = totalPages ? Math.min(page, totalPages) : page;
  const inputOffsetRatio = normalizeRatio(input.offsetRatio);
  const nextLastPageOffsetRatio =
    inputOffsetRatio !== undefined
      ? inputOffsetRatio
      : isSameChapter && prev?.lastPage === clampedPage
        ? prev?.lastPageOffsetRatio
        : undefined;
  const nextCover = sanitizeCoverImage(input.coverImage) || prev?.coverImage || '';
  const nextBanglaTitle = input.banglaTitle?.trim() || prev?.banglaTitle;
  const nextChapterTitle =
    input.chapterTitle?.trim() ||
    (prev?.lastChapterNumber === chapterNumber ? prev?.lastChapterTitle : undefined);

  const entry: ReadingHistoryEntry = {
    slug,
    title,
    ...(nextBanglaTitle ? { banglaTitle: nextBanglaTitle } : {}),
    coverImage: nextCover,
    lastChapterNumber: chapterNumber,
    ...(nextChapterTitle ? { lastChapterTitle: nextChapterTitle } : {}),
    lastPage: clampedPage,
    ...(nextLastPageOffsetRatio !== undefined ? { lastPageOffsetRatio: nextLastPageOffsetRatio } : {}),
    ...(totalPages ? { totalPages } : {}),
    readChapters: addChapterToSet(prev?.readChapters || [], chapterNumber),
    updatedAt: Date.now(),
  };

  map[slug] = entry;
  writeHistoryMap(map);
  return entry;
}

/**
 * Returns the reading history entry for a single manga slug, or null if none exists.
 */
export function getMangaHistory(slug: string): ReadingHistoryEntry | null {
  if (!isBrowser() || !slug?.trim()) return null;
  const map = readHistoryMap();
  return map[slug.trim()] || null;
}

/**
 * Returns most recently read series sorted descending by updatedAt.
 */
export function getContinueReadingList(limit = 12): ReadingHistoryEntry[] {
  if (!isBrowser()) return [];
  const safeLimit = Math.max(1, Math.min(MAX_SERIES_COUNT, Math.round(limit)));
  const map = readHistoryMap();
  return Object.values(map)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, safeLimit);
}

/**
 * Clears all saved local reading history.
 */
export function clearReadingHistory(): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(READING_HISTORY_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(READING_HISTORY_EVENT));
  } catch {
    // Ignore storage errors
  }
}
