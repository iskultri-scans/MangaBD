'use client';

import React from 'react';
import { Bookmark } from 'lucide-react';
import type { Manga } from '@/lib/firestore';

interface BookmarkButtonProps {
  manga: Manga;
  isBookmarked: boolean;
  onToggle: (manga: Manga) => void;
  size?: number;
  className?: string;
  showLabel?: boolean;
  variant?: 'icon' | 'button' | 'overlay';
}

export function BookmarkButton({
  manga,
  isBookmarked,
  onToggle,
  size = 18,
  className = '',
  showLabel = false,
  variant = 'icon',
}: BookmarkButtonProps) {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onToggle(manga);
  };

  if (variant === 'overlay') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`absolute top-2.5 right-2.5 z-20 w-8 h-8 flex items-center justify-center rounded-full backdrop-blur-md tactile-press cursor-pointer border transition-colors ${
          isBookmarked
            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
            : 'bg-black/60 border-white/15 text-white/90 hover:bg-black/80 hover:border-white/30'
        }`}
        aria-label={isBookmarked ? 'Remove from bookmarks' : 'Add to bookmarks'}
      >
        <Bookmark
          size={size - 1}
          className={isBookmarked ? 'fill-white text-white' : 'text-white/95'}
        />
      </button>
    );
  }

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-2 px-5 min-h-[46px] rounded-full text-sm font-semibold tactile-press cursor-pointer ${
          isBookmarked ? 'btn-accent' : 'btn-tactile-secondary'
        } ${className}`}
        aria-label={isBookmarked ? 'Remove from bookmarks' : 'Add to bookmarks'}
      >
        <Bookmark
          size={size - 2}
          className={isBookmarked ? 'fill-white text-white' : 'text-[var(--accent)]'}
        />
        {showLabel && <span>{isBookmarked ? 'Saved' : 'Save'}</span>}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`p-2 rounded-full tactile-press transition-colors cursor-pointer ${
        isBookmarked ? 'bg-[#E11D48]/[0.1] text-[var(--accent)]' : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
      } ${className}`}
      aria-label={isBookmarked ? 'Remove from bookmarks' : 'Add to bookmarks'}
    >
      <Bookmark
        size={size}
        className={isBookmarked ? 'fill-current' : ''}
      />
    </button>
  );
}
