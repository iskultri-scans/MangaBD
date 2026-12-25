'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Clock, X, Calendar } from 'lucide-react';
import {
  getAllUpcomingReleases,
  addUpcomingRelease,
  deleteUpcomingRelease,
  type UpcomingRelease,
} from '@/lib/firestore';
import { useToast } from '@/components/ui/Toast';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { DeleteConfirm } from '@/components/admin/DeleteConfirm';
import { Timestamp } from 'firebase/firestore';

const defaultForm = {
  title: '',
  titleBn: '',
  mangaId: '',
  mangaSlug: '',
  coverImage: '',
  releaseDate: '',
  description: '',
};

export default function AdminUpcomingPage() {
  const { showToast } = useToast();
  const [releases, setReleases] = useState<UpcomingRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UpcomingRelease | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchReleases();
  }, []);

  async function fetchReleases() {
    setLoading(true);
    try {
      const data = await getAllUpcomingReleases();
      setReleases(data);
    } catch (error) {
      console.error('Error fetching upcoming releases:', error);
    } finally {
      setLoading(false);
    }
  }

  const resetForm = () => {
    setForm(defaultForm);
    setShowForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.releaseDate) return;
    setSubmitting(true);
    try {
      await addUpcomingRelease({
        title: form.title,
        titleBn: form.titleBn || undefined,
        mangaId: form.mangaId || undefined,
        mangaSlug: form.mangaSlug || undefined,
        coverImage: form.coverImage || undefined,
        releaseDate: Timestamp.fromDate(new Date(form.releaseDate)),
        description: form.description || undefined,
        createdAt: Timestamp.now(),
      });
      showToast('Upcoming release added!', 'success');
      resetForm();
      await fetchReleases();
    } catch (error) {
      console.error('Error adding upcoming release:', error);
      showToast('Failed to add upcoming release', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteUpcomingRelease(deleteTarget.id);
      showToast('Release deleted!', 'success');
      setDeleteTarget(null);
      await fetchReleases();
    } catch (error) {
      console.error('Error deleting release:', error);
      showToast('Failed to delete release', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm outline-none border border-[var(--border-hairline)] bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] transition-colors';

  return (
    <div>
      <AdminHeader
        title="Upcoming Releases"
        subtitle="Schedule and manage upcoming chapter and series releases"
        actions={
          <button
            type="button"
            onClick={() => { resetForm(); setShowForm(!showForm); }}
            className="btn-accent inline-flex items-center justify-center gap-2 min-h-[42px] px-5 text-sm whitespace-nowrap"
          >
            {showForm ? <X size={15} /> : <Plus size={15} />}
            {showForm ? 'Cancel' : 'Add Release'}
          </button>
        }
      />

      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-8"
          >
            <form
              onSubmit={handleSubmit}
              className="border-y border-[var(--border-hairline)] py-6 space-y-4"
            >
              <h3 className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">
                New Upcoming Release
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Title (EN) *</label>
                  <input
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    required
                    className={inputClass}
                    placeholder="e.g. Solo Leveling Chapter 200"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Alternate Title (Optional)</label>
                  <input
                    value={form.titleBn}
                    onChange={(e) => setForm((p) => ({ ...p, titleBn: e.target.value }))}
                    className={inputClass}
                    placeholder="Optional alternate title"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Release Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    value={form.releaseDate}
                    onChange={(e) => setForm((p) => ({ ...p, releaseDate: e.target.value }))}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Cover Image URL</label>
                  <input
                    value={form.coverImage}
                    onChange={(e) => setForm((p) => ({ ...p, coverImage: e.target.value }))}
                    className={inputClass}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Manga Slug (for link)</label>
                  <input
                    value={form.mangaSlug}
                    onChange={(e) => setForm((p) => ({ ...p, mangaSlug: e.target.value }))}
                    className={inputClass}
                    placeholder="e.g. solo-leveling"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Manga ID (optional)</label>
                  <input
                    value={form.mangaId}
                    onChange={(e) => setForm((p) => ({ ...p, mangaId: e.target.value }))}
                    className={inputClass}
                    placeholder="Firestore document ID"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  rows={3}
                  className={inputClass}
                  placeholder="Brief description of this release..."
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-accent min-h-[44px] px-6 text-sm disabled:opacity-50"
                >
                  {submitting ? 'Adding...' : 'Add Release'}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="btn-tactile-secondary min-h-[44px] px-5 text-sm"
                >
                  Cancel
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Releases List */}
      {loading ? (
        <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
          {[1, 2, 3].map((i) => (
            <div key={i} className="py-3.5">
              <div className="skeleton h-12 rounded-xl" />
            </div>
          ))}
        </div>
      ) : releases.length === 0 ? (
        <div className="text-center py-14 border-y border-[var(--border-hairline)]">
          <Calendar size={32} className="mx-auto text-[var(--text-muted)] mb-3" />
          <p className="text-[var(--text-muted)] text-sm">No upcoming releases. Add one above!</p>
        </div>
      ) : (
        <div className="border-y border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
          {releases.map((release) => {
            const isPast = release.releaseDate.toMillis() < Date.now();
            return (
              <div
                key={release.id}
                className={`flex items-center justify-between gap-3 py-4 transition-colors ${
                  isPast ? 'bg-red-500/[0.06] px-2 -mx-2' : 'hover:bg-[var(--bg-subtle)]/60'
                }`}
              >
                <div className="flex items-center gap-3.5 flex-1 min-w-0">
                  <span
                    className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center border ${
                      isPast
                        ? 'border-red-600/30 dark:border-red-500/30 bg-red-500/[0.08] text-red-700 dark:text-red-400'
                        : 'border-[var(--border-hairline)] text-[var(--accent)]'
                    }`}
                  >
                    <Clock size={15} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {release.title || release.titleBn}
                    </p>
                    <p className="font-mono-num tabular-nums text-xs text-[var(--text-muted)] mt-0.5">
                      {release.releaseDate.toDate().toLocaleString('en-US', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'UTC',
                      })}{' '}
                      UTC
                      {isPast && (
                        <span className="ml-2 font-sans font-semibold text-red-700 dark:text-red-400">
                          Past due
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(release)}
                    aria-label="Delete release"
                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/[0.08] transition-colors"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DeleteConfirm
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={deleteTarget?.title || ''}
        loading={deleting}
      />
    </div>
  );
}
