'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'accent' | 'en' | 'bn' | 'status';
}

const variantStyles: Record<string, string> = {
  default: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]',
  accent: 'bg-[#E11D48]/[0.09] text-[var(--accent)] border border-[#E11D48]/25',
  en: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25',
  bn: 'bg-amber-500/10 text-amber-800 dark:text-amber-400 border border-amber-500/25',
  status: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-hairline)]',
};

export function Badge({ variant = 'default', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide',
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
