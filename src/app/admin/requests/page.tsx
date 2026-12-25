'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Clock, MessageSquare, Trash2, ThumbsUp } from 'lucide-react';
import {
  getAllRequests,
  updateRequest,
  deleteRequest,
  type MangaRequest,
} from '@/lib/firestore';
import { useToast } from '@/components/ui/Toast';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { DeleteConfirm } from '@/components/admin/DeleteConfirm';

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

type StatusFilter = 'all' | 'pending' | 'approved' | 'completed' | 'rejected';

export default function AdminRequestsPage() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<MangaRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [noteTarget, setNoteTarget] = useState<MangaRequest | null>(null);
  const [noteText, setNoteText] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MangaRequest | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchRequests();
  }, []);

  async function fetchRequests() {
    setLoading(true);
    try {
      const data = await getAllRequests();
      setRequests(data);
    } catch (error) {
      console.error('Error fetching requests:', error);
    } finally {
      setLoading(false);
    }
  }

  const filtered = statusFilter === 'all'
    ? requests
    : requests.filter((r) => r.status === statusFilter);

  const handleStatusChange = async (id: string, status: MangaRequest['status'], note?: string) => {
    setActionLoading(id);
    try {
      const updateData: Partial<MangaRequest> = { status };
      if (note) updateData.adminNote = note;
      await updateRequest(id, updateData);
      showToast(`Request ${status}!`, 'success');
      await fetchRequests();
      setNoteTarget(null);
      setNoteText('');
    } catch (error) {
      console.error('Error updating request:', error);
      showToast('Failed to update request', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteRequest(deleteTarget.id);
      showToast('Request deleted!', 'success');
      setDeleteTarget(null);
      await fetchRequests();
    } catch (error) {
      console.error('Error deleting request:', error);
      showToast('Failed to delete request', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const counts = {
    all: requests.length,
    pending: requests.filter((r) => r.status === 'pending').length,
    approved: requests.filter((r) => r.status === 'approved').length,
    completed: requests.filter((r) => r.status === 'completed').length,
    rejected: requests.filter((r) => r.status === 'rejected').length,
  };

  return (
    <div>
      <AdminHeader
        title="User Requests"
        subtitle="Review, approve, and manage community manga requests"
      />

      {/* Status Filter Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto no-scrollbar pb-1">
        {(['all', 'pending', 'approved', 'completed', 'rejected'] as StatusFilter[]).map((status) => {
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`min-h-[40px] px-4 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 border transition-colors ${
                active
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-transparent text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
              <span className="font-mono-num tabular-nums opacity-80">({counts[status]})</span>
            </button>
          );
        })}
      </div>

      {/* Requests List */}
      {loading ? (
        <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
          {[1, 2, 3].map((i) => (
            <div key={i} className="py-4">
              <div className="skeleton h-20 rounded-xl" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 border-y border-[var(--border-hairline)]">
          <MessageSquare size={32} className="mx-auto text-[var(--text-muted)] mb-3" />
          <p className="text-[var(--text-muted)] text-sm">No requests found for this filter.</p>
        </div>
      ) : (
        <div className="border-y border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
          {filtered.map((request) => {
            const status = statusConfig[request.status] || statusConfig.pending;
            const StatusIcon = status.icon;
            const isLoading = actionLoading === request.id;
            return (
              <div
                key={request.id}
                className="py-4 sm:py-5 hover:bg-[var(--bg-subtle)]/40 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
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
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mb-2.5 leading-relaxed">
                      {request.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-[var(--text-muted)]">
                      <span>by {request.requestedBy}</span>
                      <span className="inline-flex items-center gap-1 font-mono-num tabular-nums">
                        <ThumbsUp size={11} />
                        {request.upvotes}
                      </span>
                      {request.createdAt && (
                        <span className="font-mono-num tabular-nums">
                          {new Date(request.createdAt.seconds * 1000).toLocaleDateString('en-US', {
                            timeZone: 'UTC',
                          })}
                        </span>
                      )}
                      {request.adminNote && (
                        <span className="text-[var(--accent)] font-medium">Note: {request.adminNote}</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {request.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(request.id, 'approved')}
                          disabled={isLoading}
                          aria-label="Approve request"
                          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/[0.1] transition-colors disabled:opacity-50"
                          title="Approve"
                        >
                          <CheckCircle size={17} />
                        </button>
                        <button
                          type="button"
                          onClick={() => { setNoteTarget(request); setNoteText(''); }}
                          aria-label="Reject request with note"
                          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-red-700 dark:text-red-400 hover:bg-red-500/[0.1] transition-colors"
                          title="Reject with note"
                        >
                          <XCircle size={17} />
                        </button>
                      </>
                    )}
                    {request.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(request.id, 'completed')}
                        disabled={isLoading}
                        aria-label="Mark request complete"
                        className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-sky-700 dark:text-sky-400 hover:bg-sky-500/[0.1] transition-colors disabled:opacity-50"
                        title="Mark Complete"
                      >
                        <CheckCircle size={17} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(request)}
                      aria-label="Delete request"
                      className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/[0.08] transition-colors"
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Note Modal (for rejection) */}
      <AnimatePresence>
        {noteTarget && (
          <>
            <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]" onClick={() => setNoteTarget(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92%] max-w-md rounded-2xl overflow-hidden"
              style={{
                background: 'var(--glass-bg)',
                backdropFilter: 'blur(24px) saturate(140%)',
                WebkitBackdropFilter: 'blur(24px) saturate(140%)',
                border: '1px solid var(--border-strong)',
                boxShadow: 'var(--shadow-dock)',
              }}
            >
              <div
                className="px-6 py-4 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <h3 className="ink-display-crimson text-lg font-bold tracking-tight">
                  Reject Request — Add Note
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                  {noteTarget.mangaTitle}
                </p>
              </div>
              <div className="p-6">
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm outline-none border border-[var(--border-hairline)] bg-[var(--bg-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] mb-5 transition-colors"
                  placeholder="Optional rejection reason..."
                />
                <div className="flex gap-2.5 justify-end">
                  <button
                    type="button"
                    onClick={() => setNoteTarget(null)}
                    className="btn-tactile-secondary min-h-[42px] px-5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(noteTarget.id, 'rejected', noteText || undefined)}
                    className="btn-accent min-h-[42px] px-5 text-xs"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <DeleteConfirm
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={deleteTarget?.mangaTitle || ''}
        loading={deleting}
      />
    </div>
  );
}
