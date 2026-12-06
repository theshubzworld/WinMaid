import React from 'react';
import { Minus, Square, Copy, X, RefreshCw, HardDrive } from 'lucide-react';
import { BRAND } from '../../shared/brand';
import type { DriveInfo, ThemeId } from '../../shared/types';
import { formatBytes, STUDIO_THEMES } from '../lib/format';
import { BrandMark } from './BrandMark';

interface TitleBarProps {
  sysDrive?: DriveInfo;
  theme: ThemeId;
  onChangeTheme: (t: ThemeId) => void;
  isScanning: boolean;
  isMaximized: boolean;
  onRescan: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  sysDrive,
  theme,
  onChangeTheme,
  isScanning,
  isMaximized,
  onRescan,
}) => {
  const isCritical =
    sysDrive && (sysDrive.percentUsed >= 88 || sysDrive.freeBytes < 25 * 1024 ** 3);

  return (
    <header className="app-drag h-12 flex items-center justify-between px-4 wm-chrome border-b wm-border select-none shrink-0">
      {/* Left Brand Mark + Wordmark */}
      <div className="flex items-center gap-2.5">
        <BrandMark size={24} />
        <div className="flex items-baseline gap-2">
          <span className="text-[14px] font-bold tracking-tight wm-ink">
            Win<span style={{ color: 'var(--accent)' }}>Maid</span>
          </span>
          <span className="text-[11px] wm-muted hidden md:inline">{BRAND.tagline}</span>
        </div>
      </div>

      {/* Right Controls: 4-Theme Switcher + Drive Health + Rescan + Window Buttons */}
      <div className="app-no-drag flex items-center gap-2.5">
        {/* 4 Cozy Studio Themes Switcher */}
        <div
          className="flex items-center gap-1 px-1.5 py-1 rounded-full wm-well border wm-border"
          title="Switch Studio Theme (Paper, Matcha, Carbon Dark, Midnight Espresso)"
        >
          {STUDIO_THEMES.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onChangeTheme(t.id)}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  active ? 'wm-card wm-ink shadow-xs' : 'wm-muted hover:wm-ink'
                }`}
                style={
                  active
                    ? { boxShadow: '0 0 0 1px var(--accent-border)' }
                    : undefined
                }
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: t.swatch,
                    boxShadow: `inset 0 0 0 1px ${t.ring}`,
                  }}
                />
                <span className="hidden lg:inline">{t.label}</span>
              </button>
            );
          })}
        </div>

        {sysDrive && (
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border tabular-nums ${
              isCritical ? 'wm-pill-danger' : 'wm-panel wm-ink-2 wm-border'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>
              {sysDrive.letter}: {formatBytes(sysDrive.freeBytes, 1)} free
            </span>
          </div>
        )}

        <button
          onClick={onRescan}
          disabled={isScanning}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold wm-card wm-hover border wm-border wm-ink transition disabled:opacity-50 cursor-pointer"
          title="Run Daily Inspection Scan"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`}
            style={{ color: 'var(--accent)' }}
          />
          <span>{isScanning ? 'Scanning…' : 'Inspect'}</span>
        </button>

        <div className="w-px h-4 bg-[var(--hairline-strong)] mx-0.5" />

        <div className="flex items-center">
          <button
            onClick={() => window.cacheVault.window.minimize()}
            className="w-8 h-7 flex items-center justify-center rounded-md wm-hover wm-ink-2 hover:wm-ink transition cursor-pointer"
            aria-label="Minimize"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => window.cacheVault.window.toggleMaximize()}
            className="w-8 h-7 flex items-center justify-center rounded-md wm-hover wm-ink-2 hover:wm-ink transition cursor-pointer"
            aria-label="Maximize"
          >
            {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
          </button>
          <button
            onClick={() => window.cacheVault.window.close()}
            className="w-8 h-7 flex items-center justify-center rounded-md hover:bg-rose-500 hover:text-white wm-ink-2 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
