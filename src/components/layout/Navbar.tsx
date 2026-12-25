'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, Menu, ChevronDown, X, ArrowRight, Compass } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';
import { NotificationBell } from './NotificationBell';
import { ContentModeToggle } from './ContentModeToggle';
import { BrandLogo } from './BrandLogo';
import { useBookmarks } from '@/context/BookmarkContext';

interface NavbarProps {
  genres: { name: string; slug: string }[];
  mobileOpen?: boolean;
  onOpenMobileMenu?: () => void;
  onCloseMobileMenu?: () => void;
}

type ActivePopover = 'none' | 'genres' | 'search' | 'mode' | 'notifications' | 'account';

export function Navbar({
  genres,
  mobileOpen = false,
  onOpenMobileMenu,
  onCloseMobileMenu,
}: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { bookmarkCount } = useBookmarks();
  const [activePopover, setActivePopover] = useState<ActivePopover>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isHomePage = pathname === '/';
  const isTransparentHero = isHomePage && !scrolled && activePopover === 'none';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close all popovers on route navigation
  useEffect(() => {
    setActivePopover('none');
  }, [pathname]);

  useEffect(() => {
    if (activePopover === 'search' && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [activePopover]);

  useEffect(() => {
    if (activePopover === 'none') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActivePopover('none');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activePopover]);

  const togglePopover = (target: ActivePopover) => {
    onCloseMobileMenu?.();
    setActivePopover((prev) => (prev === target ? 'none' : target));
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setActivePopover('none');
      setSearchQuery('');
    }
  };

  const isNavActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || (pathname?.startsWith(`${href}/`) ?? false);
  };

  const navLinkClass = (active: boolean) =>
    `relative inline-flex items-center text-[13px] tracking-[0.01em] whitespace-nowrap shrink-0 h-14 transition-colors cursor-pointer ${
      isTransparentHero
        ? active
          ? 'text-white font-semibold'
          : 'text-white/75 hover:text-white font-medium'
        : active
          ? 'text-[var(--text-primary)] font-semibold'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium'
    }`;

  const iconBtnClass = (active: boolean) =>
    `min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center rounded-full transition-colors cursor-pointer ${
      active
        ? 'text-[var(--accent)] bg-[#E11D48]/[0.1]'
        : isTransparentHero
          ? 'text-white/80 hover:text-white hover:bg-white/10'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
    }`;

  return (
    <header
      className={`${isHomePage ? 'fixed inset-x-0 top-0' : 'sticky top-0'} z-50 transition-colors duration-300`}
    >
      {/* Background layer kept separate so fixed popovers are never clipped */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 transition-all duration-300"
        style={
          isTransparentHero
            ? {
                background: 'linear-gradient(180deg, rgba(6,6,8,0.72) 0%, rgba(6,6,8,0.0) 100%)',
              }
            : {
                background: 'var(--header-scrolled-bg)',
                backdropFilter: 'blur(18px) saturate(140%)',
                WebkitBackdropFilter: 'blur(18px) saturate(140%)',
                borderBottom: '1px solid var(--border-hairline)',
              }
        }
      />

      <div className="max-w-[1400px] mx-auto px-3 sm:px-8 lg:px-12 h-14 lg:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Wordmark */}
        <Link
          href="/"
          className={`whitespace-nowrap shrink-0 flex items-center tactile-press rounded-lg ${
            isTransparentHero ? '[&_span]:text-white' : ''
          }`}
        >
          <BrandLogo size="md" />
        </Link>

        {/* Minimal Single-Line Typographic Nav */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
          <Link href="/" className={navLinkClass(isNavActive('/'))}>
            Home
            {isNavActive('/') && (
              <span
                aria-hidden="true"
                className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)]"
              />
            )}
          </Link>

          <Link href="/browse" className={navLinkClass(isNavActive('/browse'))}>
            Browse
            {isNavActive('/browse') && (
              <span
                aria-hidden="true"
                className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)]"
              />
            )}
          </Link>

          {/* Genres Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => togglePopover('genres')}
              aria-expanded={activePopover === 'genres'}
              aria-haspopup="menu"
              className={`${navLinkClass(Boolean(pathname?.startsWith('/genre')) || activePopover === 'genres')} gap-1`}
            >
              Genres
              <ChevronDown
                size={13}
                className={`transition-transform duration-150 ${
                  activePopover === 'genres' ? 'rotate-180 text-[var(--accent)]' : 'opacity-70'
                }`}
              />
              {pathname?.startsWith('/genre') && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)]"
                />
              )}
            </button>

            {activePopover === 'genres' && (
              <>
                <div
                  className="fixed inset-0 z-[70] bg-transparent"
                  onClick={() => setActivePopover('none')}
                  aria-hidden="true"
                />

                <div
                  role="menu"
                  className="absolute top-full left-1/2 -translate-x-1/2 mt-1 w-[360px] rounded-2xl p-4 z-[80]"
                  style={{
                    background: 'var(--glass-bg)',
                    backdropFilter: 'blur(22px)',
                    WebkitBackdropFilter: 'blur(22px)',
                    border: '1px solid var(--border-strong)',
                    boxShadow: 'var(--shadow-dock)',
                  }}
                >
                  <div
                    className="flex items-center justify-between px-2 pb-2.5 mb-2.5 border-b"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--text-muted)]">
                      Browse Genres
                    </span>
                    <Link
                      href="/browse"
                      onClick={() => setActivePopover('none')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      All Catalog
                      <ArrowRight size={12} />
                    </Link>
                  </div>

                  {genres.length === 0 ? (
                    <p className="px-2 py-4 text-center text-xs text-[var(--text-muted)]">
                      No genres listed yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-1 max-h-72 overflow-y-auto no-scrollbar">
                      {genres.map((genre) => (
                        <Link
                          key={genre.slug}
                          href={`/genre/${genre.slug}`}
                          onClick={() => setActivePopover('none')}
                          className="px-3.5 py-2 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors truncate"
                        >
                          {genre.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <Link href="/bookmarks" className={navLinkClass(isNavActive('/bookmarks'))}>
            Bookmarks
            {bookmarkCount > 0 && (
              <span className="ml-1 font-mono-num text-[11px] text-[var(--accent)]">
                {bookmarkCount}
              </span>
            )}
            {isNavActive('/bookmarks') && (
              <span
                aria-hidden="true"
                className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)]"
              />
            )}
          </Link>

          <Link href="/blog" className={navLinkClass(isNavActive('/blog'))}>
            Journal
            {isNavActive('/blog') && (
              <span
                aria-hidden="true"
                className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)]"
              />
            )}
          </Link>

          <Link href="/requests" className={navLinkClass(isNavActive('/requests'))}>
            Requests
            {isNavActive('/requests') && (
              <span
                aria-hidden="true"
                className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)]"
              />
            )}
          </Link>
        </nav>

        {/* Minimal Right Utility Cluster */}
        <div
          className={`flex items-center gap-0.5 sm:gap-1 shrink-0 ${
            isTransparentHero ? '[&_button]:text-white/80 [&_button:hover]:text-white [&_button:hover]:bg-white/10' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => togglePopover('search')}
            className={iconBtnClass(activePopover === 'search')}
            aria-label={activePopover === 'search' ? 'Close search bar' : 'Search manga'}
            aria-expanded={activePopover === 'search'}
            title="Search archive"
          >
            {activePopover === 'search' ? <X size={17} /> : <Search size={17} />}
          </button>

          <ContentModeToggle
            isOpen={activePopover === 'mode'}
            onToggle={() => togglePopover('mode')}
            onClose={() => setActivePopover('none')}
          />

          <NotificationBell
            isOpen={activePopover === 'notifications'}
            onToggle={() => togglePopover('notifications')}
            onClose={() => setActivePopover('none')}
          />

          <div className="hidden sm:flex">
            <ThemeToggle />
          </div>

          <div className="hidden md:flex pl-1.5">
            <UserMenu
              isOpen={activePopover === 'account'}
              onToggle={() => togglePopover('account')}
              onClose={() => setActivePopover('none')}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setActivePopover('none');
              if (mobileOpen) onCloseMobileMenu?.();
              else onOpenMobileMenu?.();
            }}
            className={`lg:hidden ${iconBtnClass(mobileOpen)}`}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {/* Minimal Command Search Panel */}
      {activePopover === 'search' && (
        <>
          <div
            className="fixed inset-0 top-14 lg:top-16 z-[60] bg-black/50 backdrop-blur-[2px]"
            onClick={() => setActivePopover('none')}
            aria-hidden="true"
          />
          <div
            className="relative z-[70] border-t"
            style={{
              background: 'var(--bg-primary)',
              borderColor: 'var(--border-hairline)',
              boxShadow: 'var(--shadow-dock)',
            }}
          >
            <div className="max-w-[1400px] mx-auto px-3 sm:px-8 lg:px-12 py-4 space-y-3">
              <form onSubmit={handleSearch} className="flex items-center gap-2 sm:gap-3">
                <div
                  className="flex-1 min-w-0 flex items-center gap-2 px-3 sm:px-4 rounded-full min-h-[44px]"
                  style={{
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <Search size={16} className="text-[var(--text-muted)] shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search manga by title, author, or slug..."
                    className="w-full min-w-0 py-2 bg-transparent text-sm outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                      aria-label="Clear search query"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="btn-accent text-xs sm:text-sm px-3.5 sm:px-5 py-2 min-h-[44px] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <span>Search</span>
                  <ArrowRight size={14} />
                </button>
              </form>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 text-xs">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)] shrink-0 mr-1">
                  <Compass size={12} /> Quick
                </span>
                {['Solo Leveling', 'One Piece', 'Jujutsu Kaisen', 'Action', 'Fantasy'].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      router.push(`/search?q=${encodeURIComponent(term)}`);
                      setActivePopover('none');
                    }}
                    className="genre-chip py-1 px-3.5 text-xs cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </header>
  );
}
