import React from 'react';
import { CheckCircle2, AlertTriangle, X, ShieldCheck } from 'lucide-react';
import type { CleanResult } from '../../shared/types';
import { formatBytes } from '../lib/format';

interface CleanResultModalProps {
  result: CleanResult | null;
  onClose: () => void;
}

export const CleanResultModal: React.FC<CleanResultModalProps> = ({ result, onClose }) => {
  if (!result) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl wm-panel border wm-border-strong shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b wm-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg wm-pill-safe border flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold wm-ink">
                {result.cancelled ? 'Sweep Stopped Early (Verified)' : 'Verified WinMaid Report'}
              </h3>
              <p className="text-[11px] wm-muted">
                Mode:{' '}
                {result.mode === 'smart'
                  ? 'Smart Safe (Direct Green + D: Quarantine)'
                  : result.mode === 'recycle'
                    ? 'Windows Recycle Bin'
                    : result.mode === 'quarantine'
                      ? 'D: Quarantine Vault (1-Click Undo)'
                      : 'Direct Delete'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg wm-hover wm-ink-2 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl wm-pill-safe border">
              <div className="text-[10px] uppercase tracking-wider font-bold">Reclaimed</div>
              <div className="text-lg font-bold wm-ink tabular-nums mt-0.5">
                {formatBytes(result.reclaimedBytes, 2)}
              </div>
            </div>
            <div className="p-3 rounded-xl wm-card border wm-border">
              <div className="text-[10px] uppercase tracking-wider wm-muted font-bold">
                Files Swept
              </div>
              <div className="text-lg font-bold wm-ink tabular-nums mt-0.5">
                {result.deletedFiles.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-xl wm-pill-warn border">
              <div className="text-[10px] uppercase tracking-wider font-bold">In-Use Skipped</div>
              <div className="text-lg font-bold wm-ink tabular-nums mt-0.5">
                {result.skippedLockedFiles.toLocaleString()}
              </div>
            </div>
          </div>

          {result.skippedLockedFiles > 0 && (
            <div className="p-3 rounded-xl wm-pill-warn border flex items-start gap-2.5 text-[11px]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {result.skippedLockedFiles.toLocaleString()} files (
                {formatBytes(result.skippedLockedBytes, 1)}) were actively locked by open apps or
                require Administrator permission and were safely skipped.
              </span>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {result.itemResults.map((item) => (
              <div
                key={item.id}
                className="px-3 py-2 rounded-lg wm-card border wm-border flex items-center justify-between text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold wm-ink truncate">{item.name}</div>
                  <div className="text-[10px] wm-muted">
                    {item.deletedFiles.toLocaleString()} cleaned
                    {item.skippedLockedFiles > 0
                      ? ` · ${item.skippedLockedFiles.toLocaleString()} locked`
                      : ''}
                  </div>
                </div>
                <div
                  className="text-right tabular-nums shrink-0 font-bold"
                  style={{ color: 'var(--safe-fg)' }}
                >
                  +{formatBytes(item.reclaimedBytes, 1)}
                </div>
              </div>
            ))}
          </div>

          {result.quarantinePath && (
            <div className="flex items-center gap-2 text-[11px] wm-ink-2">
              <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--safe-fg)' }} />
              <span>
                Backed up in Secure List &amp; Vault — restore any file with 1 click anytime.
              </span>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 wm-chrome border-t wm-border flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg wm-btn-primary font-semibold text-xs transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
