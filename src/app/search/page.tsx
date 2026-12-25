'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { MangaGrid } from '@/components/manga/MangaGrid';
import { SearchInput } from '@/components/browse/SearchInput';
import { useDebounce } from '@/hooks/useDebounce';
import { useContentMode } from '@/context/ContentModeContext';
import { searchManga, getAllGenres, type Manga, type Genre } from '@/lib/firestore';

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Manga[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [searching, setSearching] = useState(false);
  const fetchIdRef = useRef(0);

  const debouncedQuery = useDebounce(query, 300);
  const hasQuery = debouncedQuery.trim().length > 0;
  const { filterByMode } = useContentMode();

  useEffect(() => {
    getAllGenres().then(setGenres);
  }, []);

  useEffect(() => {
    if (!hasQuery) return;

    const currentFetchId = ++fetchIdRef.current;
    setSearching(true);
    searchManga(debouncedQuery)
      .then((data) => {
        if (currentFetchId === fetchIdRef.current) {
          setResults(data);
          setSearching(false);
        }
      })
      .catch((err) => {
        if (currentFetchId === fetchIdRef.current) {
          console.error(err);
          setSearching(false);
        }
      });
  }, [debouncedQuery, hasQuery]);

  // Family Mode: filter out adult manga
  const displayResults = hasQuery ? filterByMode(results) : [];

  const genreSlugs = genres.map((g) => ({ name: g.name, slug: g.slug }));

  return (
    <PublicLayout genres={genreSlugs}>
      <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-12">
        <header
          className="pb-6 mb-7 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--accent)] mb-2">
            Index Lookup
          </p>
          <h1 className="font-display ink-display-crimson text-3xl sm:text-5xl font-bold tracking-[-0.03em]">
            Search Manga
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-xl">
            Search across titles, alternate editions, and creators.
          </p>
        </header>

        <div className="max-w-xl mb-8">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search by title, author, or alternate name..."
          />
        </div>

        {hasQuery ? (
          <>
            <p className="font-mono-num text-xs text-[var(--text-muted)] mb-5">
              {searching
                ? 'Searching catalog...'
                : `${displayResults.length} result${displayResults.length !== 1 ? 's' : ''} for "${debouncedQuery}"`}
            </p>
            <MangaGrid
              manga={displayResults}
              loading={searching}
              emptyTitle={`No results found for "${debouncedQuery}"`}
              emptyMessage="Try a different search term or browse the full directory."
            />
          </>
        ) : (
          <div
            className="border-y py-20 px-6 text-center"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="w-12 h-12 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center mx-auto mb-4 text-[var(--text-muted)]">
              <Search size={19} strokeWidth={1.8} />
            </div>
            <p className="font-display text-lg font-semibold text-[var(--text-primary)] mb-1">
              Start typing to search
            </p>
            <p className="text-sm text-[var(--text-muted)]">
              Enter a manga title, series slug, or creator name above.
            </p>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchContent />
    </Suspense>
  );
}
