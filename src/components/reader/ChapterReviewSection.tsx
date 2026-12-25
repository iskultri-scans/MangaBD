'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Star, ThumbsUp, MessageSquare, Send, Loader2, LogIn, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export interface ChapterReview {
  id: string;
  mangaSlug: string;
  chapterNumber: number;
  uid: string;
  displayName: string;
  photoURL: string | null;
  rating: number; // 1 - 5
  text: string;
  helpfulCount: number;
  likedByMe: boolean;
  createdAt: string; // ISO string
}

export interface ReviewListResult {
  reviews: ChapterReview[];
  summary: {
    average: number;
    count: number;
  };
}

export interface SubmitReviewInput {
  mangaSlug: string;
  chapterNumber: number;
  rating: number;
  text: string;
  idToken: string;
}

export interface ChapterReviewAdapter {
  listReviews: (
    mangaSlug: string,
    chapterNumber: number,
    idToken?: string | null
  ) => Promise<ReviewListResult>;
  submitReview: (input: SubmitReviewInput) => Promise<ChapterReview>;
  toggleHelpful: (
    reviewId: string,
    idToken: string
  ) => Promise<{ id: string; likedByMe: boolean; helpfulCount: number }>;
  deleteReview: (reviewId: string, idToken: string) => Promise<void>;
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export const apiReviewAdapter: ChapterReviewAdapter = {
  async listReviews(mangaSlug, chapterNumber, idToken) {
    const url = `/api/comments?mangaSlug=${encodeURIComponent(mangaSlug)}&chapterNumber=${encodeURIComponent(String(chapterNumber))}`;
    const headers: HeadersInit = idToken ? { Authorization: `Bearer ${idToken}` } : {};
    const res = await fetch(url, { method: 'GET', headers, cache: 'no-store' });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : 'Failed to load reviews.');
    }
    const reviews = Array.isArray(data.reviews) ? (data.reviews as ChapterReview[]) : [];
    const rawSummary = data.summary as { average?: number; count?: number } | undefined;
    return {
      reviews,
      summary: {
        average: typeof rawSummary?.average === 'number' ? rawSummary.average : 0,
        count: typeof rawSummary?.count === 'number' ? rawSummary.count : reviews.length,
      },
    };
  },

  async submitReview(input) {
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.idToken}`,
      },
      body: JSON.stringify({
        mangaSlug: input.mangaSlug,
        chapterNumber: input.chapterNumber,
        rating: input.rating,
        text: input.text,
      }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.ok || !data.review) {
      throw new Error(typeof data.error === 'string' ? data.error : 'Failed to post review.');
    }
    return data.review as ChapterReview;
  },

  async toggleHelpful(reviewId, idToken) {
    const res = await fetch('/api/comments', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ id: reviewId }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : 'Could not update helpful vote.');
    }
    return {
      id: String(data.id || reviewId),
      likedByMe: Boolean(data.likedByMe),
      helpfulCount: typeof data.helpfulCount === 'number' ? data.helpfulCount : 0,
    };
  },

  async deleteReview(reviewId, idToken) {
    const res = await fetch(`/api/comments?id=${encodeURIComponent(reviewId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : 'Could not delete review.');
    }
  },
};

