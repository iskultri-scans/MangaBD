import type { ChapterPage } from '@/lib/firestore';

export const UPLOAD_CONCURRENCY = 2;
export const MAX_RETRIES = 2;
export const COMPRESS_THRESHOLD_BYTES = 3.5 * 1024 * 1024; // 3.5MB -> mandatory compress on client
export const SMART_COMPRESS_THRESHOLD_BYTES = 450 * 1024; // 450KB -> smart mobile-sharp WebP optimization
export const MOBILE_SHARP_MAX_WIDTH = 1080; // Downscale only if wider than 1080px
export const MOBILE_SHARP_WEBP_QUALITY = 0.8; // Crisp mobile WebP (~200-500KB typical)
export const SERVER_MAX_BYTES = 4 * 1024 * 1024; // 4MB server cap
export const WATERMARK_TIMEOUT_MS = 10_000; // 10s timeout for watermark + canvas.toBlob
export const PAGE_STUCK_TIMEOUT_MS = 180_000; // 180s stuck-guard per page (across retries)
export const ATTEMPT_FETCH_TIMEOUT_MS = 90_000; // 90s per-request fetch timeout (> 60s Vercel maxDuration)
export const TIMEOUT_RETRY_DELAY_MS = 3_000; // 3s cooldown before retry after timeout-abort
export const PACING_START_COUNT = 18; // Begin gentle spacing after 18 pages queued in a batch
export const PACING_DELAY_MS = 1_600; // Subtle spacing to stay comfortably under ~20 msg/min
export const RATE_LIMIT_PACING_MS = 2_600; // Slightly wider spacing once a 429 has been seen
export const MAX_RATE_LIMIT_WAITS = 4; // Dedicated 429 auto-waits per page (separate from maxRetries)
export const MIN_RATE_LIMIT_WAIT_SEC = 2;
export const MAX_RATE_LIMIT_WAIT_SEC = 60;
const MAX_CANVAS_DIMENSION = 8192;

export interface PreparedPageImage {
  file: File;
  watermarked: boolean;
  warning?: string;
}

export interface PageFailureInfo {
  pageNumber: number;
  filename: string;
  error: string;
}

export interface BatchUploadResult {
  uploadedPages: ChapterPage[];
  failedPages: PageFailureInfo[];
}

export function isUnsupportedCanvasFormat(file: File): boolean {
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return (
    /\.(heic|heif|svg)$/.test(name) ||
    type === 'image/heic' ||
    type === 'image/heif' ||
    type === 'image/svg+xml'
  );
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export async function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
  timeoutMs = WATERMARK_TIMEOUT_MS
): Promise<Blob | null> {
  const blobPromise = new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });

  return withTimeout(blobPromise, timeoutMs, `Canvas encoding (${mimeType}) timed out`);
}

