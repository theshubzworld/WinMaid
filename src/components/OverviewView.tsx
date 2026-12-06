import React from 'react';
import {
  ShieldCheck,
  Sparkles,
  HardDrive,
  ArrowRight,
  AlertTriangle,
  Cpu,
  FolderOpen,
  Layers,
  CheckCircle2,
  Loader2,
  Trash2,
  TrendingUp,
  ArrowRightLeft,
  BookOpen,
  ListChecks,
  Gauge,
} from 'lucide-react';
import type {
  CleanMode,
  CleanTarget,
  FullScanResult,
  NavTab,
  PlaybookStep,
  ScanProgressEvent,
} from '../../shared/types';
import {
  formatBytes,
  formatRelativeTime,
  formatSignedBytes,
  VERDICT_PILL,
} from '../lib/format';

interface OverviewViewProps {
  scan: FullScanResult | null;
  isScanning: boolean;
  scanProgress: ScanProgressEvent | null;
  isCleaning: boolean;
  isEmptyingBin: boolean;
  cleanMode: CleanMode;
  onRunSafeClean: () => void;
  onExecuteClean: (targets: CleanTarget[]) => void;
  onQuickRelocate: (folder: { name: string; sourcePath: string; envVarName?: string }) => void;
  onEmptyRecycleBin: () => void;
  onNavigate: (tab: NavTab) => void;
  onRescan: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  scan,
  isScanning,
  scanProgress,
  isCleaning,
  isEmptyingBin,
  cleanMode,
  onRunSafeClean,
  onExecuteClean,
  onQuickRelocate,
  onEmptyRecycleBin,
  onNavigate,
  onRescan,
}) => {
  if (!scan && isScanning) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-10 text-center">
        <div className="w-16 h-16 rounded-2xl wm-pill-accent border flex items-center justify-center mb-5">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
        <h2 className="text-xl font-bold wm-ink tracking-tight">
          Running Daily Storage Inspection
        </h2>
        <p className="text-sm wm-ink-2 mt-1.5 max-w-md">
          {scanProgress?.message ||
            'Inspecting drives, AppData creators, AI/Dev caches, and Recycle Bin…'}
        </p>
        <div className="w-96 max-w-full h-2 wm-track rounded-full overflow-hidden mt-6">
          <div
            className="h-full transition-all duration-300 rounded-full"
            style={{
              width: `${Math.max(8, scanProgress?.percent ?? 15)}%`,
              backgroundColor: 'var(--accent)',
            }}
          />
        </div>
        <span className="text-xs wm-muted mt-2 tabular-nums">
          {scanProgress?.percent ?? 15}% · Measuring real filesystem bytes
        </span>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-10 text-center">
        <button
          onClick={onRescan}
          className="px-5 py-2.5 rounded-xl wm-btn-primary font-semibold text-sm transition cursor-pointer"
        >
          Start Daily Inspection
        </button>
      </div>
    );
  }

  const safeItems = scan.items.filter((i) => i.tier === 'safe' && !i.isJunction && i.sizeBytes > 0);
  const safeCleanableBytes = safeItems.reduce((a, b) => a + b.sizeBytes, 0);
  const heavyAppDataRelocatable = scan.appDataFolders
    .filter((f) => f.relocatable && !f.isJunction)
    .reduce((a, b) => a + b.sizeBytes, 0);
  const totalOffloadableBytes = Math.max(scan.totals.relocatableBytes, heavyAppDataRelocatable);
  const topAppData = scan.appDataFolders.slice(0, 10);
  const maxAppDataSize = topAppData[0]?.sizeBytes || 1;
  const delta = scan.dailyDelta;

  const handlePlaybookAction = (step: PlaybookStep) => {
    if (step.actionKind === 'safe_sweep') onRunSafeClean();
    else if (step.actionKind === 'empty_bin') onEmptyRecycleBin();
    else if (step.actionKind === 'nav_relocator') onNavigate('relocator');
    else if (step.actionKind === 'nav_giants') onNavigate('giants');
    else onNavigate('appdata');
  };

  // Build crisp SVG polyline points for C: free space history sparkline
  const sparkPoints = (() => {
    const pts = delta.snapshotHistory;
    if (pts.length < 2) return null;
    const vals = pts.map((p) => p.cDriveFreeBytes);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = Math.max(1, max - min);
    return pts
      .map((p, i) => {
        const x = (i / (pts.length - 1)) * 220;
        const y = 34 - ((p.cDriveFreeBytes - min) / span) * 26;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  const playbookTotalBytes = scan.playbook.reduce((a, b) => a + b.potentialBytes, 0);

  return (
    <div className="w-full p-5 space-y-5">
      {/* FULL-WIDTH DAILY CHECK-IN COMMAND BAR */}
      <section className="rounded-2xl wm-panel border wm-border p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full wm-pill-accent border text-[11px] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Daily Inspector · Verified Real Bytes ({(scan.durationMs / 1000).toFixed(1)}s)
              </span>
              {delta.hasPrevious && delta.previousScanAt ? (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold tabular-nums ${
                    delta.cDriveFreeDeltaBytes >= 0 ? 'wm-pill-safe' : 'wm-pill-warn'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Since {formatRelativeTime(delta.previousScanAt)}: C: free{' '}
                  {formatSignedBytes(delta.cDriveFreeDeltaBytes, 1)}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full wm-card border wm-border text-[11px] font-medium wm-muted">
                  Baseline saved — daily growth delta active
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight wm-ink">
              <span style={{ color: 'var(--safe-fg)' }} className="tabular-nums">
                {formatBytes(safeCleanableBytes, 2)}
              </span>{' '}
              ready for a safe daily sweep
            </h1>
            <p className="text-[12.5px] wm-ink-2 leading-relaxed">
              Plus{' '}
              <strong style={{ color: 'var(--accent)' }} className="tabular-nums">
                {formatBytes(totalOffloadableBytes, 2)}
              </strong>{' '}
              in heavy AppData &amp; AI caches movable to D: without deleting anything, and{' '}
              <strong style={{ color: 'var(--warn-fg)' }} className="tabular-nums">
                {formatBytes(scan.recycleBin.sizeBytes, 2)}
              </strong>{' '}
              in Recycle Bin. Personal folders stay locked safe.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-[10px] uppercase tracking-wider wm-muted font-bold">
                Active Sweep Mode
              </div>
              <div className="text-xs wm-ink font-semibold">
                {cleanMode === 'smart'
                  ? 'Smart Safe (Instant C: Free)'
                  : cleanMode === 'recycle'
                    ? 'Windows Recycle Bin'
                    : cleanMode === 'quarantine'
                      ? 'D: Quarantine Vault (Undo)'
                      : 'Direct Delete'}
              </div>
            </div>
            <button
              onClick={onRunSafeClean}
              disabled={isCleaning || safeCleanableBytes === 0}
              className="px-5 py-3 rounded-xl wm-btn-primary active:scale-[0.99] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-45 cursor-pointer shadow-sm"
            >
              {isCleaning ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {isCleaning
                  ? 'Sweeping…'
                  : safeCleanableBytes > 0
                    ? `Daily Safe Sweep (${formatBytes(safeCleanableBytes, 1)})`
                    : 'All Safe Caches Spotless'}
              </span>
            </button>
          </div>
        </div>

        {/* Daily Growing Movers Strip */}
        {delta.topGrowingFolders.length > 0 && (
          <div className="p-3 rounded-xl wm-card border wm-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold wm-ink">
              <TrendingUp className="w-4 h-4" style={{ color: 'var(--warn-fg)' }} />
              <span>Growing since last check-in:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {delta.topGrowingFolders.map((g) => (
                <button
                  key={g.path}
                  onClick={() => onNavigate('appdata')}
                  className="px-2.5 py-1 rounded-lg wm-pill-warn border text-[11px] font-semibold tabular-nums cursor-pointer"
                  title={`${g.creator} — now ${formatBytes(g.currentBytes, 1)}`}
                >
                  {g.name} +{formatBytes(g.deltaBytes, 0)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* FULL C: MACRO STORAGE BAR ("WHERE ALL OF C: GOES") */}
        {scan.macroMap.length > 0 && (
          <div className="p-3.5 rounded-xl wm-card border wm-border space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold wm-ink flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                Complete C: Macro Storage Map
              </span>
              <button
                onClick={() => onNavigate('giants')}
                className="text-[11px] font-semibold cursor-pointer flex items-center gap-1"
                style={{ color: 'var(--accent)' }}
              >
                Inspect Hidden Giants <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="h-3 rounded-full wm-track overflow-hidden flex gap-0.5">
              {scan.macroMap.map((seg) => (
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
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
              {scan.macroMap.map((seg) => (
                <div
                  key={seg.id}
                  className="inline-flex items-center gap-1.5"
                  title={seg.description}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.colorVar }}
                  />
                  <span className="wm-ink-2 font-medium">{seg.label}</span>
                  <span className="wm-ink font-bold tabular-nums">
                    {formatBytes(seg.sizeBytes, 1)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4 FULL-WIDTH KPI TILES */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <button
            onClick={() => onNavigate('appdata')}
            className="text-left p-3.5 rounded-xl wm-card wm-hover border wm-border transition cursor-pointer group"
          >
            <div
              className="flex items-center justify-between text-[11px] font-semibold"
              style={{ color: 'var(--safe-fg)' }}
            >
              <span>Safe Daily Sweep</span>
              <ArrowRight className="w-3.5 h-3.5 wm-muted group-hover:translate-x-0.5 transition" />
            </div>
            <div className="text-xl font-bold wm-ink tabular-nums mt-1">
              {formatBytes(safeCleanableBytes, 2)}
            </div>
            <div className="text-[11px] wm-muted mt-0.5">{safeItems.length} cache categories</div>
          </button>

          <button
            onClick={() => onNavigate('relocator')}
            className="text-left p-3.5 rounded-xl wm-card wm-hover border wm-border transition cursor-pointer group"
          >
            <div
              className="flex items-center justify-between text-[11px] font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              <span>Offloadable to D:</span>
              <ArrowRight className="w-3.5 h-3.5 wm-muted group-hover:translate-x-0.5 transition" />
            </div>
            <div className="text-xl font-bold wm-ink tabular-nums mt-1">
              {formatBytes(totalOffloadableBytes, 2)}
            </div>
            <div className="text-[11px] wm-muted mt-0.5">Keep apps working via NTFS Junction</div>
          </button>

          <div className="p-3.5 rounded-xl wm-card border wm-border flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-semibold flex items-center gap-1"
                style={{ color: 'var(--warn-fg)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Recycle Bin
              </span>
              <button
                onClick={onEmptyRecycleBin}
                disabled={
                  isEmptyingBin ||
                  (scan.recycleBin.sizeBytes === 0 && scan.recycleBin.itemCount === 0)
                }
                className="px-2 py-0.5 rounded-md wm-pill-warn border text-[10px] font-bold transition disabled:opacity-35 cursor-pointer flex items-center gap-1"
              >
                {isEmptyingBin && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
                {isEmptyingBin ? 'Emptying…' : 'Empty'}
              </button>
            </div>
            <div className="text-xl font-bold wm-ink tabular-nums mt-1">
              {formatBytes(scan.recycleBin.sizeBytes, 2)}
            </div>
            <div className="text-[11px] wm-muted mt-0.5 tabular-nums">
              {scan.recycleBin.itemCount.toLocaleString()} recycled items
            </div>
          </div>

          <button
            onClick={() => onNavigate('appdata')}
            className="text-left p-3.5 rounded-xl wm-card wm-hover border wm-border transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold wm-ink-2">
              <span>Total AppData Map</span>
              <ArrowRight className="w-3.5 h-3.5 wm-muted group-hover:translate-x-0.5 transition" />
            </div>
            <div className="text-xl font-bold wm-ink tabular-nums mt-1">
              {formatBytes(scan.totals.appDataTotalBytes, 2)}
            </div>
            <div className="text-[11px] wm-muted mt-0.5">
              {scan.appDataFolders.length} mapped app folders
            </div>
          </button>
        </div>
      </section>

      {/* SMART ACTION PLAYBOOK ("YOUR TOP MOVES TODAY") */}
      {scan.playbook.length > 0 && (
        <section className="rounded-2xl wm-panel border wm-border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecks className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <h2 className="text-sm font-bold wm-ink">Smart Daily Playbook</h2>
              <span className="text-[11px] wm-muted">
                Prioritized moves ranked by space gained &amp; safety
              </span>
            </div>
            <span className="text-xs font-bold tabular-nums wm-pill-safe border px-2.5 py-0.5 rounded-full">
              Up to +{formatBytes(playbookTotalBytes, 1)} reclaimable
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {scan.playbook.map((step, idx) => (
              <div
                key={step.id}
                className="p-3.5 rounded-xl wm-card border wm-border flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full wm-pill-accent border">
                      Step {idx + 1} · {step.riskLabel}
                    </span>
                    <span
                      className="text-xs font-bold tabular-nums"
                      style={{ color: 'var(--safe-fg)' }}
                    >
                      +{formatBytes(step.potentialBytes, 1)}
                    </span>
                  </div>
                  <div className="text-[13px] font-bold wm-ink pt-0.5">{step.title}</div>
                  <p className="text-[11px] wm-ink-2 leading-relaxed">{step.detail}</p>
                </div>

                <button
                  onClick={() => handlePlaybookAction(step)}
                  disabled={
                    (step.actionKind === 'safe_sweep' && isCleaning) ||
                    (step.actionKind === 'empty_bin' && isEmptyingBin)
                  }
                  className="w-full py-1.5 px-3 rounded-lg wm-panel wm-hover border wm-border text-[11px] font-semibold wm-ink transition cursor-pointer disabled:opacity-40"
                >
                  {step.actionLabel}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* MAIN FULL-WIDTH BENTO STUDIO GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT RAIL (4 cols on lg, 3 cols on 2xl): Drive Health + Smart Recommendations */}
        <div className="lg:col-span-4 2xl:col-span-3 space-y-4">
          <section className="rounded-2xl wm-panel border wm-border p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold wm-ink">Drive Health</h2>
                <p className="text-[11px] wm-muted">Live NTFS volume capacity</p>
              </div>
              <HardDrive className="w-4 h-4 wm-muted" />
            </div>

            <div className="space-y-3">
              {scan.drives.map((d) => {
                const high = d.percentUsed >= 88;
                const warn = d.percentUsed >= 75 && !high;
                const projectedFree = d.isSystem
                  ? d.freeBytes + safeCleanableBytes + scan.recycleBin.sizeBytes
                  : d.freeBytes;

                return (
                  <div
                    key={d.letter}
                    className="p-3.5 rounded-xl wm-card border wm-border space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold border shrink-0 ${
                            d.isSystem ? 'wm-pill-accent' : 'wm-pill-safe'
                          }`}
                        >
                          {d.letter}:
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold wm-ink truncate">
                            {d.label}
                          </div>
                          <div className="text-[10.5px] wm-muted tabular-nums">
                            {formatBytes(d.usedBytes, 1)} / {formatBytes(d.totalBytes, 1)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right tabular-nums shrink-0">
                        <div
                          className="text-[12.5px] font-bold"
                          style={{
                            color: high
                              ? 'var(--danger-fg)'
                              : warn
                                ? 'var(--warn-fg)'
                                : 'var(--safe-fg)',
                          }}
                        >
                          {formatBytes(d.freeBytes, 1)} free
                        </div>
                        <div className="text-[10.5px] wm-muted">{d.percentUsed}% used</div>
                      </div>
                    </div>

                    <div className="h-2 rounded-full wm-track overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${d.percentUsed}%`,
                          backgroundColor: high
                            ? 'var(--danger-fg)'
                            : warn
                              ? 'var(--warn-fg)'
                              : 'var(--accent)',
                        }}
                      />
                    </div>

                    {d.isSystem && safeCleanableBytes + scan.recycleBin.sizeBytes > 0 && (
                      <div
                        className="flex items-center justify-between text-[11px] font-medium pt-0.5"
                        style={{ color: 'var(--safe-fg)' }}
                      >
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          After Sweep + Bin:
                        </span>
                        <span className="font-bold tabular-nums">
                          {formatBytes(projectedFree, 1)} free
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* C: Space Runway & Snapshot Trend Sparkline */}
          <section className="rounded-2xl wm-panel border wm-border p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold wm-ink">
                <Gauge className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>C: Space Runway</span>
              </div>
              <span className="text-[10px] wm-muted tabular-nums">
                {delta.snapshotHistory.length} check-in{delta.snapshotHistory.length !== 1 ? 's' : ''}
              </span>
            </div>

            {delta.avgDailyGrowthBytes !== null ? (
              <div className="space-y-1">
                <div className="text-sm font-bold wm-ink tabular-nums">
                  {delta.runwayDaysToLow !== null
                    ? `~${delta.runwayDaysToLow} days until C: < 10 GB`
                    : delta.avgDailyGrowthBytes <= 0
                      ? 'Healthy — C: free space is stable or growing'
                      : 'Stable runway (> 60 days)'}
                </div>
                <div className="text-[11px] wm-ink-2 tabular-nums">
                  Avg daily change:{' '}
                  <strong>{formatSignedBytes(-delta.avgDailyGrowthBytes, 1)}/day</strong>
                </div>
              </div>
            ) : (
              <div className="text-[11px] wm-ink-2 leading-relaxed">
                Baseline captured today. Open WinMaid again after 6+ hours to unlock your live
                daily growth rate and C: runway forecast.
              </div>
            )}

            {sparkPoints && (
              <div className="pt-1">
                <svg viewBox="0 0 220 40" className="w-full h-10 overflow-visible">
                  <polyline
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={sparkPoints}
                  />
                </svg>
                <div className="flex justify-between text-[10px] wm-muted">
                  <span>Earlier check-ins</span>
                  <span>Today</span>
                </div>
              </div>
            )}
          </section>

          {/* Smart Recommendations stacked cleanly in left rail */}
          {scan.recommendations.length > 0 && (
            <section className="rounded-2xl wm-panel border wm-border p-4 space-y-3">
              <div className="text-xs font-bold wm-ink uppercase tracking-wider">
                Smart Insights
              </div>
              <div className="space-y-2.5">
                {scan.recommendations.map((rec) => {
                  const pill =
                    rec.severity === 'critical'
                      ? 'wm-pill-danger'
                      : rec.severity === 'high'
                        ? 'wm-pill-accent'
                        : 'wm-pill-warn';
                  return (
                    <div key={rec.id} className={`p-3.5 rounded-xl border space-y-2 ${pill}`}>
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 shrink-0">
                          {rec.severity === 'critical' ? (
                            <AlertTriangle className="w-4 h-4" />
                          ) : rec.severity === 'high' ? (
                            <Cpu className="w-4 h-4" />
                          ) : (
                            <Layers className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-bold wm-ink">{rec.title}</div>
                          <p className="text-[11.5px] wm-ink-2 mt-0.5 leading-relaxed">
                            {rec.detail}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => onNavigate(rec.actionTab)}
                        className="w-full px-3 py-1.5 rounded-lg wm-card wm-hover border wm-border text-[11px] font-semibold wm-ink transition cursor-pointer text-center"
                      >
                        {rec.actionLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT MAIN CANVAS (8 cols on lg, 9 cols on 2xl): 2-Column App & Cache Guide Grid */}
        <section className="lg:col-span-8 2xl:col-span-9 rounded-2xl wm-panel border wm-border p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold wm-ink flex items-center gap-2">
                <BookOpen className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Who Uses Your Drive — Top 10 AppData Creators
              </h2>
              <p className="text-[11px] wm-muted">
                Every heavy folder explained with creator, use case, and instant safe action
              </p>
            </div>
            <button
              onClick={() => onNavigate('appdata')}
              className="px-3 py-1.5 rounded-lg wm-card wm-hover border wm-border text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              Inspect All {scan.appDataFolders.length} Folders <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {topAppData.map((folder) => {
              const widthPct = Math.max(4, Math.round((folder.sizeBytes / maxAppDataSize) * 100));
              const verdictClass = VERDICT_PILL[folder.knowledge.verdict];

              return (
                <div
                  key={folder.id}
                  className="p-3.5 rounded-xl wm-card border wm-border flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[13px] font-bold wm-ink truncate">
                            {folder.name}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded wm-panel border wm-border wm-muted">
                            {folder.scope}
                          </span>
                        </div>
                        <div className="mt-1">
                          <span
                            className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border ${verdictClass}`}
                          >
                            {folder.knowledge.verdictLabel}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[14px] font-bold wm-ink tabular-nums">
                          {formatBytes(folder.sizeBytes, 1)}
                        </div>
                        <div className="text-[10px] wm-muted tabular-nums">
                          {folder.fileCount.toLocaleString()} files
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] wm-ink-2 leading-relaxed">
                      <strong className="wm-ink">{folder.knowledge.creator}:</strong>{' '}
                      {folder.knowledge.useCase}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="h-1.5 rounded-full wm-track overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor:
                            folder.status === 'ghost'
                              ? 'var(--warn-fg)'
                              : folder.status === 'safe_cache'
                                ? 'var(--safe-fg)'
                                : 'var(--accent)',
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10.5px] font-medium truncate"
                        style={{ color: 'var(--safe-fg)' }}
                        title={folder.knowledge.safeAdvice}
                      >
                        {folder.knowledge.safeAdvice}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {folder.safeSubCacheBytes > 5 * 1024 * 1024 && (
                          <button
                            disabled={isCleaning}
                            onClick={() =>
                              onExecuteClean([
                                {
                                  id: `sub-${folder.id}`,
                                  name: `${folder.name} Safe Sub-Caches`,
                                  paths: folder.safeSubCachePaths,
                                  tier: 'safe',
                                },
                              ])
                            }
                            className="px-2 py-1 rounded-md wm-pill-safe border text-[10px] font-bold cursor-pointer"
                          >
                            Sweep {formatBytes(folder.safeSubCacheBytes, 0)}
                          </button>
                        )}
                        {folder.relocatable && !folder.isJunction && (
                          <button
                            onClick={() =>
                              onQuickRelocate({ name: folder.name, sourcePath: folder.path })
                            }
                            className="px-2 py-1 rounded-md wm-pill-accent border text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            title="Move to D: via NTFS Junction"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                            Move D:
                          </button>
                        )}
                        <button
                          onClick={() => window.cacheVault.system.openPath(folder.path)}
                          className="p-1 rounded-md wm-panel wm-hover border wm-border wm-ink-2 transition cursor-pointer"
                          title="Inspect in File Explorer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
