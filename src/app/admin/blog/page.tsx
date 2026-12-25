'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Edit3, Megaphone, X } from 'lucide-react';
import {
  getAllAnnouncements,
  addAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  type Announcement,
} from '@/lib/firestore';
import { useToast } from '@/components/ui/Toast';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { DeleteConfirm } from '@/components/admin/DeleteConfirm';
import { Timestamp } from 'firebase/firestore';

const typeOptions = [
  {
    value: 'announcement',
    label: 'Announcement',
    badgeClass: 'text-[var(--accent)]',
  },
  {
    value: 'upcoming',
    label: 'Upcoming',
    badgeClass: 'text-amber-800 dark:text-amber-300',
  },
  {
    value: 'update',
    label: 'New Release',
    badgeClass: 'text-emerald-800 dark:text-emerald-300',
  },
];

const defaultForm = {
  title: '',
  titleBn: '',
  content: '',
  contentBn: '',
  type: 'announcement' as string,
  mangaId: '',
  coverImage: '',
};

export default function AdminBlogPage() {
  const { showToast } = useToast();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(defaultForm);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  async function fetchAnnouncements() {
    setLoading(true);
    try {
      const data = await getAllAnnouncements();
      setAnnouncements(data);
    } catch (error) {
      console.error('Error fetching announcements:', error);
    } finally {
      setLoading(false);
    }
  }

  const resetForm = () => {
    setForm(defaultForm);
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (announcement: Announcement) => {
    setForm({
      title: announcement.title,
      titleBn: announcement.titleBn || '',
      content: announcement.content,
      contentBn: announcement.contentBn || '',
      type: announcement.type,
      mangaId: announcement.mangaId || '',
      coverImage: announcement.coverImage || '',
    });
    setEditingId(announcement.id);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) return;
    setSubmitting(true);
    try {
      const data = {
        title: form.title,
        titleBn: form.titleBn || undefined,
        content: form.content,
        contentBn: form.contentBn || undefined,
        type: form.type as Announcement['type'],
        mangaId: form.mangaId || undefined,
        coverImage: form.coverImage || undefined,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };

      if (editingId) {
        await updateAnnouncement(editingId, data);
        showToast('Announcement updated!', 'success');
      } else {
        await addAnnouncement(data);
        showToast('Announcement created!', 'success');
      }
      resetForm();
      await fetchAnnouncements();
    } catch (error) {
      console.error('Error saving announcement:', error);
      showToast('Failed to save announcement', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAnnouncement(deleteTarget.id);
      showToast('Announcement deleted!', 'success');
      setDeleteTarget(null);
      await fetchAnnouncements();
    } catch (error) {
      console.error('Error deleting announcement:', error);
      showToast('Failed to delete announcement', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm outline-none border border-[var(--border-hairline)] bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] transition-colors';

  return (
    <div>
      <AdminHeader
        title="Blog & Announcements"
        subtitle="Manage journal dispatches and site-wide announcements"
        actions={
          <button
            type="button"
            onClick={() => { resetForm(); setShowForm(!showForm); }}
            className="btn-accent inline-flex items-center justify-center gap-2 min-h-[42px] px-5 text-sm whitespace-nowrap"
          >
            {showForm ? <X size={15} /> : <Plus size={15} />}
            {showForm ? 'Cancel' : 'New Post'}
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
                {editingId ? 'Edit Post' : 'New Dispatch'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Title (EN) *</label>
                  <input
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    required
                    className={inputClass}
                    placeholder="Post title..."
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Title (Alternate / BN)</label>
                  <input
                    value={form.titleBn}
                    onChange={(e) => setForm((p) => ({ ...p, titleBn: e.target.value }))}
                    className={inputClass}
                    placeholder="Optional alternate title..."
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Content (EN) *</label>
                <textarea
                  value={form.content}
                  onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                  required
                  rows={4}
                  className={inputClass}
                  placeholder="Write your post content..."
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Content (Alternate / BN)</label>
                <textarea
                  value={form.contentBn}
                  onChange={(e) => setForm((p) => ({ ...p, contentBn: e.target.value }))}
                  rows={4}
                  className={inputClass}
                  placeholder="Optional alternate language content..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                    className={inputClass}
                  >
                    {typeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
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

              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1.5 block">Related Manga ID (optional)</label>
                <input
                  value={form.mangaId}
                  onChange={(e) => setForm((p) => ({ ...p, mangaId: e.target.value }))}
                  className={inputClass}
                  placeholder="Firestore manga document ID"
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-accent min-h-[44px] px-6 text-sm disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingId ? 'Update Post' : 'Create Post'}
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

      {/* Announcements List */}
      {loading ? (
        <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
          {[1, 2, 3].map((i) => (
            <div key={i} className="py-3.5">
              <div className="skeleton h-12 rounded-xl" />
            </div>
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <div className="text-center py-14 border-y border-[var(--border-hairline)]">
          <Megaphone size={32} className="mx-auto text-[var(--text-muted)] mb-3" />
          <p className="text-[var(--text-muted)] text-sm">No announcements yet. Create your first post!</p>
        </div>
      ) : (
        <div className="border-y border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
          {announcements.map((announcement) => {
            const typeOpt = typeOptions.find((t) => t.value === announcement.type) || typeOptions[0];
            return (
              <div
                key={announcement.id}
                className="flex items-center justify-between gap-3 py-4 hover:bg-[var(--bg-subtle)]/60 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 flex-1 min-w-0">
                  <span
                    className={`flex-shrink-0 text-[10px] font-semibold uppercase tracking-[0.14em] sm:w-28 ${typeOpt.badgeClass}`}
                  >
                    {typeOpt.label}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {announcement.title || announcement.titleBn}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                      {announcement.content.slice(0, 80)}...
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(announcement)}
                    aria-label="Edit post"
                    className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(announcement)}
                    aria-label="Delete post"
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
