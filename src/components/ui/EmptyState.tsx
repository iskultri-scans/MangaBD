'use client';

import React from 'react';
import { SearchX } from 'lucide-react';

interface EmptyStateProps {
  title?: string;
  message?: string;
  icon?: React.ReactNode;
}

export function EmptyState({
  title = 'No results found',
  message = 'Try adjusting your search or filters.',
  icon,
}: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center py-20 px-4 text-center border-y"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div className="mb-4 w-14 h-14 rounded-full flex items-center justify-center border border-[var(--border-hairline)] text-[var(--text-muted)]">
        {icon || <SearchX size={26} strokeWidth={1.5} />}
      </div>
      <h3 className="ink-display-crimson text-xl sm:text-2xl font-bold tracking-tight mb-2">
        {title}
      </h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-md leading-relaxed">{message}</p>
    </div>
  );
}
