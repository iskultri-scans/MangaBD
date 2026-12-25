'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  PlusCircle,
  Tags,
  LogOut,
  FilePlus,
  Megaphone,
  Clock,
  MessageSquare,
  MoreHorizontal,
  X,
  Send,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { BrandLogo } from '@/components/layout/BrandLogo';

interface AdminSidebarProps {
  onSignOut?: () => void;
}

const navItems = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/manga', label: 'All Manga', icon: BookOpen },
  { href: '/admin/manga/add', label: 'Add Manga', icon: PlusCircle },
  { href: '/admin/chapters', label: 'Post Chapter', icon: FilePlus },
  { href: '/admin/telegram', label: 'Telegram Broadcast', icon: Send },
  { href: '/admin/genres', label: 'Genres', icon: Tags },
  { href: '/admin/blog', label: 'Blog / Announcements', icon: Megaphone },
  { href: '/admin/upcoming', label: 'Upcoming Releases', icon: Clock },
  { href: '/admin/requests', label: 'User Requests', icon: MessageSquare },
];

const mobileNavItems = [
  { href: '/admin', label: 'Home', icon: LayoutDashboard },
  { href: '/admin/manga', label: 'Manga', icon: BookOpen },
  { href: '/admin/manga/add', label: 'Add', icon: PlusCircle },
  { href: '/admin/chapters', label: 'Chapter', icon: FilePlus },
  { href: '/admin/telegram', label: 'Telegram', icon: Send },
];

const moreNavItems = [
  { href: '/admin/blog', label: 'Blog & News', icon: Megaphone },
  { href: '/admin/genres', label: 'Genres', icon: Tags },
  { href: '/admin/upcoming', label: 'Upcoming', icon: Clock },
  { href: '/admin/requests', label: 'Requests', icon: MessageSquare },
];

export function AdminSidebar({ onSignOut }: AdminSidebarProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || (href !== '/admin' && pathname.startsWith(href));

  const isMoreActive = moreNavItems.some((item) => isActive(item.href));

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:flex w-64 h-screen sticky top-0 flex-col shrink-0 border-r bg-[var(--bg-primary)]"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="px-6 h-14 flex items-center justify-between border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Link href="/admin" className="inline-flex items-center gap-2 shrink-0">
            <BrandLogo size="md" />
          </Link>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-0.5 overflow-y-auto" aria-label="Admin navigation">
          <p className="px-3 mb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Console
          </p>
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'group relative flex items-center gap-3 px-3 min-h-[42px] rounded-full text-[13px] transition-colors whitespace-nowrap',
                  active
                    ? 'bg-[#E11D48]/[0.1] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] font-medium'
                )}
              >
                <item.icon size={16} className="shrink-0" strokeWidth={active ? 2.1 : 1.75} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div
          className="p-3 border-t space-y-1"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Link
            href="/"
            className="flex items-center gap-3 px-3 min-h-[40px] rounded-full text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            <BookOpen size={15} className="shrink-0" />
            View Public Site
          </Link>
          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center gap-3 px-3 min-h-[42px] rounded-full text-[13px] font-medium w-full text-left text-red-700 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <LogOut size={16} className="shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Floating Pill Dock Navigation */}
      <nav
        aria-label="Mobile admin navigation"
        className="lg:hidden fixed inset-x-0 z-50 px-3 bottom-[calc(0.65rem+env(safe-area-inset-bottom,0px))]"
      >
        <div className="dock-glass max-w-[440px] mx-auto rounded-full px-1.5 py-1 flex items-center justify-between gap-0.5">
          {mobileNavItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-full px-1 transition-colors tactile-press',
                  active
                    ? 'text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
                )}
              >
                <item.icon size={18} strokeWidth={active ? 2.2 : 1.75} />
                <span className="text-[10px] leading-tight truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(!moreOpen)}
            aria-expanded={moreOpen}
            aria-label={moreOpen ? 'Close more menu' : 'Open more menu'}
            className={cn(
              'relative flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 min-h-[46px] rounded-full px-1 transition-colors tactile-press cursor-pointer',
              isMoreActive || moreOpen
                ? 'text-[var(--accent)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
            )}
          >
            {moreOpen ? <X size={18} /> : <MoreHorizontal size={18} />}
            <span className="text-[10px] leading-tight">{moreOpen ? 'Close' : 'More'}</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Menu Sheet */}
      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="lg:hidden fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]"
              onClick={() => setMoreOpen(false)}
            />
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="lg:hidden fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-3 right-3 z-50 rounded-2xl overflow-hidden border"
              style={{
                background: 'var(--bg-secondary)',
                borderColor: 'var(--border-strong)',
                boxShadow: 'var(--shadow-dock)',
              }}
            >
              <div className="p-2.5 space-y-0.5">
                {moreNavItems.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        'flex items-center gap-3 px-4 min-h-[46px] rounded-xl text-sm transition-colors',
                        active
                          ? 'bg-[#E11D48]/[0.1] text-[var(--accent)] font-semibold'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] font-medium'
                      )}
                    >
                      <item.icon size={17} />
                      {item.label}
                    </Link>
                  );
                })}

                <div
                  className="mt-2 pt-2 border-t space-y-0.5"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Link
                    href="/"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-3 px-4 min-h-[46px] rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <BookOpen size={17} />
                    View Public Site
                  </Link>
                  <button
                    type="button"
                    onClick={() => { setMoreOpen(false); onSignOut?.(); }}
                    className="flex items-center gap-3 px-4 min-h-[46px] rounded-xl text-sm font-medium w-full text-left text-red-700 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <LogOut size={17} />
                    Sign Out
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
