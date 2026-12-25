'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { PublicLayout } from '@/components/layout/PublicLayout';
import {
  getAllGenres,
  addRequest,
  upvoteRequest,
  getAllRequests as fetchAllRequests,
  type Genre,
  type MangaRequest as MangaRequestType,
} from '@/lib/firestore';
import { ThumbsUp, MessageSquare, Send, CheckCircle, XCircle, Clock, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';

const statusConfig = {
  pending: {
    icon: Clock,
    label: 'Pending',
    badgeClass: 'text-amber-800 dark:text-amber-300 bg-amber-500/[0.1] border-amber-600/25 dark:border-amber-500/25',
  },
  approved: {
    icon: CheckCircle,
    label: 'Approved',
    badgeClass: 'text-emerald-800 dark:text-emerald-300 bg-emerald-500/[0.1] border-emerald-600/25 dark:border-emerald-500/25',
  },
  completed: {
    icon: CheckCircle,
    label: 'Completed',
    badgeClass: 'text-sky-800 dark:text-sky-300 bg-sky-500/[0.1] border-sky-600/25 dark:border-sky-500/25',
  },
  rejected: {
    icon: XCircle,
    label: 'Rejected',
    badgeClass: 'text-red-800 dark:text-red-300 bg-red-500/[0.1] border-red-600/25 dark:border-red-500/25',
  },
};

export default function RequestsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<MangaRequestType[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);
  const [formTitle, setFormTitle] = useState('');
  const [formTitleBn, setFormTitleBn] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formName, setFormName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'upvotes'>('upvotes');

  useEffect(() => {
    async function fetchData() {
      try {
        const [requestsData, genresData] = await Promise.all([
          fetchAllRequests(),
          getAllGenres(),
        ]);
        setRequests(requestsData);
        setGenres(genresData);
      } catch (error) {
        console.error('Error fetching requests:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const sortedRequests = [...requests].sort((a, b) => {
    if (sortBy === 'upvotes') return b.upvotes - a.upvotes;
    return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDescription.trim()) return;
    if (!user) {
      showToast('Please sign in with Google to submit a request.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await addRequest({
        mangaTitle: formTitle,
        ...(formTitleBn.trim() ? { mangaTitleBn: formTitleBn.trim() } : {}),
        description: formDescription,
        requestedBy: user.uid,
        status: 'pending',
        upvotes: 0,
        upvotedBy: [],
      });
      showToast('Request submitted successfully!', 'success');
      setFormTitle('');
      setFormTitleBn('');
      setFormDescription('');
      setFormName('');
      const data = await fetchAllRequests();
      setRequests(data);
    } catch (error) {
      console.error('Error submitting request:', error);
      showToast('Failed to submit request. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (request: MangaRequestType) => {
    if (!user) {
      showToast('Please sign in with Google to vote on requests.', 'warning');
      return;
    }
    try {
      await upvoteRequest(request.id, user.uid);
      const data = await fetchAllRequests();
      setRequests(data);
    } catch (error) {
      console.error('Error upvoting:', error);
    }
  };

  const genreSlugs = genres.map((g) => ({ name: g.name, slug: g.slug }));
  const inputClass =
    'w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm outline-none transition-colors border border-[var(--border-hairline)] bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]';

  return (
    <PublicLayout genres={genreSlugs}>
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="pb-6 mb-8 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Community Index
          </p>
          <h1 className="font-display ink-display-crimson text-3xl sm:text-5xl font-bold tracking-[-0.03em]">
            Manga Requests
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-2">
            Suggest a series to be added or updated on MangaBD and upvote community favorites.
          </p>
        </motion.header>

        {/* Request Form */}
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="pb-10 mb-10 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <h2 className="font-display ink-display-crimson text-lg sm:text-xl font-bold tracking-[-0.02em] mb-4 flex items-center gap-2">
            <MessageSquare size={18} className="text-[var(--accent)] shrink-0" />
            Submit New Request
          </h2>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">
                  Manga Title (EN) *
                </label>
                <input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                  className={inputClass}
                  placeholder="e.g. Solo Leveling"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">
                  Alternate / Local Title (Optional)
                </label>
                <input
                  value={formTitleBn}
                  onChange={(e) => setFormTitleBn(e.target.value)}
                  className={inputClass}
                  placeholder="Optional alternate title"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">
                Details / Notes *
              </label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                required
                rows={3}
                className={inputClass}
                placeholder="Share a link or note on why you want this series indexed..."
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">
                Your Name (Optional)
              </label>
              <input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className={inputClass}
                placeholder="Anonymous"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-accent min-h-[44px] px-6 inline-flex items-center gap-2 text-sm disabled:opacity-50"
            >
              <Send size={15} />
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </motion.form>

        {/* Sort Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="font-display ink-display-crimson text-xl sm:text-2xl font-bold tracking-[-0.025em]">
            All Requests <span className="font-mono-num text-sm font-normal text-[var(--text-muted)]">({requests.length})</span>
          </h2>
          <div className="flex gap-2">
            {[
              { id: 'upvotes' as const, label: 'Most Upvoted' },
              { id: 'newest' as const, label: 'Newest' },
            ].map((tab) => {
              const active = sortBy === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSortBy(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-transparent text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Requests List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-28 rounded-xl" />
            ))}
          </div>
        ) : sortedRequests.length === 0 ? (
          <div
            className="border-y text-center py-14 px-6"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <MessageSquare size={34} className="mx-auto text-[var(--text-muted)] mb-3" strokeWidth={1.6} />
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-1">
              No Requests Yet
            </h3>
            <p className="text-sm text-[var(--text-muted)]">
              Be the first reader to suggest a title above.
            </p>
          </div>
        ) : (
          <div
            className="border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {sortedRequests.map((request, index) => {
              const status = statusConfig[request.status] || statusConfig.pending;
              const StatusIcon = status.icon;
              return (
                <motion.div
                  key={request.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className="py-5 border-b last:border-b-0"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-start gap-4">
                    <button
                      type="button"
                      onClick={() => handleUpvote(request)}
                      className="flex flex-col items-center justify-center gap-1 min-w-[48px] min-h-[48px] px-3 py-2 rounded-full border border-[var(--border-hairline)] bg-transparent hover:border-[var(--accent)] hover:bg-[#E11D48]/[0.08] transition-colors shrink-0 cursor-pointer"
                    >
                      <ThumbsUp size={14} className="text-[var(--accent)]" />
                      <span className="font-mono-num tabular-nums text-xs font-bold text-[var(--text-primary)]">
                        {request.upvotes}
                      </span>
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="text-base font-semibold text-[var(--text-primary)] truncate">
                          {request.mangaTitle || request.mangaTitleBn}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap ${status.badgeClass}`}
                        >
                          <StatusIcon size={10} />
                          {status.label}
                        </span>
                      </div>
                      {request.mangaTitleBn && request.mangaTitle && (
                        <p className="text-xs text-[var(--text-muted)] mb-1">{request.mangaTitleBn}</p>
                      )}
                      <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-2.5 leading-relaxed">
                        {request.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                        <span>Requested by {request.requestedBy}</span>
                        {request.createdAt && (
                          <span className="font-mono-num">
                            {new Date(request.createdAt.seconds * 1000).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              timeZone: 'UTC',
                            })}
                          </span>
                        )}
                        {request.adminNote && (
                          <span className="text-[var(--accent)] flex items-center gap-1 font-medium">
                            <AlertCircle size={12} />
                            Admin: {request.adminNote}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
