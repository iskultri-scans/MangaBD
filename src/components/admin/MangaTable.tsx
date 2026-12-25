'use client';

import React from 'react';
import Image from 'next/image';
import { Edit, Trash2, Search } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { FALLBACK_COVER_ASSET } from '@/lib/assets';
import type { Manga } from '@/lib/firestore';

interface MangaTableProps {
  manga: Manga[];
  onDelete: (manga: Manga) => void;
  loading?: boolean;
}

export function MangaTable({ manga, onDelete, loading = false }: MangaTableProps) {
  if (loading) {
    return (
      <div className="p-4 space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="skeleton h-16 rounded-lg" />
        ))}
      </div>
    );
  }

  if (manga.length === 0) {
    return (
      <div className="text-center py-12 text-[var(--text-muted)]">
        <Search size={32} className="mx-auto mb-3" />
        <p className="text-sm">No manga found.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr
            className="border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <th className="text-left py-3 px-3 sm:px-4 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Cover</th>
            <th className="text-left py-3 px-3 sm:px-4 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Title</th>
            <th className="text-left py-3 px-3 sm:px-4 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Language</th>
            <th className="text-left py-3 px-3 sm:px-4 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Status</th>
            <th className="text-left py-3 px-3 sm:px-4 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Rating</th>
            <th className="text-right py-3 px-3 sm:px-4 text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {manga.map((m) => (
            <tr
              key={m.id}
              className="border-b last:border-0 hover:bg-[var(--bg-subtle)] transition-colors"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <td className="py-3 px-3 sm:px-4">
                <div
                  className="relative w-10 h-14 rounded-md overflow-hidden border bg-[var(--bg-subtle)]"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Image
                    src={m.coverImage || FALLBACK_COVER_ASSET.src}
                    alt={m.title}
                    fill
                    className="object-cover"
                    unoptimized={true}
                  />
                </div>
              </td>
              <td className="py-3 px-3 sm:px-4">
                <Link
                  href={`/admin/manga/edit/${m.id}`}
                  className="text-[var(--text-primary)] font-medium hover:text-[var(--accent)] transition-colors line-clamp-1"
                >
                  {m.title}
                </Link>
              </td>
              <td className="py-3 px-3 sm:px-4">
                <Badge variant={m.language === 'en' ? 'en' : 'bn'}>{m.language.toUpperCase()}</Badge>
              </td>
              <td className="py-3 px-3 sm:px-4">
                <Badge variant="status" className="capitalize">{m.status}</Badge>
              </td>
              <td className="py-3 px-3 sm:px-4 font-mono-num tabular-nums text-[var(--text-primary)]">
                {m.rating.toFixed(1)}
              </td>
              <td className="py-3 px-3 sm:px-4">
                <div className="flex items-center justify-end gap-1">
                  <Link
                    href={`/admin/manga/edit/${m.id}`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                    aria-label={`Edit ${m.title}`}
                  >
                    <Edit size={15} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => onDelete(m)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[var(--text-muted)] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                    aria-label={`Delete ${m.title}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