export function stampMangaBDWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const fontSize = Math.max(14, Math.min(28, Math.round(width * 0.022)));
  const paddingX = Math.max(12, Math.round(fontSize * 0.8));
  const paddingY = Math.max(10, Math.round(fontSize * 0.65));

  ctx.save();
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'right';

  // Crisp subtle bottom-right attribution badge (legible on both dark & white panels)
  ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.14));
  ctx.strokeStyle = 'rgba(11, 11, 14, 0.34)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.strokeText('MangaBD', width - paddingX, height - paddingY);
  ctx.fillText('MangaBD', width - paddingX, height - paddingY);

  // Very faint diagonal mid-page watermark so cropping the corner still keeps subtle attribution
  const tileFontSize = Math.max(20, Math.min(44, Math.round(width * 0.042)));
  ctx.font = `700 ${tileFontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 6);
  ctx.fillStyle = 'rgba(140, 140, 148, 0.075)';
  ctx.fillText('MangaBD', 0, 0);
  ctx.restore();
}

function getSafeCanvasDimensions(width: number, height: number): { width: number; height: number } {
  let targetW = width;
  let targetH = height;

  // Smart mobile-sharp width cap: only downscale if wider than 1080px
  if (targetW > MOBILE_SHARP_MAX_WIDTH) {
    const widthScale = MOBILE_SHARP_MAX_WIDTH / targetW;
    targetW = MOBILE_SHARP_MAX_WIDTH;
    targetH = Math.max(1, Math.round(targetH * widthScale));
  }

  // Keep within browser max canvas backing store dimensions
  if (targetW > MAX_CANVAS_DIMENSION || targetH > MAX_CANVAS_DIMENSION) {
    const dimScale = Math.min(MAX_CANVAS_DIMENSION / targetW, MAX_CANVAS_DIMENSION / targetH);
    targetW = Math.max(1, Math.round(targetW * dimScale));
    targetH = Math.max(1, Math.round(targetH * dimScale));
  }

  return { width: targetW, height: targetH };
}

function flattenCanvasWhiteBackground(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

async function renderToCanvasAndEncode(
  file: File,
  withWatermark: boolean,
  timeoutMs: number
): Promise<File> {
  const bitmap = await withTimeout(
    createImageBitmap(file),
    timeoutMs,
    `Decoding "${file.name}" timed out`
  );

  const canvas = document.createElement('canvas');
  let scaledCanvas: HTMLCanvasElement | null = null;

  try {
    const dims = getSafeCanvasDimensions(bitmap.width, bitmap.height);
    canvas.width = dims.width;
    canvas.height = dims.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }

    ctx.drawImage(bitmap, 0, 0, dims.width, dims.height);
    bitmap.close();

    if (withWatermark) {
      stampMangaBDWatermark(ctx, canvas.width, canvas.height);
    }

    // Smart mobile-sharp WebP quality order (0.80 first for crisp ~200-500KB pages)
    const qualities =
      file.size <= COMPRESS_THRESHOLD_BYTES
        ? [MOBILE_SHARP_WEBP_QUALITY, 0.72, 0.62]
        : [MOBILE_SHARP_WEBP_QUALITY, 0.7, 0.58];
    const baseName = file.name.replace(/\.[^.]+$/, '');

    // 1) Try WebP (preserves alpha cleanly)
    for (const q of qualities) {
      const blob = await encodeCanvasBlob(canvas, 'image/webp', q, timeoutMs);
      if (blob && blob.size <= SERVER_MAX_BYTES) {
        return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
      }
    }

    // 2) Fallback to JPEG (flatten alpha onto white first so WebP/PNG alpha never turns black)
    flattenCanvasWhiteBackground(canvas, ctx);
    for (const q of qualities) {
      const blob = await encodeCanvasBlob(canvas, 'image/jpeg', q, timeoutMs);
      if (blob && blob.size <= SERVER_MAX_BYTES) {
        return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
      }
    }

    // 3) Final downscale fallback (0.75x) + JPEG if ultra-high resolution
    scaledCanvas = document.createElement('canvas');
    scaledCanvas.width = Math.max(1, Math.round(canvas.width * 0.75));
    scaledCanvas.height = Math.max(1, Math.round(canvas.height * 0.75));
    const scaledCtx = scaledCanvas.getContext('2d');
    if (scaledCtx) {
      scaledCtx.fillStyle = '#FFFFFF';
      scaledCtx.fillRect(0, 0, scaledCanvas.width, scaledCanvas.height);
      scaledCtx.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height);
      for (const q of [0.82, 0.68]) {
        const blob = await encodeCanvasBlob(scaledCanvas, 'image/jpeg', q, timeoutMs);
        if (blob && blob.size <= SERVER_MAX_BYTES) {
          return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
        }
      }
    }

    throw new Error(`"${file.name}" could not be compressed under 4MB.`);
  } finally {
    try {
      bitmap.close();
    } catch {
      // already closed
    }
    canvas.width = 0;
    canvas.height = 0;
    if (scaledCanvas) {
      scaledCanvas.width = 0;
      scaledCanvas.height = 0;
    }
  }
}

export async function compressImageWithoutWatermark(
  file: File,
  timeoutMs = WATERMARK_TIMEOUT_MS
): Promise<File> {
  if (file.size <= SMART_COMPRESS_THRESHOLD_BYTES) {
    return file;
  }
  if (isUnsupportedCanvasFormat(file)) {
    if (file.size <= SERVER_MAX_BYTES) return file;
    throw new Error(`"${file.name}" uses an unsupported format above 4MB.`);
  }
  try {
    const compressed = await renderToCanvasAndEncode(file, false, timeoutMs);
    // Keep smaller of compressed vs original when original is already under server cap
    if (file.size <= SERVER_MAX_BYTES && compressed.size >= file.size) {
      return file;
    }
    return compressed;
  } catch (err) {
    if (file.size <= SERVER_MAX_BYTES) {
      console.warn(
        `[ChapterUpload] Smart compression failed for "${file.name}", falling back to original:`,
        err instanceof Error ? err.message : String(err)
      );
      return file;
    }
    throw err;
  }
}

/**
 * Prepares a chapter page image for upload:
 * - When watermark is enabled: tries Canvas watermark + encode inside a 10s timeout.
 * - On any error, unsupported format (HEIC/SVG), or 10s timeout: logs a warning and
 *   silently falls back to the original (or non-watermarked compressed) image so batches never hang.
 */
export async function preparePageImageForUpload(
  file: File,
  options: {
    watermarkEnabled: boolean;
    watermarkTimeoutMs?: number;
  }
): Promise<PreparedPageImage> {
  const timeoutMs = options.watermarkTimeoutMs ?? WATERMARK_TIMEOUT_MS;

  if (!options.watermarkEnabled) {
    const prepared = await compressImageWithoutWatermark(file, timeoutMs);
    return { file: prepared, watermarked: false };
  }

  if (isUnsupportedCanvasFormat(file)) {
    console.warn(`[ChapterUpload] Skipping watermark for unsupported format: ${file.name}`);
    if (file.size <= SERVER_MAX_BYTES) {
      return {
        file,
        watermarked: false,
        warning: 'Unsupported format for watermark; uploaded original.',
      };
    }
    throw new Error(`"${file.name}" uses an unsupported format (${file.type || 'HEIC'}) over 4MB.`);
  }

  try {
    const watermarkedFile = await withTimeout(
      renderToCanvasAndEncode(file, true, timeoutMs),
      timeoutMs,
      `Watermark timed out after ${Math.round(timeoutMs / 1000)}s`
    );
    return { file: watermarkedFile, watermarked: true };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(
      `[ChapterUpload] Watermark failed/timed out for "${file.name}", falling back without watermark:`,
      reason
    );

    const fallbackFile = await compressImageWithoutWatermark(file, timeoutMs);
    return {
      file: fallbackFile,
      watermarked: false,
      warning: `Watermark skipped (${reason}); uploaded without watermark.`,
    };
  }
}

function sleepWithSignal(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.reject(
      signal.reason instanceof Error ? signal.reason : new Error('Aborted')
    );
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason instanceof Error ? signal.reason : new Error('Aborted'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export class RateLimitError extends Error {
  readonly retryAfterSeconds: number;

  constructor(message: string, retryAfterSeconds: number) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isRateLimitError(err: unknown): err is RateLimitError {
  return err instanceof RateLimitError;
}

export function isTimeoutError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (err.name === 'AbortError' || err.name === 'TimeoutError') return true;
  return /timed out|timeout|stuck-guard|aborted/i.test(err.message);
}

export function classifyUploadError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Upload failed');
  if (/^(timeout|HTTP \d{3}(?:\s*\([^)]+\))?|parse error|network error):/i.test(raw)) {
    return raw;
  }
  if (isTimeoutError(err)) {
    return `timeout: ${raw}`;
  }
  if (/Unexpected token|JSON|SyntaxError/i.test(raw)) {
    return `parse error: ${raw}`;
  }
  if (/Failed to fetch|NetworkError|ECONNRESET|ETIMEDOUT/i.test(raw)) {
    return `network error: ${raw}`;
  }
  return raw;
}

export async function runPageUploadBatch(params: {
  tasks: Array<{ file: File; pageNumber: number }>;
  uploadSingleAttempt: (
    task: { file: File; pageNumber: number },
    signal: AbortSignal
  ) => Promise<ChapterPage>;
  onPageSuccess?: (page: ChapterPage) => void;
  onPageFailure?: (failure: PageFailureInfo) => void;
  onStatusChange?: (status: string | null) => void;
  concurrency?: number;
  maxRetries?: number;
  maxRateLimitWaits?: number;
  pageTimeoutMs?: number;
  retryBaseDelayMs?: number;
  timeoutRetryDelayMs?: number;
}): Promise<BatchUploadResult> {
  const {
    tasks,
    uploadSingleAttempt,
    onPageSuccess,
    onPageFailure,
    onStatusChange,
    concurrency = UPLOAD_CONCURRENCY,
    maxRetries = MAX_RETRIES,
    maxRateLimitWaits = MAX_RATE_LIMIT_WAITS,
    pageTimeoutMs = PAGE_STUCK_TIMEOUT_MS,
    retryBaseDelayMs = 500,
    timeoutRetryDelayMs = TIMEOUT_RETRY_DELAY_MS,
  } = params;

  const uploadedPages: ChapterPage[] = [];
  const failedPages: PageFailureInfo[] = [];
  let cursor = 0;
  let dispatchedCount = 0;
  let rateLimitUntilMs = 0;
  let rateLimitSeen = false;
  let activeRateLimitWaiters = 0;
  let lastDispatchAtMs = 0;

  const updateRateLimitStatus = (waitSeconds?: number) => {
    if (!onStatusChange) return;
    if (waitSeconds !== undefined && waitSeconds > 0) {
      onStatusChange(`Telegram limit — waiting ${waitSeconds}s...`);
    } else if (activeRateLimitWaiters === 0) {
      onStatusChange(null);
    }
  };

  const reservePacingWaitMs = (): number => {
    const now = Date.now();
    const shouldPace = dispatchedCount >= PACING_START_COUNT || rateLimitSeen;
    if (!shouldPace) {
      lastDispatchAtMs = now;
      return 0;
    }
    const gapMs = rateLimitSeen ? RATE_LIMIT_PACING_MS : PACING_DELAY_MS;
    const earliestNextMs = lastDispatchAtMs + gapMs;
    const waitMs = Math.max(0, earliestNextMs - now);
    lastDispatchAtMs = now + waitMs;
    return waitMs;
  };

  const processOneTask = async (task: { file: File; pageNumber: number }): Promise<void> => {
    dispatchedCount += 1;

    const controller = new AbortController();
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    let remainingStuckMs = pageTimeoutMs;
    let activeStartMs: number | null = null;
    let rejectStuckGuard: ((reason: Error) => void) | null = null;

    const stuckGuardPromise = new Promise<never>((_, reject) => {
      rejectStuckGuard = reject;
    });

    const clearStuckTimer = () => {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
        timeoutHandle = undefined;
      }
    };

    const startStuckTimer = () => {
      if (controller.signal.aborted) return;
      clearStuckTimer();
      activeStartMs = Date.now();
      timeoutHandle = setTimeout(() => {
        const timeoutErr = new Error(
          `timeout: Stuck-guard timed out after ${Math.round(pageTimeoutMs / 1000)}s`
        );
        controller.abort(timeoutErr);
        rejectStuckGuard?.(timeoutErr);
      }, Math.max(1_000, remainingStuckMs));
    };

    const pauseStuckTimer = () => {
      if (activeStartMs !== null) {
        remainingStuckMs = Math.max(1_000, remainingStuckMs - (Date.now() - activeStartMs));
        activeStartMs = null;
      }
      clearStuckTimer();
    };

    // Sleep while keeping the 180s stuck-guard paused (used for 429 cooldown & pacing)
    const sleepPaused = async (waitMs: number, isRateLimit: boolean): Promise<void> => {
      if (waitMs <= 0) return;
      pauseStuckTimer();
      if (isRateLimit) {
        activeRateLimitWaiters += 1;
        updateRateLimitStatus(Math.max(1, Math.ceil(waitMs / 1000)));
      }
      try {
        await sleepWithSignal(waitMs, controller.signal);
      } finally {
        if (isRateLimit) {
          activeRateLimitWaiters = Math.max(0, activeRateLimitWaiters - 1);
          updateRateLimitStatus();
        }
        startStuckTimer();
      }
    };

    const executeWithRetries = async (): Promise<ChapterPage> => {
      let lastError = new Error(`Page ${task.pageNumber} upload failed`);
      let attempt = 0;
      let rateLimitWaits = 0;

      while (true) {
        if (controller.signal.aborted) {
          throw controller.signal.reason instanceof Error
            ? controller.signal.reason
            : new Error('timeout: Page upload aborted');
        }

        // Wait out any shared 429 cooldown triggered by another worker
        const sharedCooldownMs = Math.max(0, rateLimitUntilMs - Date.now());
        if (sharedCooldownMs > 0) {
          await sleepPaused(sharedCooldownMs, true);
        }

        // Apply gentle adaptive pacing on large chapters (18+ pages or after a 429)
        const pacingWaitMs = reservePacingWaitMs();
        if (pacingWaitMs > 0) {
          await sleepPaused(pacingWaitMs, false);
        }

        try {
          return await uploadSingleAttempt(task, controller.signal);
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));

          if (isRateLimitError(lastError) && rateLimitWaits < maxRateLimitWaits && !controller.signal.aborted) {
            rateLimitWaits += 1;
            rateLimitSeen = true;
            const waitSec = Math.min(
              MAX_RATE_LIMIT_WAIT_SEC,
              Math.max(MIN_RATE_LIMIT_WAIT_SEC, Math.ceil(lastError.retryAfterSeconds) + 1)
            );
            const waitMs = waitSec * 1000;
            rateLimitUntilMs = Math.max(rateLimitUntilMs, Date.now() + waitMs);
            await sleepPaused(waitMs, true);
            continue;
          }

          if (attempt < maxRetries && !controller.signal.aborted) {
            const delayMs = isTimeoutError(lastError)
              ? timeoutRetryDelayMs
              : retryBaseDelayMs * (attempt + 1);
            attempt += 1;
            await sleepWithSignal(delayMs, controller.signal);
            continue;
          }

          throw lastError;
        }
      }
    };

    try {
      startStuckTimer();
      const page = await Promise.race([executeWithRetries(), stuckGuardPromise]);
      uploadedPages.push(page);
      onPageSuccess?.(page);
    } catch (err) {
      const failure: PageFailureInfo = {
        pageNumber: task.pageNumber,
        filename: task.file.name,
        error: classifyUploadError(err),
      };
      failedPages.push(failure);
      onPageFailure?.(failure);
    } finally {
      clearStuckTimer();
    }
  };

  const worker = async () => {
    while (cursor < tasks.length) {
      const task = tasks[cursor++];
      await processOneTask(task);
    }
  };

  const workerCount = Math.min(Math.max(1, concurrency), tasks.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  onStatusChange?.(null);

  return { uploadedPages, failedPages };
}
