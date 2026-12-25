'use client';

import React, { useEffect, useRef, useState } from 'react';

interface ChapterEndCapProps {
  chapterNumber: number;
  hasNextChapter: boolean;
}

export function ChapterEndCap({ chapterNumber, hasNextChapter }: ChapterEndCapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const lineStyle: React.CSSProperties = {
    strokeDasharray: 140,
    strokeDashoffset: visible ? 0 : 140,
    transition: 'stroke-dashoffset 850ms cubic-bezier(0.22, 1, 0.36, 1)',
  };

  const diamondStyle: React.CSSProperties = {
    strokeDasharray: 72,
    strokeDashoffset: visible ? 0 : 72,
    transition: 'stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1) 160ms',
  };

  return (
    <div
      ref={containerRef}
      data-reader-chrome="true"
      aria-label={`End of Chapter ${chapterNumber}`}
      className="w-full max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-6 select-none text-center"
    >
      <div
        className={`flex flex-col items-center gap-4 transition-all duration-700 ease-out motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0 ${
          visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        {/* Inline Editorial Ink-Line & Diamond SVG Ornament */}
        <svg
          width="320"
          height="36"
          viewBox="0 0 320 36"
          fill="none"
          aria-hidden="true"
          className="w-full max-w-[300px] sm:max-w-[340px] h-9 overflow-visible"
        >
          <defs>
            <radialGradient id="endCapCrimsonGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E11D48" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Left ink hairline */}
          <line
            x1="8"
            y1="18"
            x2="132"
            y2="18"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1"
            className="motion-reduce:[stroke-dashoffset:0]"
            style={lineStyle}
          />
          <circle
            cx="126"
            cy="18"
            r="1.5"
            fill="rgba(255,255,255,0.38)"
            className={`transition-opacity duration-500 delay-300 motion-reduce:opacity-100 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Right ink hairline */}
          <line
            x1="312"
            y1="18"
            x2="188"
            y2="18"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1"
            className="motion-reduce:[stroke-dashoffset:0]"
            style={lineStyle}
          />
          <circle
            cx="194"
            cy="18"
            r="1.5"
            fill="rgba(255,255,255,0.38)"
            className={`transition-opacity duration-500 delay-300 motion-reduce:opacity-100 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Subtle center crimson halo */}
          <circle
            cx="160"
            cy="18"
            r="16"
            fill="url(#endCapCrimsonGlow)"
            className={`transition-opacity duration-700 delay-300 motion-reduce:opacity-100 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Outer hairline diamond */}
          <path
            d="M160 5 L173 18 L160 31 L147 18 Z"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1"
            strokeLinejoin="miter"
            className="motion-reduce:[stroke-dashoffset:0]"
            style={diamondStyle}
          />

          {/* Inner surgical crimson diamond accent */}
          <path
            d="M160 11 L167 18 L160 25 L153 18 Z"
            stroke="#E11D48"
            strokeOpacity="0.7"
            strokeWidth="1"
            className="motion-reduce:[stroke-dashoffset:0]"
            style={diamondStyle}
          />

          {/* Center crimson dot */}
          <circle
            cx="160"
            cy="18"
            r="2.4"
            fill="#E11D48"
            className={`transition-transform duration-500 delay-300 origin-center motion-reduce:scale-100 ${
              visible ? 'scale-100' : 'scale-0'
            }`}
          />
        </svg>

        {/* Chapter End Badge & Status Copy */}
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-white/[0.1] bg-white/[0.03] font-mono-num tabular-nums text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-200">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" aria-hidden="true" />
            CH. {chapterNumber} END
          </p>

          <p className="ink-display-crimson text-sm sm:text-base font-semibold tracking-[0.08em] uppercase">
            {hasNextChapter
              ? 'TO BE CONTINUED · চলবে...'
              : 'UP TO DATE · নতুন চ্যাপ্টার আসছে...'}
          </p>
        </div>

        {/* Lower subtle hairline tick */}
        <div
          aria-hidden="true"
          className={`w-16 h-px bg-gradient-to-r from-transparent via-[#E11D48]/50 to-transparent transition-opacity duration-700 delay-300 motion-reduce:opacity-100 ${
            visible ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    </div>
  );
}
