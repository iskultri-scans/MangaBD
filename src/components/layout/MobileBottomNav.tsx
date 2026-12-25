'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, BookOpen, Bookmark, Newspaper, Menu } from 'lucide-react';
import { useBookmarks } from '@/context/BookmarkContext';

interface MobileBottomNavProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
}

export function MobileBottomNav({ onOpenMenu, menuOpen }: MobileBottomNavProps) {
  const pathname = usePathname();
  const { bookmarkCount } = useBookmarks();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || (pathname?.startsWith(`${href}/`) ?? false);
  };

  const tabClass = (active: boolean) =>
    `relative flex-1 min-w-0 flex flex-col items-center justify-center gap-1 min-h-[46px] rounded-full text-[10px] tracking-[0.01em] whitespace-nowrap transition-colors tactile-press cursor-pointer ${
      active
        ? 'text-[var(--text-primary)] font-semibold'
        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
    }`;

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 z-40 lg:hidden px-3 sm:px-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      <div className="dock-glass max-w-[380px] mx-auto rounded-full px-1.5 sm:px-2 py-1.5 flex items-center justify-between">
        <Link href="/" className={tabClass(isActive('/'))}>
          <Home size={18} strokeWidth={isActive('/') ? 2.2 : 1.8} />
          <span className="leading-none">Home</span>
          {isActive('/') && (
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[var(--accent)]"
            />
          )}
        </Link>

        <Link href="/browse" className={tabClass(isActive('/browse') || isActive('/genre'))}>
          <BookOpen size={18} strokeWidth={isActive('/browse') || isActive('/genre') ? 2.2 : 1.8} />
          <span className="leading-none">Browse</span>
          {(isActive('/browse') || isActive('/genre')) && (
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[var(--accent)]"
            />
          )}
        </Link>

        <Link href="/bookmarks" className={tabClass(isActive('/bookmarks'))}>
          <div className="relative">
            <Bookmark size={18} strokeWidth={isActive('/bookmarks') ? 2.2 : 1.8} />
            {bookmarkCount > 0 && (
              <span
                className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[14px] px-1 rounded-full flex items-center justify-center font-mono-num text-[9px] font-bold text-white leading-none"
                style={{ background: 'var(--accent)' }}
              >
                {bookmarkCount > 9 ? '9+' : bookmarkCount}
              </span>
            )}
          </div>
          <span className="leading-none">Saved</span>
          {isActive('/bookmarks') && (
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[var(--accent)]"
            />
          )}
        </Link>

        <Link href="/blog" className={tabClass(isActive('/blog'))}>
          <Newspaper size={18} strokeWidth={isActive('/blog') ? 2.2 : 1.8} />
          <span className="leading-none">Journal</span>
          {isActive('/blog') && (
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[var(--accent)]"
            />
          )}
        </Link>

        <button
          type="button"
          onClick={onOpenMenu}
          className={tabClass(menuOpen)}
          aria-label="Open full navigation menu"
          aria-expanded={menuOpen}
        >
          <Menu size={18} strokeWidth={menuOpen ? 2.2 : 1.8} />
          <span className="leading-none">Menu</span>
          {menuOpen && (
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[var(--accent)]"
            />
          )}
        </button>
      </div>
    </nav>
  );
}
