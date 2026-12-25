'use client';

import React from 'react';

export function Skeleton({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`skeleton ${className}`} {...props} />;
}

export function MangaCardSkeleton() {
  return (
    <div className="space-y-2.5">
      <Skeleton
        className="w-full rounded-xl border"
        style={{ aspectRatio: '3/4', borderColor: 'var(--border-hairline)' }}
      />
      <div className="space-y-1.5 px-0.5">
        <Skeleton className="h-3.5 w-4/5 rounded-full" />
        <Skeleton className="h-3 w-1/2 rounded-full" />
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <Skeleton className="w-full min-h-[320px] sm:min-h-[380px] lg:min-h-[430px] rounded-xl" />
  );
}
