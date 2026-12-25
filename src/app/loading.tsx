import React from 'react';

export default function Loading() {
  return (
    <div
      className="min-h-[65vh] w-full flex flex-col items-center justify-center px-4 py-24"
      style={{ background: 'var(--bg-primary)' }}
      aria-busy="true"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-5 max-w-sm w-full">
        <div
          className="w-10 h-10 rounded-full border-2 border-t-[#E11D48] animate-spin"
          style={{ borderColor: 'var(--border-hairline)', borderTopColor: 'var(--accent)' }}
        />
        <div className="w-full space-y-2.5 pt-2">
          <div className="skeleton h-3.5 w-2/3 mx-auto rounded-full" />
          <div className="skeleton h-2.5 w-1/2 mx-auto rounded-full" />
        </div>
        <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--text-muted)]">
          Loading
        </span>
      </div>
    </div>
  );
}
