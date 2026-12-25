'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { getAllAnnouncements, getAllGenres, type Announcement, type Genre } from '@/lib/firestore';
import { motion } from 'framer-motion';
import { Calendar, ArrowRight, Megaphone, Zap, Clock } from 'lucide-react';

const typeConfig = {
  announcement: {
    icon: Megaphone,
    label: 'Announcement',
    badgeClass: 'text-[var(--accent)] bg-[#E11D48]/[0.08] border-[#E11D48]/25',
  },
  upcoming: {
    icon: Calendar,
    label: 'Upcoming',
    badgeClass: 'text-amber-800 dark:text-amber-300 bg-amber-500/[0.1] border-amber-600/25 dark:border-amber-500/25',
  },
  update: {
    icon: Zap,
    label: 'Release',
    badgeClass: 'text-emerald-800 dark:text-emerald-300 bg-emerald-500/[0.1] border-emerald-600/25 dark:border-emerald-500/25',
  },
};

export default function BlogPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    async function fetchData() {
      try {
        const [announcementsData, genresData] = await Promise.all([
          getAllAnnouncements(),
          getAllGenres(),
        ]);
        setAnnouncements(announcementsData);
        setGenres(genresData);
      } catch (error) {
        console.error('Error fetching blog data:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const genreSlugs = genres.map((g) => ({ name: g.name, slug: g.slug }));

  const filtered = filter === 'all'
    ? announcements
    : announcements.filter((a) => a.type === filter);

  return (
    <PublicLayout genres={genreSlugs}>
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-12">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="pb-6 mb-7 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Journal &amp; Dispatches
          </p>
          <h1 className="font-display ink-display-crimson text-3xl sm:text-5xl font-bold tracking-[-0.03em]">
            News &amp; Blog
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-2">
            Platform dispatches, release schedules, and editorial announcements.
          </p>
        </motion.header>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-7 overflow-x-auto no-scrollbar pb-1">
          {[
            { value: 'all', label: 'All Dispatches' },
            { value: 'update', label: 'Releases' },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'announcement', label: 'Announcements' },
          ].map((tab) => {
            const active = filter === tab.value;
            return (
              <button
                key={tab.value}
                onClick={() => setFilter(tab.value)}
                className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer ${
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

        {/* Blog Posts */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-44 rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="border-y text-center py-16 px-6"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Megaphone size={34} className="mx-auto text-[var(--text-muted)] mb-3" strokeWidth={1.6} />
            <h3 className="font-display ink-display-crimson text-xl font-bold mb-1">
              No Dispatches Found
            </h3>
            <p className="text-sm text-[var(--text-muted)]">No editorial updates yet. Check back soon.</p>
          </div>
        ) : (
          <div
            className="border-y divide-y divide-[var(--border-hairline)]"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {filtered.map((post, index) => {
              const config = typeConfig[post.type] || typeConfig.announcement;
              const IconComp = config.icon;
              return (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <Link href={`/blog/${post.id}`} className="block group py-6 sm:py-8">
                    <article className="flex flex-col sm:flex-row gap-5 sm:gap-7">
                      {post.coverImage && (
                        <div
                          className="relative w-full sm:w-56 h-48 sm:h-36 shrink-0 rounded-xl overflow-hidden border bg-[var(--bg-subtle)]"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <img
                            src={post.coverImage}
                            alt={post.title}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        </div>
                      )}

                      <div className="flex-1 min-w-0 flex flex-col justify-center">
                        <div className="flex flex-wrap items-center gap-3 mb-2.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-wider ${config.badgeClass}`}
                          >
                            <IconComp size={11} />
                            {config.label}
                          </span>
                          {post.createdAt && (
                            <span className="font-mono-num tabular-nums text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                              <Clock size={12} />
                              {new Date(post.createdAt.seconds * 1000).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                                timeZone: 'UTC',
                              })}
                            </span>
                          )}
                        </div>

                        <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-1 group-hover:text-[var(--accent)] transition-colors">
                          {post.title || post.titleBn}
                        </h2>
                        {post.titleBn && post.title && (
                          <p className="text-sm text-[var(--text-muted)] mb-2">{post.titleBn}</p>
                        )}

                        <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-3.5 leading-relaxed">
                          {post.content || post.contentBn}
                        </p>

                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                          Read Dispatch <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </article>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
