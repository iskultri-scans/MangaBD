'use client';

import React, { useEffect, useState } from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { getAllGenres, type Genre } from '@/lib/firestore';
import { Mail, Shield } from 'lucide-react';

export default function DmcaPage() {
  const [genres, setGenres] = useState<Genre[]>([]);

  useEffect(() => {
    getAllGenres().then(setGenres);
  }, []);

  const genreSlugs = genres.map((g) => ({ name: g.name, slug: g.slug }));

  return (
    <PublicLayout genres={genreSlugs}>
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
        <header
          className="pb-6 mb-8 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex items-center gap-2 text-[var(--accent)] mb-2">
            <Shield size={15} />
            <span className="text-[11px] font-medium uppercase tracking-[0.18em]">
              Legal &amp; Attribution
            </span>
          </div>
          <h1 className="font-display ink-display-crimson text-3xl sm:text-5xl font-bold tracking-[-0.03em]">
            DMCA &amp; Disclaimer
          </h1>
        </header>

        <div className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-[1.8]">
          <section
            className="py-6 first:pt-0 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[var(--text-primary)] mb-2">
              Important Notice
            </h2>
            <p>
              MangaBD does not host any manga files, scanlations, or translated content on its servers. This website functions solely as a directory and information resource for manga readers. All cover artwork, descriptions, and metadata displayed on this platform are presented for informational indexing only.
            </p>
          </section>

          <section
            className="py-6 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[var(--text-primary)] mb-2">
              External Links
            </h2>
            <p>
              The &quot;Read Now&quot; and chapter links across this site direct readers to external third-party websites. MangaBD has no control over, and assumes no responsibility for, the content, privacy policies, or practices of any third-party services. Users are encouraged to review the terms and policies of any external site they visit.
            </p>
          </section>

          <section
            className="py-6 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[var(--text-primary)] mb-2">
              Fan-Translated Content
            </h2>
            <p>
              Any fan-translated content referenced through external links is produced by independent translation groups. MangaBD does not produce, commission, or distribute fan translations. We acknowledge the original creators and copyright holders of every title and encourage supporting official licensed releases whenever available.
            </p>
          </section>

          <section className="py-6">
            <h2 className="font-display text-lg font-bold tracking-[-0.015em] text-[var(--text-primary)] mb-2">
              Takedown Requests
            </h2>
            <p>
              If you are a copyright holder or an authorized representative and believe that a link indexed on this site infringes on your rights, please contact us using the address below. We review all valid takedown notices promptly upon verification.
            </p>
            <div className="flex items-center gap-2 mt-4">
              <Mail size={16} className="text-[var(--accent)]" />
              <a
                href="mailto:dmca@mangabd.app"
                className="text-[var(--accent)] hover:underline font-semibold"
              >
                dmca@mangabd.app
              </a>
            </div>
          </section>

          <div
            className="text-center pt-6 border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <p className="text-xs text-[var(--text-muted)]">
              Created by MD MEHADI HASAN
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
