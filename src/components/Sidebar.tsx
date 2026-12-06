import React from 'react';
import {
  Activity,
  Layers,
  ArrowRightLeft,
  CopyCheck,
  ShieldCheck,
  Trash2,
  ArchiveRestore,
  Flame,
  Sparkles,
  HardDrive,
} from 'lucide-react';
import type { CleanMode, NavTab } from '../../shared/types';
import { formatBytes } from '../lib/format';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  cleanMode: CleanMode;
  onChangeCleanMode: (mode: CleanMode) => void;
  safeBytes: number;
  relocatableBytes: number;
  giantsBytes: number;
  duplicateBytes: number;
  quarantineCount: number;
  lifetimeReclaimedBytes: number;
  protectPersonalFolders: boolean;
  onToggleProtectPersonal: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  cleanMode,
  onChangeCleanMode,
  safeBytes,
  relocatableBytes,
  giantsBytes,
  duplicateBytes,
  quarantineCount,
  lifetimeReclaimedBytes,
  protectPersonalFolders,
  onToggleProtectPersonal,
}) => {
  const navItems: Array<{
    id: NavTab;
    label: string;
    sub: string;
    icon: React.FC<{ className?: string }>;
    badge?: string;
    badgeClass?: string;
  }> = [
    {
      id: 'overview',
      label: 'Daily Inspector',
      sub: 'Delta, drives & quick sweep',
      icon: Activity,
      badge: safeBytes > 0 ? formatBytes(safeBytes, 1) : undefined,
      badgeClass: 'wm-pill-safe',
    },
    {
      id: 'appdata',
      label: 'App & Cache Map',
      sub: 'Who creates what & use case',
      icon: Layers,
    },
    {
      id: 'relocator',
      label: 'C: → D: Offloader',
      sub: 'Move AI & dev caches safely',
      icon: ArrowRightLeft,
      badge: relocatableBytes > 0 ? formatBytes(relocatableBytes, 1) : undefined,
      badgeClass: 'wm-pill-accent',
    },
    {
      id: 'giants',
      label: 'Hidden Giants',
      sub: 'Hibernate, WinSxS & WSL2',
      icon: HardDrive,
      badge: giantsBytes > 0 ? formatBytes(giantsBytes, 1) : undefined,
      badgeClass: 'wm-pill-warn',
    },
    {
      id: 'duplicates',
      label: 'Duplicate Hunter',
      sub: 'Categorized BLAKE2b scan',
      icon: CopyCheck,
      badge: duplicateBytes > 0 ? formatBytes(duplicateBytes, 1) : undefined,
      badgeClass: 'wm-pill-warn',
    },
    {
      id: 'vault',
      label: 'Secure List & Vault',
      sub: 'Protected folders & undo',
      icon: ShieldCheck,
      badge: quarantineCount > 0 ? `${quarantineCount}` : undefined,
      badgeClass: 'wm-pill-accent',
    },
  ];

  const modes: Array<{
    id: CleanMode;
    label: string;
    tip: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    {
      id: 'smart',
      label: 'Smart',
      tip: 'Instant parallel sweep for Safe caches (immediate C: space) + D: Quarantine undo for Review & Duplicates',
      icon: Sparkles,
    },
    {
      id: 'quarantine',
      label: 'Vault',
      tip: 'Move all cleaned files to D: Quarantine Vault with 1-click Restore',
      icon: ArchiveRestore,
    },
    {
      id: 'recycle',
      label: 'Recycle',
      tip: 'Send cleaned folders to Windows Recycle Bin',
      icon: Trash2,
    },
    {
      id: 'permanent',
      label: 'Direct',
      tip: 'Delete immediately without Quarantine or Recycle Bin',
      icon: Flame,
    },
  ];

  return (
    <aside className="w-[252px] shrink-0 wm-chrome border-r wm-border flex flex-col justify-between p-3 select-none">
      <div className="space-y-1">
        <div className="px-2.5 pt-1 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] wm-muted">
          Daily Caretaker
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition cursor-pointer border ${
                active
                  ? 'wm-pill-accent font-semibold'
                  : 'border-transparent wm-ink-2 wm-hover'
              }`}
            >
              <Icon
                className="w-4 h-4 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className={`text-[13px] truncate ${active ? 'wm-ink font-semibold' : 'font-medium'}`}>
                    {item.label}
                  </span>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border tabular-nums shrink-0 ${item.badgeClass}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <div className="text-[11px] wm-muted truncate">{item.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Secure Folders Shield + Clean Mode + Lifetime Reclaimed */}
      <div className="space-y-2.5 pt-3 border-t wm-border">
        <button
          onClick={onToggleProtectPersonal}
          className={`w-full text-left px-3 py-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
            protectPersonalFolders ? 'wm-pill-safe' : 'wm-pill-warn'
          }`}
          title="Locks OneDrive, Desktop, Downloads, Documents, Pictures/Gallery, Music & Videos out of cache sweeps"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Secure Folders</span>
            </div>
            <div className="text-[10px] opacity-85 truncate mt-0.5">
              {protectPersonalFolders
                ? 'Downloads, OneDrive & 6 safe'
                : 'Personal folder shield paused'}
            </div>
          </div>
          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-black/10 shrink-0">
            {protectPersonalFolders ? 'ON' : 'OFF'}
          </span>
        </button>

        <div className="px-0.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] wm-muted mb-1.5 flex items-center justify-between">
            <span>Sweep Mode</span>
            <span className="text-[10px] font-semibold normal-case" style={{ color: 'var(--accent)' }}>
              {cleanMode === 'smart'
                ? 'Fast + Safe'
                : cleanMode === 'permanent'
                  ? 'Direct'
                  : 'Undoable'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl wm-well border wm-border">
            {modes.map((m) => {
              const Icon = m.icon;
              const selected = cleanMode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => onChangeCleanMode(m.id)}
                  className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                    selected
                      ? m.id === 'permanent'
                        ? 'wm-pill-danger'
                        : 'wm-pill-accent'
                      : 'border-transparent wm-muted hover:wm-ink'
                  }`}
                  title={m.tip}
                >
                  <Icon className="w-3.5 h-3.5 mb-0.5" />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-3 rounded-xl wm-card border wm-border">
          <div className="flex items-center gap-1.5 text-[11px] wm-muted mb-0.5">
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>Lifetime Verified Reclaimed</span>
          </div>
          <div className="text-lg font-bold wm-ink tabular-nums tracking-tight">
            {formatBytes(lifetimeReclaimedBytes, 2)}
          </div>
          <div className="text-[10px] wm-muted mt-0.5">
            Local-first · Zero fake estimates
          </div>
        </div>
      </div>
    </aside>
  );
};
