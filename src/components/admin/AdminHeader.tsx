'use client';

import React from 'react';

interface AdminHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function AdminHeader({ title, subtitle, actions }: AdminHeaderProps) {
  return (
    <div
      className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 mb-7 border-b"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-1.5">
          Editorial Console
        </p>
        <h1 className="font-display ink-display-crimson text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.05] text-balance">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed max-w-2xl">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </div>
  );
}
