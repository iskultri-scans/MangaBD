'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('App error boundary caught:', error);
  }, [error]);

  return (
    <div
      className="min-h-[70vh] w-full flex items-center justify-center px-4 py-20"
      style={{ background: 'var(--bg-primary)' }}
    >
      <div className="w-full max-w-lg text-center">
        <div className="w-14 h-14 mx-auto mb-6 rounded-full flex items-center justify-center border border-[#E11D48]/30 bg-[#E11D48]/[0.09] text-[var(--accent)]">
          <AlertTriangle size={24} strokeWidth={1.75} />
        </div>

        <h1 className="ink-display-crimson text-3xl sm:text-4xl font-bold tracking-tight mb-3">
          Something Went Wrong
        </h1>

        <div
          className="border-y py-5 my-6"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-md mx-auto">
            We hit an unexpected issue while loading this page. Please try again or return to the homepage.
          </p>
          {error?.digest && (
            <p className="mt-3 font-mono-num tabular-nums text-[11px] text-[var(--text-muted)]">
              Ref: {error.digest}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="btn-accent min-h-[46px] px-6 text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw size={15} />
            Try Again
          </button>
          <Link
            href="/"
            className="btn-tactile-secondary min-h-[46px] px-6 text-sm inline-flex items-center gap-2"
          >
            <Home size={15} />
            Back Home
          </Link>
        </div>
      </div>
    </div>
  );
}
