import React from 'react';
import Link from 'next/link';
import { Facebook, Send, ArrowUpRight } from 'lucide-react';
import { SITE_CONFIG } from '@/lib/config';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  genres: { name: string; slug: string }[];
}

export function Footer({ genres }: FooterProps) {
  return (
    <footer
      className="mt-auto border-t"
      style={{
        background: 'var(--bg-primary)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {/* Brand Column */}
          <div>
            <Link href="/" className="inline-block mb-3.5">
              <BrandLogo size="md" />
            </Link>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6 max-w-xs">
              {SITE_CONFIG.description}
            </p>
            <div className="flex items-center gap-2.5">
              <a
                href={SITE_CONFIG.social.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <Send size={13} />
                Telegram
              </a>
              <a
                href={SITE_CONFIG.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-tactile-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <Facebook size={13} />
                Facebook
              </a>
            </div>
          </div>

          {/* Directory Links */}
          <div>
            <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-4">
              Directory
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/browse" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Browse Catalog</Link></li>
              <li><Link href="/bookmarks" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Saved Bookmarks</Link></li>
              <li><Link href="/blog" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Journal &amp; Releases</Link></li>
              <li><Link href="/requests" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Manga Requests</Link></li>
              <li><Link href="/search" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Search Archive</Link></li>
            </ul>
          </div>

          {/* Curated Genres */}
          <div>
            <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-4">
              Genres
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              {genres.slice(0, 8).map((genre) => (
                <Link
                  key={genre.slug}
                  href={`/genre/${genre.slug}`}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors truncate"
                >
                  {genre.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Community Dispatch */}
          <div>
            <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-4">
              Community
            </h3>
            <div className="space-y-0 text-sm">
              <a
                href={SITE_CONFIG.social.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between py-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <span>Telegram Channel</span>
                <ArrowUpRight size={14} />
              </a>
              <a
                href={SITE_CONFIG.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between py-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <span>Facebook Community</span>
                <ArrowUpRight size={14} />
              </a>
            </div>
          </div>
        </div>

        <div
          className="mt-12 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p>
            &copy; {new Date().getUTCFullYear()} {SITE_CONFIG.name}. All directory metadata remains property of respective publishers.
          </p>
          <div className="flex items-center gap-5">
            <Link href="/dmca" className="hover:text-[var(--text-primary)] transition-colors">
              DMCA &amp; Disclaimer
            </Link>
            <span>Curated by {SITE_CONFIG.creator}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
