'use client';

import React from 'react';
import { Search } from 'lucide-react';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function SearchInput({ value, onChange, placeholder = 'Search manga...' }: SearchInputProps) {
  return (
    <div className="relative">
      <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-11 pr-4 py-2.5 rounded-full text-sm outline-none transition-colors border focus:border-[var(--accent)]"
        style={{
          background: 'var(--bg-subtle)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-primary)',
        }}
      />
    </div>
  );
}
