'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { StatsCards } from '@/components/admin/StatsCards';
import { getStats, type Manga } from '@/lib/firestore';
import { publishDemoCatalogToFirestore } from '@/lib/demo-seed';
import { useToast } from '@/components/ui/Toast';
import { PlusCircle, Tags, Database } from 'lucide-react';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [stats, setStats] = useState({ total: 0, en: 0, bn: 0, ongoing: 0, completed: 0, recent: [] as Manga[] });
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadStats = () => {
    setLoading(true);
    getStats()
      .then(setStats)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handlePublishDemo = async () => {
    setSeeding(true);
    try {
      const result = await publishDemoCatalogToFirestore();
      showToast(
        `Published ${result.manga} series, ${result.chapters} chapters, and ${result.announcements} journal dispatches to Firestore.`,
        'success'
      );
      loadStats();
    } catch (error) {
      console.error('Failed to publish demo catalog:', error);
      showToast('Failed to publish demo posts. Ensure you are signed in as admin.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <AdminHeader
        title="Dashboard"
        subtitle="Overview of your MangaBD catalog and recent updates"
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePublishDemo}
              disabled={seeding}
              className="btn-tactile-secondary min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
            >
              <Database size={15} className="text-[var(--accent)]" />
              {seeding ? 'Publishing...' : 'Publish Demo Posts'}
            </button>
            <Link
              href="/admin/genres"
              className="btn-tactile-secondary min-h-[42px] inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm"
            >
              <Tags size={15} />
              Genres
            </Link>
            <Link
              href="/admin/manga/add"
              className="btn-accent min-h-[42px] inline-flex items-center gap-2 text-xs sm:text-sm"
            >
              <PlusCircle size={15} /> Add Manga
            </Link>
          </div>
        }
      />

      <StatsCards stats={stats} />

      {/* Recent Manga */}
      <div className="mt-10">
        <div className="flex items-end justify-between gap-4 mb-4">
          <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            Recent Series
          </h2>
          <Link
            href="/admin/manga"
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
          >
            View all →
          </Link>
        </div>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton h-12 rounded-lg" />
            ))}
          </div>
        ) : stats.recent.length === 0 ? (
          <div
            className="border-y py-8"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <p className="text-sm text-[var(--text-secondary)] mb-4 max-w-xl">
              No series have been saved to Firestore yet. The public site is currently displaying built-in demo posts.
            </p>
            <button
              type="button"
              onClick={handlePublishDemo}
              disabled={seeding}
              className="btn-accent min-h-[44px] inline-flex items-center gap-2 text-xs cursor-pointer"
            >
              <Database size={14} />
              {seeding ? 'Publishing to Firestore...' : 'Publish Demo Posts to Firestore'}
            </button>
          </div>
        ) : (
          <div
            className="overflow-x-auto border-y"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-hairline)' }}>
                  <th className="text-left py-3 px-2 sm:px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Title</th>
                  <th className="text-left py-3 px-2 sm:px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Status</th>
                  <th className="text-right py-3 px-2 sm:px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent.map((m) => (
                  <tr
                    key={m.id}
                    className="border-b last:border-0 hover:bg-[var(--bg-subtle)] transition-colors"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <td className="py-3.5 px-2 sm:px-3 font-medium text-[var(--text-primary)]">
                      <Link href={`/admin/manga/edit/${m.id}`} className="hover:text-[var(--accent)] transition-colors">
                        {m.title}
                      </Link>
                    </td>
                    <td className="py-3.5 px-2 sm:px-3 text-[var(--text-secondary)] capitalize">{m.status}</td>
                    <td className="py-3.5 px-2 sm:px-3 text-right font-mono-num tabular-nums text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {m.createdAt
                        ? new Date(m.createdAt.seconds * 1000).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            timeZone: 'UTC',
                          })
                        : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
