'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sun, Maximize2, RotateCcw, Rows2 } from 'lucide-react';

export type ReaderWidthMode = 'full' | 'balanced' | 'compact';
export type ReaderCanvasTone = 'deep-ink' | 'oled' | 'charcoal';

export interface ReaderSettings {
  widthMode: ReaderWidthMode;
  canvasTone: ReaderCanvasTone;
  brightness: number; // 60 - 100
  pageGap: boolean; // false = seamless 0px (default), true = slight gap
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  widthMode: 'balanced',
  canvasTone: 'deep-ink',
  brightness: 100,
  pageGap: false,
};

export const READER_CANVAS_HEX: Record<ReaderCanvasTone, string> = {
  'deep-ink': '#060608',
  oled: '#000000',
  charcoal: '#141418',
};

export const READER_SETTINGS_STORAGE_KEY = 'mangabd-reader-settings-v1';

interface ReaderSettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ReaderSettings;
  onChange: (next: ReaderSettings) => void;
}

const WIDTH_OPTIONS: { id: ReaderWidthMode; label: string; hint: string }[] = [
  { id: 'full', label: 'Full', hint: 'Edge-to-edge' },
  { id: 'balanced', label: 'Balanced', hint: 'Optimal' },
  { id: 'compact', label: 'Compact', hint: 'Centered' },
];

const TONE_OPTIONS: { id: ReaderCanvasTone; label: string; swatch: string }[] = [
  { id: 'deep-ink', label: 'Deep Ink', swatch: '#060608' },
  { id: 'oled', label: 'Pure OLED', swatch: '#000000' },
  { id: 'charcoal', label: 'Charcoal', swatch: '#141418' },
];

export function ReaderSettingsSheet({
  isOpen,
  onClose,
  settings,
  onChange,
}: ReaderSettingsSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const update = <K extends keyof ReaderSettings>(key: K, value: ReaderSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const isDefault =
    settings.widthMode === DEFAULT_READER_SETTINGS.widthMode &&
    settings.canvasTone === DEFAULT_READER_SETTINGS.canvasTone &&
    settings.brightness === DEFAULT_READER_SETTINGS.brightness &&
    settings.pageGap === DEFAULT_READER_SETTINGS.pageGap;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Dim backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            data-reader-chrome="true"
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Mobile bottom sheet / Desktop centered compact popover */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Reader display settings"
            data-reader-chrome="true"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed z-50 inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:inset-x-auto sm:bottom-auto sm:top-16 sm:right-5 sm:w-[340px] rounded-2xl overflow-hidden text-white"
            style={{
              background: 'rgba(10, 10, 14, 0.9)',
              backdropFilter: 'blur(24px) saturate(140%)',
              WebkitBackdropFilter: 'blur(24px) saturate(140%)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.78)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-100">
                  Reader Settings
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {!isDefault && (
                  <button
                    type="button"
                    onClick={() => onChange(DEFAULT_READER_SETTINGS)}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-full text-[11px] font-medium text-zinc-300 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] transition-colors cursor-pointer"
                  >
                    <RotateCcw size={11} />
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close reader settings"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Width / Fit Mode */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
                  <Maximize2 size={12} />
                  <span>Width / Fit</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full bg-white/[0.04] border border-white/[0.07]">
                  {WIDTH_OPTIONS.map((opt) => {
                    const active = settings.widthMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('widthMode', opt.id)}
                        className={`min-h-[36px] px-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#E11D48] text-white'
                            : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                        }`}
                        title={opt.hint}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Canvas Tone */}
              <div className="space-y-2">
                <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
                  Canvas Tone
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {TONE_OPTIONS.map((opt) => {
                    const active = settings.canvasTone === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('canvasTone', opt.id)}
                        className={`min-h-[40px] px-2 rounded-full border text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#E11D48]/60 bg-[#E11D48]/[0.12] text-white'
                            : 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/[0.2]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                          style={{ background: opt.swatch }}
                        />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Night Brightness Slider */}
              <div className="space-y-2 pt-1 border-t border-white/[0.07]">
                <div className="flex items-center justify-between pt-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
                    <Sun size={12} />
                    Night Brightness
                  </span>
                  <span className="font-mono-num tabular-nums text-xs font-semibold text-zinc-100">
                    {settings.brightness}%
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={100}
                  step={5}
                  value={settings.brightness}
                  onChange={(e) => update('brightness', Number(e.target.value))}
                  aria-label="Night reading brightness"
                  className="w-full h-1.5 rounded-full appearance-none bg-white/[0.12] accent-[#E11D48] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] font-mono-num text-zinc-500">
                  <span>60%</span>
                  <span>80%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Page Gap Toggle */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.07]">
                <div className="flex items-center gap-2 min-w-0">
                  <Rows2 size={14} className="text-zinc-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-100">Page Gap</p>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {settings.pageGap ? 'Slight spacing between pages' : 'Seamless 0px webtoon strip'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.pageGap}
                  aria-label="Toggle spacing between pages"
                  onClick={() => update('pageGap', !settings.pageGap)}
                  className={`relative shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
                    settings.pageGap
                      ? 'bg-[#E11D48] border-[#E11D48]'
                      : 'bg-white/[0.08] border-white/[0.14]'
                  }`}
                >
                  <span
                    className={`block w-4.5 h-4.5 rounded-full bg-white transition-transform duration-150 ${
                      settings.pageGap ? 'translate-x-[21px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
