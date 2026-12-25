'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, List, Check } from 'lucide-react';
import type { Chapter } from '@/lib/firestore';

interface ChapterJumpSheetProps {
  isOpen: boolean;
  onClose: () => void;
  slug: string;
  mangaTitle: string;
  chapters: Chapter[];
  activeChapterNumber: number;
}

export function ChapterJumpSheet({
  isOpen,
  onClose,
  slug,
  mangaTitle,
  chapters,
  activeChapterNumber,
}: ChapterJumpSheetProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...chapters].sort((a, b) => b.chapterNumber - a.chapterNumber);
    if (!q) return list;
    return list.filter(
      (ch) =>
        String(ch.chapterNumber).includes(q) ||
        (ch.title || '').toLowerCase().includes(q)
    );
  }, [chapters, query]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            data-reader-chrome="true"
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Jump to chapter"
            data-reader-chrome="true"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed z-50 inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:inset-x-auto sm:bottom-auto sm:top-16 sm:left-1/2 sm:-translate-x-1/2 sm:w-[380px] max-h-[72vh] flex flex-col rounded-2xl overflow-hidden text-white"
            style={{
              background: 'rgba(10, 10, 14, 0.92)',
              backdropFilter: 'blur(24px) saturate(140%)',
              WebkitBackdropFilter: 'blur(24px) saturate(140%)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.8)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] shrink-0">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <List size={13} className="text-[#E11D48] shrink-0" />
                  <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-100">
                    Quick Chapter Jump
                  </h2>
                </div>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">{mangaTitle}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close chapter jump"
                className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            {chapters.length > 8 && (
              <div className="px-3.5 py-2.5 border-b border-white/[0.07] shrink-0">
                <div className="relative">
                  <Search
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Find chapter number or title..."
                    className="w-full min-h-[38px] pl-8 pr-3 rounded-full text-xs text-white placeholder:text-zinc-500 bg-white/[0.06] border border-white/[0.08] outline-none focus:border-[#E11D48]/60 transition-colors"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filtered.length === 0 ? (
                <p className="text-xs text-zinc-400 text-center py-8">
                  No chapters match &ldquo;{query}&rdquo;.
                </p>
              ) : (
                filtered.map((ch) => {
                  const isActive = ch.chapterNumber === activeChapterNumber;
                  const cleanTitle =
                    ch.title && ch.title.toLowerCase() !== `chapter ${ch.chapterNumber}`
                      ? ch.title
                      : '';
                  return (
                    <Link
                      key={ch.id}
                      href={`/read/${slug}/${ch.chapterNumber}`}
                      onClick={onClose}
                      className={`flex items-center justify-between gap-2 px-3.5 min-h-[42px] rounded-xl text-xs transition-colors ${
                        isActive
                          ? 'bg-[#E11D48]/[0.14] border border-[#E11D48]/40 text-white font-semibold'
                          : 'border border-transparent text-zinc-200 hover:bg-white/[0.07]'
                      }`}
                    >
                      <span className="truncate">
                        <span className="font-mono-num tabular-nums">
                          Ch. {ch.chapterNumber}
                        </span>
                        {cleanTitle ? (
                          <span className="text-zinc-400 font-normal"> — {cleanTitle}</span>
                        ) : null}
                      </span>
                      {isActive && <Check size={14} className="text-[#E11D48] shrink-0" />}
                    </Link>
                  );
                })
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
