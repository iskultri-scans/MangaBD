'use client';

import React, { useRef } from 'react';

interface TactileCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  liftPx?: number;
  glare?: boolean;
  frameless?: boolean;
  style?: React.CSSProperties;
}

/**
 * Lightweight GPU-accelerated 3D tactile card primitive.
 * - Desktop / fine pointer: smooth rAF-throttled CSS perspective tilt + dynamic gloss sheen (zero React re-renders).
 * - Mobile / touch & reduced motion: skips tilt math cleanly and provides crisp CSS press depth.
 */
export function TactileCard({
  children,
  className = '',
  maxTilt = 6,
  liftPx = 4,
  glare = true,
  frameless = false,
  style,
}: TactileCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const canTiltRef = useRef<boolean | null>(null);

  const supportsFineTilt = () => {
    if (canTiltRef.current !== null) return canTiltRef.current;
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    canTiltRef.current = fine && !reduced;
    return canTiltRef.current;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!supportsFineTilt() || e.pointerType !== 'mouse') return;
    const node = cardRef.current;
    if (!node) return;

    const clientX = e.clientX;
    const clientY = e.clientY;

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
    }

    frameRef.current = requestAnimationFrame(() => {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const rotateY = (px - 0.5) * maxTilt * 2;
      const rotateX = (0.5 - py) * maxTilt * 2;

      node.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-${liftPx}px) translateZ(0)`;

      if (glare && glareRef.current) {
        glareRef.current.style.opacity = '1';
        glareRef.current.style.background = `radial-gradient(240px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.12), transparent 68%)`;
      }
      frameRef.current = null;
    });
  };

  const handlePointerLeave = () => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    const node = cardRef.current;
    if (node) {
      node.style.transform = '';
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = '0';
    }
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerLeave}
      className={`${
        frameless ? 'tactile-press' : 'tactile-surface tactile-surface-hover'
      } relative will-change-transform ${className}`}
      style={{
        transformStyle: 'preserve-3d',
        ...style,
      }}
    >
      {children}
      {glare && !frameless && (
        <div
          ref={glareRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-200 z-10"
        />
      )}
    </div>
  );
}
