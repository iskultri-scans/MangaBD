'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, Trash2, ExternalLink, BookOpen, Upload, Send, Layers, Loader2, RefreshCw, Shield, AlertTriangle } from 'lucide-react';
import {
  addChapter,
  deleteChapter,
  getChaptersByMangaId,
  type Chapter,
  type ChapterPage,
} from '@/lib/firestore';
import {
  ATTEMPT_FETCH_TIMEOUT_MS,
  MAX_RETRIES,
  PAGE_STUCK_TIMEOUT_MS,
  UPLOAD_CONCURRENCY,
  RateLimitError,
  preparePageImageForUpload,
  runPageUploadBatch,
  type PageFailureInfo,
  type PreparedPageImage,
} from '@/lib/chapter-upload';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { DeleteConfirm } from './DeleteConfirm';

interface ChapterManagerProps {
  mangaId: string;
  mangaTitle: string;
  mangaSlug?: string;
  defaultOpenAdd?: boolean;
}

export function ChapterManager({
  mangaId,
  mangaTitle,
  mangaSlug,
  defaultOpenAdd = false,
}: ChapterManagerProps) {
  const { user } = useAuth();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(defaultOpenAdd);
  const [newChapterNumber, setNewChapterNumber] = useState('');
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [newChapterLink, setNewChapterLink] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  // Resume map: pageNumber -> ChapterPage (persists across partial failures for seamless resume)
  const [uploadedPagesMap, setUploadedPagesMap] = useState<Record<number, ChapterPage>>({});
  const [notifyTelegram, setNotifyTelegram] = useState(true);
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const [uploadStatusNote, setUploadStatusNote] = useState<string | null>(null);
  const [failedPages, setFailedPages] = useState<PageFailureInfo[]>([]);
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Chapter | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [backupConfigured, setBackupConfigured] = useState<boolean | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    fetch('/api/telegram/upload', { method: 'GET', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { backupConfigured?: boolean } | null) => {
        if (active && data && typeof data.backupConfigured === 'boolean') {
          setBackupConfigured(data.backupConfigured);
        }
      })
      .catch(() => {
        if (active) setBackupConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchChapters = useCallback(async (prefillNextNumber = false) => {
    setLoading(true);
    try {
      const data = await getChaptersByMangaId(mangaId);
      setChapters(data);
      if (prefillNextNumber) {
        const nextNum =
          data.length > 0 ? Math.max(...data.map((c) => Number(c.chapterNumber) || 0)) + 1 : 1;
        setNewChapterNumber(String(nextNum));
      }
    } catch (error) {
      console.error('Error fetching chapters:', error);
    } finally {
      setLoading(false);
    }
  }, [mangaId]);

  useEffect(() => {
    setShowAddForm(defaultOpenAdd);
    setNewChapterNumber('');
    setNewChapterTitle('');
    setNewChapterLink('');
    setSelectedFiles([]);
    setUploadedPagesMap({});
    setFailedPages([]);
    setUploadProgress(null);
    setUploadStatusNote(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    fetchChapters(defaultOpenAdd);
  }, [mangaId, defaultOpenAdd, fetchChapters]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    setSelectedFiles(files);
    setUploadedPagesMap({});
    setFailedPages([]);
  };

  const handleAddChapter = async () => {
    if (!newChapterNumber) {
      showToast('Chapter number is required.', 'warning');
      return;
    }
    if (selectedFiles.length === 0 && !newChapterLink.trim()) {
      showToast('Upload chapter page images or provide an external read link.', 'warning');
      return;
    }

    setAdding(true);
    setFailedPages([]);
    setUploadStatusNote(null);
    try {
      const idToken = user ? await user.getIdToken() : null;
      if (!idToken) {
        throw new Error('Authentication required. Please sign in again.');
      }
      const authHeaders: Record<string, string> = {
        Authorization: `Bearer ${idToken}`,
      };

      const mergedMap: Record<number, ChapterPage> = { ...uploadedPagesMap };

      if (selectedFiles.length > 0) {
        // Queue only pages not yet uploaded (supports resume + partial-merge)
        const pendingTasks = selectedFiles
          .map((file, idx) => ({ file, pageNumber: idx + 1 }))
          .filter((item) => !mergedMap[item.pageNumber]);

        let completedCount = Object.keys(mergedMap).length;
        setUploadProgress({ current: completedCount, total: selectedFiles.length });

        const preparedCache = new Map<number, PreparedPageImage>();

        const batchResult = await runPageUploadBatch({
          tasks: pendingTasks,
          concurrency: UPLOAD_CONCURRENCY,
          maxRetries: MAX_RETRIES,
          pageTimeoutMs: PAGE_STUCK_TIMEOUT_MS,
          uploadSingleAttempt: async (task, pageSignal) => {
            let prepared = preparedCache.get(task.pageNumber);
            if (!prepared) {
              prepared = await preparePageImageForUpload(task.file, { watermarkEnabled });
              preparedCache.set(task.pageNumber, prepared);
            }

            const attemptController = new AbortController();
            const onPageAbort = () => attemptController.abort(pageSignal.reason);
            if (pageSignal.aborted) {
              attemptController.abort(pageSignal.reason);
            } else {
              pageSignal.addEventListener('abort', onPageAbort, { once: true });
            }
            const attemptTimer = setTimeout(
              () =>
                attemptController.abort(
                  new Error(
                    `timeout: Client upload timed out after ${Math.round(ATTEMPT_FETCH_TIMEOUT_MS / 1000)}s`
                  )
                ),
              ATTEMPT_FETCH_TIMEOUT_MS
            );

            try {
              const formData = new FormData();
              formData.append('startPage', String(task.pageNumber));
              formData.append('caption', `${mangaTitle} — Ch. ${newChapterNumber}`);
              formData.append('file', prepared.file);

              const uploadRes = await fetch('/api/telegram/upload', {
                method: 'POST',
                headers: authHeaders,
                body: formData,
                signal: attemptController.signal,
              });

              const rawBody = await uploadRes.text();
              let uploadData: {
                ok?: boolean;
                error?: string;
                retryAfterSeconds?: number;
                pages?: Array<{ fileId?: string; backupFileId?: string }>;
              } | null = null;
              let parseFailed = false;

              try {
                uploadData = rawBody ? JSON.parse(rawBody) : null;
              } catch {
                parseFailed = true;
              }

              if (!uploadRes.ok) {
                const statusLabel =
                  uploadRes.status === 504 ? `HTTP 504 (timeout)` : `HTTP ${uploadRes.status}`;
                const serverMsg =
                  uploadData?.error ||
                  (parseFailed && rawBody
                    ? `Non-JSON error response (${rawBody.slice(0, 100).replace(/\s+/g, ' ').trim()})`
                    : uploadRes.statusText || 'Server rejected upload');

                if (uploadRes.status === 429) {
                  const headerRetry = Number(uploadRes.headers.get('retry-after'));
                  const retryAfterSeconds =
                    typeof uploadData?.retryAfterSeconds === 'number' &&
                    Number.isFinite(uploadData.retryAfterSeconds) &&
                    uploadData.retryAfterSeconds > 0
                      ? uploadData.retryAfterSeconds
                      : Number.isFinite(headerRetry) && headerRetry > 0
                        ? headerRetry
                        : 10;
                  throw new RateLimitError(`${statusLabel}: ${serverMsg}`, retryAfterSeconds);
                }

                throw new Error(`${statusLabel}: ${serverMsg}`);
              }

              if (parseFailed || !uploadData) {
                throw new Error('parse error: Invalid JSON response from upload server');
              }

              if (!uploadData.ok || !uploadData.pages?.[0]?.fileId) {
                throw new Error(
                  `parse error: ${uploadData.error || 'Missing fileId in upload response'}`
                );
              }

              const backupFileId = uploadData.pages[0].backupFileId;
              return {
                pageNumber: task.pageNumber,
                fileId: uploadData.pages[0].fileId,
                ...(backupFileId ? { backupFileId } : {}),
              };
            } finally {
              clearTimeout(attemptTimer);
              pageSignal.removeEventListener('abort', onPageAbort);
            }
          },
          onPageSuccess: (page) => {
            mergedMap[page.pageNumber] = page;
            completedCount += 1;
            setUploadedPagesMap({ ...mergedMap });
            setUploadProgress({ current: completedCount, total: selectedFiles.length });
          },
          onPageFailure: (failure) => {
            setFailedPages((prev) =>
              [...prev.filter((item) => item.pageNumber !== failure.pageNumber), failure].sort(
                (a, b) => a.pageNumber - b.pageNumber
              )
            );
          },
          onStatusChange: (note) => {
            setUploadStatusNote(note);
          },
        });

        if (batchResult.failedPages.length > 0) {
          throw new Error(
            `${batchResult.failedPages.length} page(s) failed (${completedCount}/${selectedFiles.length} saved). Click Resume Upload to finish.`
          );
        }
      }

      const uploadedPages: ChapterPage[] = Object.values(mergedMap).sort(
        (a, b) => a.pageNumber - b.pageNumber
      );

      const chapterNum = parseInt(newChapterNumber, 10);
      const chapterTitle = newChapterTitle.trim() || `Chapter ${chapterNum}`;
      const internalReaderPath = mangaSlug
        ? `/read/${encodeURIComponent(mangaSlug)}/${chapterNum}`
        : `/manga/${mangaId}#chapter-${chapterNum}`;
      const effectiveReadLink =
        uploadedPages.length > 0
          ? newChapterLink.trim() || internalReaderPath
          : newChapterLink.trim() ||
            `${mangaSlug ? `/manga/${mangaSlug}` : `/manga/${mangaId}`}#chapter-${chapterNum}`;

      await addChapter(mangaId, {
        mangaId,
        title: chapterTitle,
        chapterNumber: chapterNum,
        readLink: effectiveReadLink,
        ...(uploadedPages.length > 0 ? { pages: uploadedPages } : {}),
      });

      if (notifyTelegram) {
        const chapterUrl = mangaSlug
          ? uploadedPages.length > 0
            ? `${window.location.origin}/read/${encodeURIComponent(mangaSlug)}/${chapterNum}`
            : `${window.location.origin}/manga/${mangaSlug}`
          : window.location.origin;

        const broadcastRes = await fetch('/api/telegram/broadcast', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify({
            type: 'chapter',
            mangaId,
            title: `${mangaTitle} — ${chapterTitle}`,
            message: `Chapter ${chapterNum} is now live on MangaBD!${
              uploadedPages.length > 0 ? ` (${uploadedPages.length} pages ready to read)` : ''
            }`,
            url: chapterUrl,
            tag: 'New Chapter',
            buttonLabel: 'Read Chapter Now',
          }),
        });

        if (broadcastRes.ok) {
          const bData = await broadcastRes.json();
          showToast(
            `Chapter added! Telegram sent (Channel: ${bData.channelSent ? 'Yes' : 'No'}, DMs: ${bData.dmSent || 0}).`,
            'success'
          );
        } else {
          showToast('Chapter added, but Telegram broadcast failed.', 'warning');
        }
      } else {
        showToast('Chapter added!', 'success');
      }

      setNewChapterNumber(String(chapterNum + 1));
      setNewChapterTitle('');
      setNewChapterLink('');
      setSelectedFiles([]);
      setUploadedPagesMap({});
      setFailedPages([]);
      setUploadProgress(null);
      setUploadStatusNote(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (!defaultOpenAdd) setShowAddForm(false);
      fetchChapters(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to add chapter', 'error');
    } finally {
      setUploadStatusNote(null);
      setAdding(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteChapter(mangaId, deleteTarget.id);
      showToast('Chapter deleted!', 'success');
      setDeleteTarget(null);
      fetchChapters(false);
    } catch {
      showToast('Failed to delete chapter', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm outline-none border border-[var(--border-hairline)] bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] transition-colors';

  const progressPct =
    uploadProgress && uploadProgress.total > 0
      ? Math.round((uploadProgress.current / uploadProgress.total) * 100)
      : 0;

  const hasPartialUpload =
    selectedFiles.length > 0 &&
    Object.keys(uploadedPagesMap).length > 0 &&
    Object.keys(uploadedPagesMap).length < selectedFiles.length;

  const suggestedNextChapter =
    chapters.length > 0 ? Math.max(...chapters.map((c) => Number(c.chapterNumber) || 0)) + 1 : 1;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h3 className="font-display text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)] flex items-center gap-2">
          <BookOpen size={17} className="text-[var(--accent)] shrink-0" />
          <span>Chapters</span>
          <span className="font-mono-num tabular-nums text-sm font-normal text-[var(--text-muted)]">
            {chapters.length}
          </span>
        </h3>
        <button
          type="button"
          onClick={() => {
            const nextOpen = !showAddForm;
            setShowAddForm(nextOpen);
            if (nextOpen && !newChapterNumber) {
              setNewChapterNumber(String(suggestedNextChapter));
            }
          }}
          className="btn-accent min-h-[42px] inline-flex items-center gap-1.5 text-xs py-2 px-4 cursor-pointer"
        >
          <Plus size={14} /> {showAddForm ? 'Hide Form' : 'Add Chapter'}
        </button>
      </div>

      {showAddForm && (
        <div
          className="py-5 px-0 sm:px-5 mb-6 space-y-4 border-y sm:border sm:rounded-2xl bg-transparent sm:bg-[var(--bg-secondary)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Chapter Number *
                </label>
                {!newChapterNumber && (
                  <button
                    type="button"
                    onClick={() => setNewChapterNumber(String(suggestedNextChapter))}
                    className="text-[11px] font-mono-num text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Suggest #{suggestedNextChapter}
                  </button>
                )}
              </div>
              <input
                type="number"
                value={newChapterNumber}
                onChange={(e) => setNewChapterNumber(e.target.value)}
                placeholder={String(suggestedNextChapter)}
                className={`${inputClass} font-mono-num tabular-nums`}
                min="1"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1.5 block">
                Chapter Title
              </label>
              <input
                type="text"
                value={newChapterTitle}
                onChange={(e) => setNewChapterTitle(e.target.value)}
                placeholder="Chapter Title (optional)"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="text-xs text-[var(--text-secondary)] flex items-start sm:items-center gap-1.5 leading-snug">
                <Upload size={13} className="text-[var(--accent)] shrink-0 mt-0.5 sm:mt-0" />
                <span>Chapter Pages (Telegram CDN — smart 1080px WebP 0.80 compression, 4MB server cap)</span>
              </label>
              {backupConfigured !== null && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${
                    backupConfigured
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      backupConfigured ? 'bg-emerald-500' : 'bg-[var(--text-muted)]'
                    }`}
                  />
                  Backup Channel: {backupConfigured ? 'Configured' : 'Not set'}
                </span>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleFileChange}
              disabled={adding}
              className="block w-full min-h-[48px] text-xs text-[var(--text-secondary)] file:mr-3 file:py-2.5 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#E11D48]/[0.1] file:text-[var(--accent)] hover:file:bg-[var(--accent)] hover:file:text-white file:transition-colors file:cursor-pointer cursor-pointer rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-secondary)] p-1.5"
            />
            {selectedFiles.length > 0 && (
              <p className="text-xs text-[var(--text-secondary)] mt-2 font-mono-num tabular-nums">
                {selectedFiles.length} {selectedFiles.length === 1 ? 'page' : 'pages'} selected
                {Object.keys(uploadedPagesMap).length > 0 &&
                  ` · ${Object.keys(uploadedPagesMap).length} uploaded`}
              </p>
            )}
          </div>

          {uploadProgress && (
            <div
              className="space-y-2 py-3.5 px-4 rounded-xl border bg-[var(--bg-primary)]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--text-primary)] font-medium">
                  Uploading pages (concurrency {UPLOAD_CONCURRENCY}, retry {MAX_RETRIES})...
                </span>
                <span className="font-mono-num tabular-nums text-[var(--accent)] font-semibold">
                  {uploadProgress.current} / {uploadProgress.total} ({progressPct}%)
                  {failedPages.length > 0 ? ` · ${failedPages.length} failed` : ''}
                </span>
              </div>
              <div
                className="w-full h-2.5 rounded-full overflow-hidden"
                style={{ background: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full bg-[var(--accent)] rounded-full transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {uploadStatusNote && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <Loader2 size={12} className="animate-spin shrink-0" />
                  <span>{uploadStatusNote}</span>
                </p>
              )}
              <p className="text-xs text-[var(--text-secondary)]">
                ছবি চ্যানেলে যেতে পারে, retry নিরাপদ। (Wait up to 90s/page on slow uploads.)
              </p>
            </div>
          )}

          {failedPages.length > 0 && (
            <div className="p-4 rounded-xl border border-red-600/30 dark:border-red-500/35 bg-red-500/[0.08] space-y-2">
              <p className="text-xs sm:text-sm font-semibold text-red-800 dark:text-red-300 flex items-center gap-1.5">
                <AlertTriangle size={14} className="shrink-0 text-red-700 dark:text-red-400" />
                <span>{failedPages.length} page(s) failed (remaining pages continued):</span>
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                ছবি চ্যানেলে যেতে পারে, retry নিরাপদ — Resume Upload চাপলে শুধু বাকি পেজগুলো আপলোড হবে।
              </p>
              <ul className="max-h-36 overflow-y-auto space-y-1.5 pt-1 text-xs text-red-900 dark:text-red-200 font-mono-num">
                {failedPages.map((fail) => (
                  <li
                    key={fail.pageNumber}
                    className="truncate border-b last:border-b-0 pb-1 border-red-600/15 dark:border-red-400/15"
                    title={`Page ${fail.pageNumber} (${fail.filename}): ${fail.error}`}
                  >
                    Page {fail.pageNumber} ({fail.filename}): {fail.error}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <label className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1.5 block">
              External Read Link {selectedFiles.length > 0 ? '(Optional fallback)' : '*'}
            </label>
            <input
              type="url"
              value={newChapterLink}
              onChange={(e) => setNewChapterLink(e.target.value)}
              placeholder="https://external-site.com/chapter/1"
              className={inputClass}
            />
          </div>

          <div
            className="divide-y border-y"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <label className="flex items-center gap-3 min-h-[46px] py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={watermarkEnabled}
                onChange={(e) => setWatermarkEnabled(e.target.checked)}
                disabled={adding}
                className="w-[18px] h-[18px] rounded accent-[var(--accent)] shrink-0"
              />
              <span className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--text-primary)]">
                <Shield size={14} className="text-[var(--accent)] shrink-0" />
                Stamp subtle &ldquo;MangaBD&rdquo; watermark on uploaded pages
              </span>
            </label>

            <label className="flex items-center gap-3 min-h-[46px] py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyTelegram}
                onChange={(e) => setNotifyTelegram(e.target.checked)}
                disabled={adding}
                className="w-[18px] h-[18px] rounded accent-[var(--accent)] shrink-0"
              />
              <span className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--text-primary)]">
                <Send size={14} className="text-[var(--accent)] shrink-0" />
                Notify Telegram Subscribers (Main Channel + Bookmarked Users)
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleAddChapter}
              disabled={adding}
              className="btn-accent min-h-[46px] flex-1 sm:flex-none text-sm py-2.5 px-6 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {adding ? (
                <Loader2 size={15} className="animate-spin" />
              ) : hasPartialUpload ? (
                <RefreshCw size={15} />
              ) : null}
              {adding ? 'Publishing...' : hasPartialUpload ? 'Resume Upload' : 'Publish Chapter'}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              disabled={adding}
              className="btn-tactile-secondary min-h-[46px] px-5 py-2.5 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-14 rounded-lg" />
          ))}
        </div>
      ) : chapters.length === 0 ? (
        <div
          className="text-center py-10 text-[var(--text-muted)] text-sm border-y"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          No chapters yet. Click &quot;Add Chapter&quot; to get started.
        </div>
      ) : (
        <div
          className="border-y divide-y divide-[var(--border-hairline)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {chapters.map((chapter) => (
            <div
              key={chapter.id}
              className="flex items-center justify-between gap-3 py-3.5 px-2 sm:px-3 min-h-[60px] hover:bg-[var(--bg-subtle)] transition-colors group"
            >
              <div className="flex items-center gap-3.5 flex-1 min-w-0">
                <span className="font-mono-num tabular-nums flex-shrink-0 w-10 text-sm font-bold text-[var(--accent)]">
                  {String(chapter.chapterNumber).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {chapter.title || `Chapter ${chapter.chapterNumber}`}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate flex items-center gap-1.5 mt-0.5">
                    {chapter.pages && chapter.pages.length > 0 ? (
                      <>
                        <Layers size={11} className="text-[var(--accent)] shrink-0" />
                        <span className="font-mono-num tabular-nums">{chapter.pages.length} Telegram CDN pages</span>
                      </>
                    ) : (
                      <span>{chapter.readLink}</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {chapter.pages && chapter.pages.length > 0 && mangaSlug ? (
                  <a
                    href={`/read/${encodeURIComponent(mangaSlug)}/${chapter.chapterNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-subtle)] transition-colors"
                    title="Open internal reader"
                    aria-label="Open internal reader"
                  >
                    <ExternalLink size={15} />
                  </a>
                ) : chapter.readLink ? (
                  <a
                    href={chapter.readLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                    aria-label="Open chapter link"
                  >
                    <ExternalLink size={15} />
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() => setDeleteTarget(chapter)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                  aria-label={`Delete chapter ${chapter.chapterNumber}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <DeleteConfirm
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={`Chapter ${deleteTarget?.chapterNumber}: ${deleteTarget?.title || ''}`}
        loading={deleting}
      />
    </div>
  );
}
