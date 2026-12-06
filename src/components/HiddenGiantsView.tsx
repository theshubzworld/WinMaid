import React, { useState } from 'react';
import {
  ShieldAlert,
  Terminal,
  HardDrive,
  FolderOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  Sparkles,
  Power,
  Layers,
} from 'lucide-react';
import type { HiddenGiantItem, MacroSegment } from '../../shared/types';
import { formatBytes } from '../lib/format';

interface HiddenGiantsViewProps {
  giants: HiddenGiantItem[];
  macroMap: MacroSegment[];
  isRefreshing: boolean;
  onRefreshGiants: () => void;
}

export const HiddenGiantsView: React.FC<HiddenGiantsViewProps> = ({
  giants,
  macroMap,
  isRefreshing,
  onRefreshGiants,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRunAction = async (item: HiddenGiantItem) => {
    if (item.actionType === 'info_only') return;
    setBusyId(item.id);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await window.cacheVault.system.runGiantAction(item.actionType, item.path);
      setStatusMsg(res.message);
      if (item.actionType === 'disable_hibernate' || item.actionType === 'enable_hibernate') {
        setTimeout(() => onRefreshGiants(), 2500);
      }
    } catch (err: unknown) {
      setErrorMsg(
        (err as Error)?.message ||
          'Action cancelled or Administrator UAC prompt was declined.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const totalGiantBytes = giants.reduce((a, b) => a + b.sizeBytes, 0);

  return (
    <div className="w-full p-5 space-y-5">
      {/* Header Banner */}
      <section className="rounded-2xl wm-panel border wm-border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full wm-pill-warn border text-[11px] font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Official Microsoft Windows Commands Only · Zero Hacks</span>
          </div>
          <h1 className="text-xl font-bold wm-ink tracking-tight">
            Windows Hidden Giants ({formatBytes(totalGiantBytes, 1)} detected)
          </h1>
          <p className="text-xs wm-ink-2 max-w-3xl leading-relaxed">
            These multi-GB kernel files, Windows Update component stores, and WSL2/Docker virtual
            disks live outside normal cache folders. WinMaid measures their real sizes, explains
            each trade-off honestly, and launches only official elevated Windows tools.
          </p>
        </div>

        <button
          onClick={onRefreshGiants}
          disabled={isRefreshing}
          className="px-4 py-2 rounded-xl wm-card wm-hover border wm-border text-xs font-semibold wm-ink shrink-0 cursor-pointer disabled:opacity-50 flex items-center gap-2"
          title="Fast targeted refresh — only re-checks drives & Hidden Giants (skips AppData/Program Files)"
        >
          {isRefreshing && <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--accent)' }} />}
          <span>{isRefreshing ? 'Refreshing Giants…' : 'Refresh Real Sizes'}</span>
        </button>
      </section>

      {statusMsg && (
        <div className="p-3.5 rounded-xl wm-pill-safe border text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl wm-pill-danger border text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Full C: Macro Breakdown */}
      {macroMap.length > 0 && (
        <section className="rounded-2xl wm-panel border wm-border p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold wm-ink flex items-center gap-2">
                <Layers className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Complete C: Storage Macro Map
              </h2>
              <p className="text-[11px] wm-muted">
                Every major bucket consuming used space on C: — AppData, Programs, Windows,
                Personal Folders, Kernel Files &amp; Virtual Disks
              </p>
            </div>
          </div>

          <div className="h-3.5 rounded-full wm-track overflow-hidden flex gap-0.5">
            {macroMap.map((seg) => (
              <div
                key={seg.id}
                style={{
                  width: `${Math.max(1.5, seg.percentOfUsed)}%`,
                  backgroundColor: seg.colorVar,
                }}
                title={`${seg.label}: ${formatBytes(seg.sizeBytes, 1)} (${seg.percentOfUsed}%)`}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
            {macroMap.map((seg) => (
              <div
                key={seg.id}
                className="p-2.5 rounded-xl wm-card border wm-border space-y-1"
                title={seg.description}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold wm-ink truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.colorVar }}
                  />
                  <span className="truncate">{seg.label}</span>
                </div>
                <div className="text-sm font-bold wm-ink tabular-nums">
                  {formatBytes(seg.sizeBytes, 1)}
                </div>
                <div className="text-[10px] wm-muted tabular-nums">{seg.percentOfUsed}% of C:</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Hidden Giants 2-Column Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {giants.map((item) => {
          const isInfo = item.actionType === 'info_only';
          const isBusy = busyId === item.id;

          return (
            <div
              key={item.id}
              className="p-5 rounded-2xl wm-panel border wm-border flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold wm-ink">{item.name}</span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                          isInfo
                            ? 'wm-pill-danger'
                            : item.kind === 'hiberfil' && item.sizeBytes === 0
                              ? 'wm-pill-safe'
                              : 'wm-pill-warn'
                        }`}
                      >
                        {item.reclaimableHint}
                      </span>
                    </div>
                    <div className="text-[10.5px] font-mono wm-muted mt-1 break-all">
                      {item.path}
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-lg font-bold wm-ink">
                      {item.sizeBytes > 0 ? formatBytes(item.sizeBytes, 2) : '0 B'}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl wm-card border wm-border space-y-1.5 text-xs">
                  <p className="wm-ink-2 leading-relaxed">
                    <strong className="wm-ink">Why it exists:</strong> {item.explanation}
                  </p>
                  <p className="wm-muted leading-relaxed">
                    <strong className="wm-ink-2">Safety &amp; Trade-off:</strong> {item.tradeoff}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t wm-border">
                <div className="flex items-center gap-1.5 text-[11px] wm-muted">
                  {item.requiresAdmin ? (
                    <>
                      <Terminal className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>Launches official elevated Windows tool</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" style={{ color: 'var(--safe-fg)' }} />
                      <span>Read-only visibility for peace of mind</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.kind !== 'hiberfil' && item.kind !== 'pagefile' && (
                    <button
                      onClick={() => window.cacheVault.system.openPath(item.path)}
                      className="p-2 rounded-lg wm-card wm-hover border wm-border wm-ink-2 transition cursor-pointer"
                      title="Open in Explorer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isInfo ? (
                    <span className="px-3 py-1.5 rounded-lg wm-card border wm-border text-[11px] font-semibold wm-muted flex items-center gap-1.5">
                      <HardDrive className="w-3.5 h-3.5" />
                      {item.actionLabel}
                    </span>
                  ) : (
                    <button
                      disabled={isBusy}
                      onClick={() => handleRunAction(item)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-45 ${
                        item.actionType === 'enable_hibernate'
                          ? 'wm-card wm-hover border wm-border wm-ink'
                          : 'wm-btn-primary'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : item.kind === 'hiberfil' ? (
                        <Power className="w-3.5 h-3.5" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{item.actionLabel}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