function formatRelativeDate(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

interface ChapterReviewSectionProps {
  mangaSlug: string;
  mangaTitle: string;
  chapterNumber: number;
  adapter?: ChapterReviewAdapter;
}

const MAX_COMMENT_LENGTH = 600;
const RATING_LABELS: Record<number, string> = {
  1: 'Needs work',
  2: 'Okay',
  3: 'Good read',
  4: 'Great chapter',
  5: 'Masterpiece',
};

export function ChapterReviewSection({
  mangaSlug,
  mangaTitle,
  chapterNumber,
  adapter = apiReviewAdapter,
}: ChapterReviewSectionProps) {
  const { user, isAdmin, loading: authLoading, signInWithGoogle } = useAuth();

  const [reviews, setReviews] = useState<ChapterReview[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [pendingHelpfulId, setPendingHelpfulId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const loadReviews = useCallback(async () => {
    setLoadingList(true);
    setLoadError(null);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const result = await adapter.listReviews(mangaSlug, chapterNumber, idToken);
      setReviews(result.reviews);
    } catch (err) {
      setReviews([]);
      setLoadError(err instanceof Error ? err.message : 'Unable to load reviews right now.');
    } finally {
      setLoadingList(false);
    }
  }, [adapter, mangaSlug, chapterNumber, user]);

  useEffect(() => {
    if (authLoading) return;
    loadReviews();
  }, [authLoading, loadReviews]);

  const summary = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      average: sum / reviews.length,
      count: reviews.length,
    };
  }, [reviews]);

  const activeStar = hoverRating || rating;

  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    setFeedback(null);
    try {
      await signInWithGoogle();
    } catch {
      setFeedback({ type: 'error', text: 'Sign-in was cancelled or failed. Please try again.' });
    } finally {
      setSigningIn(false);
    }
  }, [signInWithGoogle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!user) {
      setFeedback({ type: 'error', text: 'Please sign in with Google to post your review.' });
      return;
    }
    if (rating < 1 || rating > 5) {
      setFeedback({ type: 'error', text: 'Please select a star rating (1–5) first.' });
      return;
    }
    const trimmed = comment.trim();
    if (trimmed.length < 2) {
      setFeedback({ type: 'error', text: 'Please write a short comment about this chapter.' });
      return;
    }

    setSubmitting(true);
    try {
      const idToken = await user.getIdToken();
      const created = await adapter.submitReview({
        mangaSlug,
        chapterNumber,
        rating,
        text: trimmed,
        idToken,
      });
      setReviews((prev) => [created, ...prev]);
      setRating(0);
      setComment('');
      setFeedback({ type: 'success', text: 'Thanks! Your review has been posted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not post your review right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleHelpful = async (reviewId: string) => {
    setFeedback(null);
    if (!user) {
      setFeedback({ type: 'error', text: 'Please sign in with Google to mark a review helpful.' });
      return;
    }
    setPendingHelpfulId(reviewId);
    try {
      const idToken = await user.getIdToken();
      const updated = await adapter.toggleHelpful(reviewId, idToken);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, likedByMe: updated.likedByMe, helpfulCount: updated.helpfulCount }
            : r
        )
      );
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update helpful vote.',
      });
    } finally {
      setPendingHelpfulId(null);
    }
  };

  const handleDelete = async (reviewId: string) => {
    if (!user) return;
    setFeedback(null);
    setDeletingId(reviewId);
    try {
      const idToken = await user.getIdToken();
      await adapter.deleteReview(reviewId, idToken);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: 'Review deleted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not delete review.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      id="chapter-reviews"
      data-reader-chrome="true"
      className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 text-white"
      aria-labelledby="chapter-reviews-heading"
    >
      {/* Header + Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#E11D48] mb-1.5 inline-flex items-center gap-1.5">
            <MessageSquare size={12} />
            Ch. {chapterNumber} Discussion
          </p>
          <h2
            id="chapter-reviews-heading"
            className="ink-display-crimson text-2xl sm:text-3xl font-bold tracking-tight"
          >
            Reader Reviews &amp; Comments
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Share what you thought about {mangaTitle} Ch. {chapterNumber}.
          </p>
        </div>

        {summary ? (
          <div className="flex items-center gap-3 shrink-0 px-4 py-2.5 rounded-full border border-white/[0.1] bg-white/[0.04]">
            <div className="flex items-center gap-0.5 text-[#E11D48]">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  size={13}
                  className={
                    n <= Math.round(summary.average)
                      ? 'fill-[#E11D48] text-[#E11D48]'
                      : 'text-zinc-600'
                  }
                />
              ))}
            </div>
            <span className="font-mono-num tabular-nums text-sm font-bold text-white">
              {summary.average.toFixed(1)}
            </span>
            <span className="text-xs text-zinc-400 font-mono-num tabular-nums">
              ({summary.count})
            </span>
          </div>
        ) : (
          <span className="text-xs text-zinc-500 font-medium">No ratings yet</span>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="py-6 border-b border-white/[0.08] space-y-4">
        {/* Star selector */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Rate this chapter">
            {[1, 2, 3, 4, 5].map((value) => {
              const filled = value <= activeStar;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`Rate ${value} out of 5 stars`}
                  onClick={() => setRating(value)}
                  onMouseEnter={() => setHoverRating(value)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-1.5 min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-full transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer"
                >
                  <Star
                    size={22}
                    strokeWidth={1.75}
                    className={
                      filled
                        ? 'fill-[#E11D48] text-[#E11D48] transition-colors'
                        : 'text-zinc-600 hover:text-zinc-400 transition-colors'
                    }
                  />
                </button>
              );
            })}
          </div>
          <span className="text-xs font-medium text-zinc-300 min-h-[18px]">
            {activeStar > 0 ? `${activeStar}/5 · ${RATING_LABELS[activeStar]}` : 'Tap a star to rate'}
          </span>
        </div>

        {/* Comment box */}
        <div className="space-y-2">
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, MAX_COMMENT_LENGTH))}
            rows={3}
            disabled={submitting}
            placeholder="এই চ্যাপ্টারটি কেমন লাগলো? Write your thoughts in English or বাংলা..."
            className="w-full px-4 py-3 rounded-2xl text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 bg-white/[0.04] border border-white/[0.1] outline-none focus:border-[#E11D48]/60 transition-colors resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono-num tabular-nums text-[11px] text-zinc-500">
              {comment.length} / {MAX_COMMENT_LENGTH}
            </span>

            {!authLoading && !user ? (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-full text-xs font-semibold border border-white/[0.14] bg-white/[0.07] hover:bg-white/[0.13] text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingIn ? (
                  <Loader2 size={14} className="animate-spin text-[#E11D48]" />
                ) : (
                  <LogIn size={14} className="text-[#E11D48]" />
                )}
                Sign in with Google to comment
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting || authLoading}
                className="btn-accent min-h-[42px] px-5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                Post Review
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <p
            className={`text-xs font-medium ${
              feedback.type === 'error' ? 'text-[#FB7185]' : 'text-emerald-400'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </form>

      {/* Comment list */}
      <div className="pt-2">
        {loadingList ? (
          <div className="py-10 flex items-center justify-center gap-2 text-zinc-400 text-xs">
            <Loader2 size={15} className="animate-spin text-[#E11D48]" />
            Loading comments...
          </div>
        ) : loadError ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-zinc-300">{loadError}</p>
            <button
              type="button"
              onClick={loadReviews}
              className="px-4 min-h-[36px] rounded-full text-xs font-medium border border-white/[0.12] bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : reviews.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-zinc-300">No reviews for this chapter yet.</p>
            <p className="text-xs text-zinc-500 mt-1">
              Be the first to rate and share a thought!
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.07]">
            {reviews.map((review) => {
              const initial = (review.displayName || 'R').trim().charAt(0).toUpperCase();
              const canDelete = Boolean(user && (user.uid === review.uid || isAdmin));
              const isConfirmingDelete = confirmDeleteId === review.id;
              const isDeleting = deletingId === review.id;
              const isHelpfulBusy = pendingHelpfulId === review.id;

              return (
                <li key={review.id} className="py-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {review.photoURL ? (
                        <img
                          src={review.photoURL}
                          alt={review.displayName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-white/[0.12] shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full border border-[#E11D48]/35 bg-[#E11D48]/[0.1] text-[#FB7185] text-xs font-bold flex items-center justify-center shrink-0">
                          {initial}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-zinc-100 truncate">
                          {review.displayName}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {formatRelativeDate(review.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      aria-label={`Rated ${review.rating} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          size={12}
                          className={
                            n <= review.rating
                              ? 'fill-[#E11D48] text-[#E11D48]'
                              : 'text-zinc-700'
                          }
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap break-words pl-[42px]">
                    {review.text}
                  </p>

                  <div className="pl-[42px] pt-0.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isHelpfulBusy}
                      onClick={() => handleToggleHelpful(review.id)}
                      className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-full text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-60 ${
                        review.likedByMe
                          ? 'border-[#E11D48]/40 bg-[#E11D48]/[0.12] text-[#FB7185]'
                          : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-100 hover:border-white/[0.18]'
                      }`}
                    >
                      {isHelpfulBusy ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <ThumbsUp size={12} className={review.likedByMe ? 'fill-current' : ''} />
                      )}
                      <span>Helpful</span>
                      {review.helpfulCount > 0 && (
                        <span className="font-mono-num tabular-nums">{review.helpfulCount}</span>
                      )}
                    </button>

                    {canDelete && !isConfirmingDelete && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(review.id)}
                        aria-label="Delete review"
                        className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-full text-[11px] font-medium text-zinc-500 hover:text-[#FB7185] hover:bg-[#E11D48]/[0.08] transition-colors cursor-pointer"
                      >
                        <Trash2 size={12} />
                        Delete
                      </button>
                    )}

                    {canDelete && isConfirmingDelete && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(review.id)}
                          className="inline-flex items-center gap-1 px-3 min-h-[30px] rounded-full text-[11px] font-semibold bg-[#E11D48] hover:bg-[#BE123C] text-white transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {isDeleting && <Loader2 size={11} className="animate-spin" />}
                          Confirm
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 min-h-[30px] rounded-full text-[11px] font-medium text-zinc-400 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
