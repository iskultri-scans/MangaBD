'use client';

import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Shield, ShieldCheck, ChevronDown, Check } from 'lucide-react';
import { useContentMode, type ContentMode } from '@/context/ContentModeContext';
import { SITE_CONFIG } from '@/lib/config';

interface ContentModeToggleProps {
  isOpen?: boolean;
  onToggle?: () => void;
  onClose?: () => void;
}

export function ContentModeToggle({ isOpen, onToggle, onClose }: ContentModeToggleProps) {
  const { mode, setMode } = useContentMode();
  const [internalOpen, setInternalOpen] = useState(false);

  const open = isOpen !== undefined ? isOpen : internalOpen;
  const closeMenu = () => {
    if (onClose) onClose();
    else setInternalOpen(false);
  };
  const toggleMenu = () => {
    if (onToggle) onToggle();
    else setInternalOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open]);

  if (!SITE_CONFIG.features.adultModeEnabled) {
    return null;
  }

  const isFamily = mode === 'family';

  const options: { value: ContentMode; label: string; subtitle: string; icon: React.ReactNode }[] = [
    {
      value: 'family',
      label: 'Family Mode',
      subtitle: 'Safe browsing (18+ hidden)',
      icon: <ShieldCheck size={16} className="text-emerald-500" />,
    },
    {
      value: 'adult',
      label: 'Adult Mode (18+)',
      subtitle: 'Show mature titles',
      icon: <Shield size={16} className="text-[var(--accent)]" />,
    },
  ];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggleMenu}
        className={`flex items-center gap-1.5 px-3 min-h-[38px] rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
          isFamily
            ? 'border-[var(--border-hairline)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
            : 'border-[#E11D48]/40 bg-[#E11D48]/[0.1] text-[var(--accent)]'
        }`}
        aria-label={`Content mode: ${isFamily ? 'Family Mode' : 'Adult Mode 18+'}`}
        aria-expanded={open}
        aria-haspopup="menu"
        title={`Current mode: ${isFamily ? 'Family Mode' : 'Adult Mode (18+)'}`}
      >
        {isFamily ? <EyeOff size={15} /> : <Eye size={15} />}
        <span className="hidden sm:inline">{isFamily ? 'Family' : '18+'}</span>
        <ChevronDown
          size={12}
          className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-[70] bg-black/25 sm:bg-transparent"
            onClick={closeMenu}
            aria-hidden="true"
          />

          <div
            role="menu"
            className="fixed left-3 right-3 top-[62px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64 rounded-2xl overflow-hidden z-[80]"
            style={{
              background: 'var(--glass-bg)',
              backdropFilter: 'blur(24px) saturate(140%)',
              WebkitBackdropFilter: 'blur(24px) saturate(140%)',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow-dock)',
            }}
          >
            <div className="p-2">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)] px-3 py-1.5 font-semibold">
                Reading Filter
              </p>

              <div className="space-y-0.5">
                {options.map((opt) => {
                  const active = mode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setMode(opt.value);
                        closeMenu();
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer ${
                        active ? 'bg-[#E11D48]/[0.09]' : ''
                      }`}
                    >
                      <span className="shrink-0">{opt.icon}</span>
                      <span className="block flex-1 min-w-0">
                        <span
                          className="block text-xs font-semibold truncate"
                          style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                        >
                          {opt.label}
                        </span>
                        <span className="block text-[11px] text-[var(--text-muted)] truncate">
                          {opt.subtitle}
                        </span>
                      </span>
                      {active && <Check size={14} className="text-[var(--accent)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
