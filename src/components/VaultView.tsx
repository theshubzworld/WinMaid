import React, { useState } from 'react';
import {
  ArchiveRestore,
  Trash2,
  History,
  Sparkles,
  CheckCircle2,
  FolderOpen,
  ShieldCheck,
  ArrowRightLeft,
  Lock,
  FolderPlus,
  X,
} from 'lucide-react';
import type { VaultState } from '../../shared/types';
import { formatBytes, formatDateTime } from '../lib/format';

interface VaultViewProps {
  vault: VaultState;
  onRefreshVault: () => void;
  onToggleProtectPersonal: () => void;
  onAddProtectedPath: () => void;
  onRemoveProtectedPath: (targetPath: string) => void;
}

const BUILTIN_SECURE_FOLDERS = [
  'OneDrive - Personal',
  'Desktop',
  'Downloads',
  'Documents',
  'Pictures & Gallery',
  'Music',
  'Videos',
];

export const VaultView: React.FC<VaultViewProps> = ({
  vault,
  onRefreshVault,
  onToggleProtectPersonal,
  onAddProtectedPath,
  onRemoveProtectedPath,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleRestore = async (sessionId: string) => {
    setBusyId(sessionId);
    setNotice(null);
    try {
      const res = await window.cacheVault.vault.restoreSession(sessionId);
      setNotice(
        `Restored ${res.restoredFiles.toLocaleString()} files (${formatBytes(res.restoredBytes, 2)}) back to their original paths.`,
      );
      onRefreshVault();
    } finally {
      setBusyId(null);
    }
  };

  const handlePurge = async (sessionId: string) => {
    setBusyId(sessionId);
    setNotice(null);
    try {
      await window.cacheVault.vault.purgeSession(sessionId);
      setNotice('Quarantine session permanently purged.');
      onRefreshVault();
    } finally {
      setBusyId(null);
    }
  };

  const activeQuarantine = vault.quarantineSessions.filter((s) => !s.restored);
  const quarantinedBytes = activeQuarantine.reduce((a, b) => a + b.totalBytes, 0);

  return (
    <div className="w-full p-5 space-y-5">
      {/* Top KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl wm-panel border wm-border">
          <div
            className="flex items-center gap-2 text-xs font-semibold"
            style={{ color: 'var(--safe-fg)' }}
          >
            <Sparkles className="w-4 h-4" />
            Lifetime Verified Reclaimed
          </div>
          <div className="text-2xl font-bold wm-ink tabular-nums mt-1.5">
            {formatBytes(vault.lifetimeReclaimedBytes, 2)}
          </div>
          <div className="text-[11px] wm-muted mt-1">Across all sweeps &amp; duplicate cleans</div>
        </div>

        <div className="p-5 rounded-2xl wm-panel border wm-border">
          <div
            className="flex items-center gap-2 text-xs font-semibold"
            style={{ color: 'var(--warn-fg)' }}
          >
            <ArchiveRestore className="w-4 h-4" />
            Quarantine Vault (Undo)
          </div>
          <div className="text-2xl font-bold wm-ink tabular-nums mt-1.5">
            {formatBytes(quarantinedBytes, 2)}
          </div>
          <div className="text-[11px] wm-muted mt-1">
            {activeQuarantine.length} recoverable session{activeQuarantine.length !== 1 ? 's' : ''}
          </div>
        </div>

        <div className="p-5 rounded-2xl wm-panel border wm-border">
          <div
            className="flex items-center gap-2 text-xs font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            <ArrowRightLeft className="w-4 h-4" />
            Active Junction Offloads
          </div>
          <div className="text-2xl font-bold wm-ink tabular-nums mt-1.5">
            {vault.activeRelocations.length}
          </div>
          <div className="text-[11px] wm-muted mt-1">Offloaded from C: with 1-click rollback</div>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl wm-pill-safe border text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 2-Column Full-Width Bento Grid: Left (Secure List + Quarantine), Right (History Timeline) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-5">
          {/* Secure Protected Folder List */}
      <section className="rounded-2xl wm-panel border wm-border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4" style={{ color: 'var(--safe-fg)' }} />
              <h2 className="text-sm font-bold wm-ink">
                Secure Protected Folders (Locked Out of Cache Sweeps)
              </h2>
            </div>
            <p className="text-[11px] wm-ink-2 mt-0.5">
              Hard-blocked inside the scanning and cleaning engine. You can still opt into these
              categories intentionally inside Duplicate Hunter.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onAddProtectedPath}
              className="px-3 py-1.5 rounded-lg wm-card wm-hover border wm-border text-[11px] font-semibold wm-ink flex items-center gap-1.5 transition cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              Add Folder to Secure List
            </button>
            <button
              onClick={onToggleProtectPersonal}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                vault.protection.protectPersonalFolders ? 'wm-pill-safe' : 'wm-pill-warn'
              }`}
            >
              {vault.protection.protectPersonalFolders
                ? 'Personal Shield: ON'
                : 'Personal Shield: OFF'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {BUILTIN_SECURE_FOLDERS.map((label) => (
            <span
              key={label}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                vault.protection.protectPersonalFolders
                  ? 'wm-pill-safe'
                  : 'wm-card wm-border wm-muted line-through'
              }`}
            >
              <ShieldCheck className="w-3 h-3" />
              {label}
            </span>
          ))}
        </div>

        {vault.protection.protectedPaths.length > 0 && (
          <div className="pt-3 border-t wm-border space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider wm-muted">
              Custom Protected Folders
            </div>
            <div className="flex flex-wrap gap-2">
              {vault.protection.protectedPaths.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-medium wm-pill-accent border"
                >
                  <Lock className="w-3 h-3" />
                  <span>{p}</span>
                  <button
                    onClick={() => onRemoveProtectedPath(p)}
                    className="cursor-pointer opacity-75 hover:opacity-100"
                    title="Remove from Secure List"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Quarantine Sessions */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-bold wm-ink">Quarantine Vault (1-Click Undo)</h2>
          <p className="text-[11px] wm-muted">
            Review items and duplicates cleaned in Smart or Vault mode are safely stored off C: with
            exact restore manifests.
          </p>
        </div>

        {activeQuarantine.length === 0 ? (
          <div className="p-7 rounded-xl wm-panel border wm-border text-center space-y-1.5">
            <ShieldCheck className="w-6 h-6 wm-muted mx-auto" />
            <div className="text-xs font-medium wm-ink-2">Quarantine Vault is empty.</div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeQuarantine.map((s) => (
              <div
                key={s.sessionId}
                className="p-4 rounded-xl wm-panel border wm-border flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[13px] font-bold wm-ink">{s.label}</div>
                  <div className="text-[11px] wm-ink-2 tabular-nums mt-0.5">
                    {formatDateTime(s.timestamp)} · {s.fileCount.toLocaleString()} files ·{' '}
                    <strong style={{ color: 'var(--warn-fg)' }}>
                      {formatBytes(s.totalBytes, 2)}
                    </strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.cacheVault.system.openPath(s.quarantineDir)}
                    className="p-1.5 rounded-lg wm-card wm-hover border wm-border wm-ink-2 transition cursor-pointer"
                    title="Open Quarantine Folder"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                  <button
                    disabled={busyId === s.sessionId}
                    onClick={() => handleRestore(s.sessionId)}
                    className="px-3 py-1.5 rounded-lg wm-pill-safe border text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
                  >
                    <ArchiveRestore className="w-3.5 h-3.5" />
                    Restore All
                  </button>
                  <button
                    disabled={busyId === s.sessionId}
                    onClick={() => handlePurge(s.sessionId)}
                    className="px-3 py-1.5 rounded-lg wm-pill-danger border text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Purge
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Activity Timeline */}
        </div>

        <section className="xl:col-span-5 rounded-2xl wm-panel border wm-border p-5 space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 wm-muted" />
            <h2 className="text-sm font-bold wm-ink">Daily Caretaker History</h2>
          </div>

          {vault.history.length === 0 ? (
            <div className="p-6 rounded-xl wm-card border wm-border text-xs wm-muted">
              No cleanup actions recorded yet. Run a Daily Safe Sweep or Empty Recycle Bin to start
              your verified log.
            </div>
          ) : (
            <div className="rounded-xl wm-card border wm-border divide-y divide-[var(--hairline)] max-h-[540px] overflow-y-auto">
              {vault.history.map((h) => (
                <div key={h.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold wm-ink truncate">{h.title}</div>
                    <div className="text-[11px] wm-muted">
                      {formatDateTime(h.timestamp)} · {h.filesAffected.toLocaleString()} files
                      {h.skippedLockedFiles > 0 ? ` · ${h.skippedLockedFiles} locked skipped` : ''}
                      {h.mode ? ` · ${h.mode}` : ''}
                    </div>
                  </div>
                  <div
                    className="font-bold tabular-nums shrink-0"
                    style={{
                      color:
                        h.type === 'restore'
                          ? 'var(--ink-2)'
                          : h.type === 'relocate'
                            ? 'var(--accent)'
                            : 'var(--safe-fg)',
                    }}
                  >
                    {h.type === 'restore' ? 'Restored ' : '+'}
                    {formatBytes(h.reclaimedBytes, 2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
