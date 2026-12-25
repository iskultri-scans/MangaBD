'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { Announcement } from '@/lib/firestore';

interface AnnouncementBarProps {
  announcements: Announcement[];
  loading?: boolean;
}

const typeLabel: Record<string, string> = {
  announcement: 'Notice',
  upcoming: 'Premiere',
  update: 'Release',
};

export function AnnouncementBar({ announcements, loading = false }: AnnouncementBarProps) {
  if (loading) {
    return (
      <div className="py-3.5 border-y" style={{ borderColor: 'var(--border-hairline)' }}>
        <div className="skeleton h-5 w-80 max-w-full rounded" />
      </div>
    );
  }

  if (announcements.length === 0) return null;

  return (
    <div
      className="py-3.5 border-y"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar -mx-5 px-5 scroll-px-5 sm:mx-0 sm:px-0 sm:scroll-px-0">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)] shrink-0">
          Updates
        </span>
        {announcements.map((announcement, i) => {
          const label = typeLabel[announcement.type] || 'Notice';
          return (
            <React.Fragment key={announcement.id}>
              {i > 0 && (
                <span aria-hidden="true" className="text-[var(--border-strong)] shrink-0">
                  /
                </span>
              )}
              <Link
                href={`/blog/${announcement.id}`}
                className="group inline-flex items-center gap-2 whitespace-nowrap shrink-0 text-xs sm:text-[13px] transition-colors"
              >
                <span className="text-[10px] font-mono-num uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {label}
                </span>
                <span className="text-[var(--text-primary)] font-medium group-hover:text-[var(--accent)] transition-colors max-w-[190px] sm:max-w-[240px] truncate">
                  {announcement.title || announcement.titleBn}
                </span>
                <ArrowUpRight
                  size={12}
                  className="text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors shrink-0"
                />
              </Link>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
