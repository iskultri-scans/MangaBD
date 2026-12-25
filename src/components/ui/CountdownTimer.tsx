'use client';

import React, { useState, useEffect } from 'react';

interface CountdownTimerProps {
  targetDate: Date;
  onComplete?: () => void;
  variant?: 'default' | 'hero' | 'compact';
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function CountdownTimer({
  targetDate,
  onComplete,
  variant = 'default',
}: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [isComplete, setIsComplete] = useState(false);

  const targetMs = targetDate.getTime();

  useEffect(() => {
    function calculateTime() {
      const now = Date.now();
      const difference = targetMs - now;

      if (difference <= 0) {
        setIsComplete(true);
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        onComplete?.();
        return;
      }

      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((difference % (1000 * 60)) / 1000),
      });
    }

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [targetMs, onComplete]);

  if (isComplete) {
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[var(--accent)] text-white">
        Available Now
      </span>
    );
  }

  const blocks = [
    { value: timeLeft.days, label: 'D', longLabel: 'Days' },
    { value: timeLeft.hours, label: 'H', longLabel: 'Hrs' },
    { value: timeLeft.minutes, label: 'M', longLabel: 'Min' },
    { value: timeLeft.seconds, label: 'S', longLabel: 'Sec' },
  ];

  if (variant === 'hero') {
    return (
      <div className="flex items-baseline flex-nowrap gap-1.5 sm:gap-3.5 max-w-full">
        {blocks.map((block, i) => (
          <React.Fragment key={block.longLabel}>
            <div className="flex flex-col items-start min-w-0">
              <span className="font-mono-num text-[clamp(1.5rem,6.8vw,2.6rem)] font-bold leading-none tracking-[-0.04em] text-[var(--text-primary)] tabular-nums">
                {String(block.value).padStart(2, '0')}
              </span>
              <span className="text-[9px] sm:text-[10px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[var(--text-muted)] mt-1.5">
                {block.longLabel}
              </span>
            </div>
            {i < blocks.length - 1 && (
              <span className="font-mono-num text-[clamp(1.1rem,5vw,1.875rem)] font-light text-[var(--accent)] leading-none -translate-y-3 sm:-translate-y-4 shrink-0">
                :
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="font-mono-num text-xs sm:text-base font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
        {String(timeLeft.days).padStart(2, '0')}
        <span className="text-[var(--text-muted)] text-[11px] sm:text-xs font-normal mr-1 sm:mr-1.5">d</span>
        {String(timeLeft.hours).padStart(2, '0')}
        <span className="text-[var(--text-muted)] text-[11px] sm:text-xs font-normal mr-1 sm:mr-1.5">h</span>
        {String(timeLeft.minutes).padStart(2, '0')}
        <span className="text-[var(--text-muted)] text-[11px] sm:text-xs font-normal mr-1 sm:mr-1.5">m</span>
        <span className="text-[var(--accent)]">{String(timeLeft.seconds).padStart(2, '0')}</span>
        <span className="text-[var(--text-muted)] text-[11px] sm:text-xs font-normal">s</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {blocks.map((block, i) => (
        <React.Fragment key={block.longLabel}>
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-lg font-mono-num text-sm sm:text-base font-bold text-[var(--text-primary)] border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
              {String(block.value).padStart(2, '0')}
            </div>
            <span className="text-[10px] text-[var(--text-muted)] mt-1 uppercase tracking-wider">
              {block.longLabel}
            </span>
          </div>
          {i < blocks.length - 1 && (
            <span className="text-[var(--accent)] font-mono-num font-bold text-sm mb-4">:</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
