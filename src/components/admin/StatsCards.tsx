'use client';

import React from 'react';
import { BookOpen, Globe, Clock, CheckCircle } from 'lucide-react';

interface StatsCardsProps {
  stats: {
    total: number;
    en: number;
    bn: number;
    ongoing: number;
    completed: number;
  };
}

type StatKey = 'total' | 'en' | 'bn' | 'ongoing' | 'completed';

const cards: {
  key: StatKey;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  color: string;
}[] = [
  { key: 'total', label: 'Total Series', icon: BookOpen, color: 'text-[var(--accent)]' },
  { key: 'en', label: 'English', icon: Globe, color: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'bn', label: 'Bengali', icon: Globe, color: 'text-amber-600 dark:text-amber-400' },
  { key: 'ongoing', label: 'Ongoing', icon: Clock, color: 'text-sky-600 dark:text-sky-400' },
  { key: 'completed', label: 'Completed', icon: CheckCircle, color: 'text-emerald-600 dark:text-emerald-400' },
];

export function StatsCards({ stats }: StatsCardsProps) {
  return (
    <div
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-y"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      {cards.map((card, i) => {
        const Icon = card.icon;
        return (
          <div
            key={card.key}
            className={`py-5 px-3 sm:px-5 border-[var(--border-hairline)] ${
              i % 2 === 1 ? 'border-l sm:border-l' : 'sm:border-l sm:first:border-l-0'
            } ${i >= 2 ? 'border-t sm:border-t' : ''} ${i >= 3 ? 'lg:border-t-0' : ''} ${
              i === 2 ? 'lg:border-t-0' : ''
            } ${i === 0 ? 'lg:pl-0' : ''}`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-xs text-[var(--text-muted)] font-medium truncate">
                {card.label}
              </span>
              <Icon size={15} className={`${card.color} shrink-0`} />
            </div>
            <p className="font-mono-num text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
              {stats[card.key]}
            </p>
          </div>
        );
      })}
    </div>
  );
}
