import React, { useMemo, useState } from 'react';
import {
  Search,
  FolderOpen,
  Sparkles,
  ArrowRightLeft,
  AlertCircle,
  Check,
  Shield,
  Ghost,
  Cpu,
  Link2,
  Loader2,
  Lock,
  Info,
} from 'lucide-react';
import type {
  AppDataFolderEntry,
  CleanMode,
  CleanTarget,
  FullScanResult,
  NavTab,
  SafetyTier,
} from '../../shared/types';
import {
  CATEGORY_LABELS,
  formatBytes,
  formatRelativeTime,
  TIER_META,
  VERDICT_PILL,
} from '../lib/format';

interface AppDataXRayViewProps {
  scan: FullScanResult | null;
  cleanMode: CleanMode;
  isCleaning: boolean;
  protectedPaths: string[];
  onLockPath: (targetPath: string) => void;
  onExecuteClean: (targets: CleanTarget[]) => void;
  onQuickRelocate: (folder: { name: string; sourcePath: string; envVarName?: string }) => void;
  onNavigate: (tab: NavTab) => void;
}

export const AppDataXRayView: React.FC<AppDataXRayViewProps> = ({
  scan,
  cleanMode,
  isCleaning,
  protectedPaths,
  onLockPath,
  onExecuteClean,
  onQuickRelocate,
}) => {
  const [subView, setSubView] = useState<'rules' | 'folders'>('rules');
  const [tierFilter, setTierFilter] = useState<'all' | SafetyTier>('all');
  const [folderFilter, setFolderFilter] = useState<'all' | AppDataFolderEntry['status']>('all');
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    const init = new Set<string>();
    if (scan) {
      for (const item of scan.items) {
        if (item.defaultSelected) init.add(item.id);
      }
    }
    return init;
  });

  React.useEffect(() => {
    if (!scan) return;
    setSelectedIds(new Set(scan.items.filter((i) => i.defaultSelected).map((i) => i.id)));
  }, [scan?.scannedAt]);

  const filteredItems = useMemo(() => {
    if (!scan) return [];
    const q = query.trim().toLowerCase();
    return scan.items.filter((item) => {
      if (tierFilter !== 'all' && item.tier !== tierFilter) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.path.toLowerCase().includes(q) ||
          item.knowledge.creator.toLowerCase().includes(q) ||
          item.knowledge.useCase.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scan, tierFilter, query]);

  const filteredFolders = useMemo(() => {
    if (!scan) return [];
    const q = query.trim().toLowerCase();
    return scan.appDataFolders.filter((f) => {
      if (folderFilter !== 'all' && f.status !== folderFilter) return false;
      if (q) {
        return (
          f.name.toLowerCase().includes(q) ||
          f.path.toLowerCase().includes(q) ||
          f.knowledge.creator.toLowerCase().includes(q) ||
          f.knowledge.useCase.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scan, folderFilter, query]);

  const selectedItems = useMemo(() => {
    if (!scan) return [];
    return scan.items.filter((i) => selectedIds.has(i.id) && !i.isJunction);
  }, [scan, selectedIds]);

  const selectedBytes = selectedItems.reduce((a, b) => a + b.sizeBytes, 0);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllSafe = () => {
    if (!scan) return;
    setSelectedIds(
      new Set(scan.items.filter((i) => i.tier === 'safe' && !i.isJunction).map((i) => i.id)),
    );
  };

  const handleCleanSelected = () => {
    if (selectedItems.length === 0) return;
    const targets: CleanTarget[] = selectedItems.map((i) => ({
      id: i.id,
      name: i.name,
      paths: i.paths,
      tier: i.tier,
      fileExtensions: i.fileExtensions,
      minAgeDays: i.minAgeDays,
    }));
    onExecuteClean(targets);
  };

  const isLocked = (p: string) =>
    protectedPaths.some((pp) => pp.toLowerCase() === p.toLowerCase());

  if (!scan) {
    return (
      <div className="p-8 text-center wm-muted text-sm">
        Run a Daily Inspection scan to explore AppData and caches.
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Top Controls */}
      <div className="px-6 pt-5 pb-4 border-b wm-border wm-chrome space-y-3.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold wm-ink tracking-tight">App &amp; Cache Map</h1>
            <p className="text-xs wm-ink-2">
              Know exactly which app creates every cache, why it exists, how fast it grows, and
              what’s safe to clean or move.
            </p>
          </div>

          <div className="flex items-center p-1 rounded-xl wm-well border wm-border">
            <button
              onClick={() => setSubView('rules')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                subView === 'rules'
                  ? 'wm-pill-accent'
                  : 'border-transparent wm-ink-2 hover:wm-ink'
              }`}
            >
              Smart Caches ({scan.items.length})
            </button>
            <button
              onClick={() => setSubView('folders')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                subView === 'folders'
                  ? 'wm-pill-accent'
                  : 'border-transparent wm-ink-2 hover:wm-ink'
              }`}
            >
              All AppData Folders ({scan.appDataFolders.length})
            </button>
          </div>
        </div>

        {/* Search + Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {subView === 'rules' ? (
              <>
                {(
                  [
                    { id: 'all', label: 'All Tiers' },
                    { id: 'safe', label: 'Safe Daily Sweep' },
                    { id: 'ai_dev', label: 'AI & Dev' },
                    { id: 'review', label: 'Review / Ghost' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setTierFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      tierFilter === f.id
                        ? 'wm-pill-accent'
                        : 'wm-card wm-border wm-ink-2 wm-hover'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                <button
                  onClick={selectAllSafe}
                  className="ml-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold wm-pill-safe border transition cursor-pointer"
                >
                  Select All Safe
                </button>
              </>
            ) : (
              (
                [
                  { id: 'all', label: 'All Folders' },
                  { id: 'safe_cache', label: 'Safe Cache' },
                  { id: 'ai_dev', label: 'AI & Dev' },
                  { id: 'ghost', label: 'Likely Orphaned' },
                  { id: 'active_app', label: 'Installed Apps' },
                  { id: 'system', label: 'Protected' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFolderFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    folderFilter === f.id
                      ? 'wm-pill-accent'
                      : 'wm-card wm-border wm-ink-2 wm-hover'
                  }`}
                >
                  {f.label}
                </button>
              ))
            )}
          </div>

          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 wm-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search app, creator, use case…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg wm-card border wm-border text-xs wm-ink placeholder:wm-muted focus:outline-none"
              style={{ borderColor: query ? 'var(--accent-border)' : undefined }}
            />
          </div>
        </div>
      </div>

      {/* Scrollable Full-Width Grid (2 cols on ultrawide, 1 col on compact) */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
        {subView === 'rules' ? (
          filteredItems.length === 0 ? (
            <div className="py-16 text-center text-sm wm-muted">
              No cache items match your filter.
            </div>
          ) : (
            filteredItems.map((item) => {
              const checked = selectedIds.has(item.id);
              const meta = TIER_META[item.tier];

              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl wm-panel border transition"
                  style={{
                    borderColor: checked ? 'var(--accent-border)' : 'var(--hairline)',
                  }}
                >
                  <div className="flex items-start gap-3.5">
                    <button
                      disabled={item.isJunction}
                      onClick={() => toggleId(item.id)}
                      className="mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-30"
                      style={
                        checked
                          ? {
                              backgroundColor: 'var(--accent)',
                              borderColor: 'var(--accent)',
                              color: 'var(--accent-ink)',
                            }
                          : {
                              backgroundColor: 'rgb(var(--c-800))',
                              borderColor: 'var(--hairline-strong)',
                            }
                      }
                    >
                      {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="text-[13px] font-bold wm-ink truncate">{item.name}</span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.pillClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded wm-card border wm-border wm-muted">
                            {CATEGORY_LABELS[item.category]}
                          </span>
                          {item.isRunning && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full wm-pill-warn border">
                              <AlertCircle className="w-3 h-3" />
                              Running Now
                            </span>
                          )}
                          {item.isJunction && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full wm-pill-accent border">
                              <Link2 className="w-3 h-3" />
                              Moved → {item.junctionTarget}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right tabular-nums mr-1">
                            <div className="text-[14px] font-bold wm-ink">
                              {item.isJunction ? '0 B on C:' : formatBytes(item.sizeBytes, 2)}
                            </div>
                            <div className="text-[10px] wm-muted">
                              {item.fileCount.toLocaleString()} files
                            </div>
                          </div>

                          {item.relocatable && !item.isJunction && (
                            <button
                              onClick={() =>
                                onQuickRelocate({
                                  name: item.name,
                                  sourcePath: item.path,
                                  envVarName: item.envVarName,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg wm-pill-accent border text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                              title="Offload to D: via NTFS Junction without deleting"
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                              Move to D:
                            </button>
                          )}

                          <button
                            onClick={() => window.cacheVault.system.openPath(item.path)}
                            className="p-1.5 rounded-lg wm-card wm-hover border wm-border wm-ink-2 transition cursor-pointer"
                            title="Open in File Explorer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Structured App Knowledge Strip: Creator + Use Case + Growth Habit + Advice */}
                      <div className="p-3 rounded-lg wm-card border wm-border grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <span className="font-bold wm-ink">Created by: </span>
                          <span className="wm-ink-2">{item.knowledge.creator}</span>
                          <div className="wm-muted mt-0.5 leading-relaxed">
                            <strong className="wm-ink-2">Use case:</strong> {item.knowledge.useCase}
                          </div>
                        </div>
                        <div>
                          <div className="wm-muted leading-relaxed">
                            <strong className="wm-ink-2">Growth:</strong> {item.knowledge.growthHabit}
                          </div>
                          <div className="mt-0.5 font-medium" style={{ color: 'var(--safe-fg)' }}>
                            {item.knowledge.safeAdvice}
                          </div>
                        </div>
                      </div>

                      <div className="text-[10px] font-mono wm-muted truncate">{item.path}</div>
                    </div>
                  </div>
                </div>
              );
            })
          )
        ) : (
          /* ALL APPDATA FOLDERS WITH FULL KNOWLEDGE CARDS + 1-CLICK LOCK */
          filteredFolders.map((folder) => {
            const maxBytes = scan.appDataFolders[0]?.sizeBytes || 1;
            const pct = Math.max(2, Math.round((folder.sizeBytes / maxBytes) * 100));
            const locked = isLocked(folder.path);
            const verdictClass = VERDICT_PILL[folder.knowledge.verdict];

            return (
              <div
                key={folder.id}
                className="p-4 rounded-xl wm-panel border wm-border space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-bold wm-ink">{folder.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded wm-card border wm-border wm-muted">
                        AppData\{folder.scope}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${verdictClass}`}
                      >
                        {folder.knowledge.verdictLabel}
                      </span>
                      {folder.status === 'ghost' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full wm-pill-warn border">
                          <Ghost className="w-3 h-3" />
                          Untouched {folder.daysSinceModified}d
                        </span>
                      )}
                      {folder.status === 'ai_dev' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full wm-pill-accent border">
                          <Cpu className="w-3 h-3" />
                          AI / Dev
                        </span>
                      )}
                      {(folder.status === 'system' || locked) && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full wm-pill-danger border">
                          <Shield className="w-3 h-3" />
                          {locked ? 'Locked by You' : 'System Protected'}
                        </span>
                      )}
                      {folder.isJunction && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full wm-pill-accent border">
                          <Link2 className="w-3 h-3" />
                          Junction → {folder.junctionTarget}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="text-right tabular-nums mr-1.5">
                      <div className="text-[14px] font-bold wm-ink">
                        {folder.isJunction ? 'Relocated' : formatBytes(folder.sizeBytes, 2)}
                      </div>
                      <div className="text-[10px] wm-muted">
                        {folder.fileCount.toLocaleString()} files · {formatRelativeTime(folder.lastModifiedMs)}
                      </div>
                    </div>

                    {folder.safeSubCacheBytes > 2 * 1024 * 1024 && !locked && (
                      <button
                        disabled={isCleaning}
                        onClick={() =>
                          onExecuteClean([
                            {
                              id: `subcache-${folder.id}`,
                              name: `${folder.name} Safe Sub-Caches`,
                              paths: folder.safeSubCachePaths,
                              tier: 'safe',
                            },
                          ])
                        }
                        className="px-2.5 py-1.5 rounded-lg wm-pill-safe border text-[11px] font-semibold transition cursor-pointer"
                      >
                        Sweep {formatBytes(folder.safeSubCacheBytes, 0)}
                      </button>
                    )}

                    {folder.relocatable && !folder.isJunction && !locked && (
                      <button
                        onClick={() =>
                          onQuickRelocate({
                            name: folder.name,
                            sourcePath: folder.path,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg wm-pill-accent border text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        Move to D:
                      </button>
                    )}

                    {!locked && folder.status !== 'system' && (
                      <button
                        onClick={() => onLockPath(folder.path)}
                        className="p-1.5 rounded-lg wm-card wm-hover border wm-border wm-ink-2 transition cursor-pointer"
                        title="Add this folder to Secure Protected List (never scan or clean)"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => window.cacheVault.system.openPath(folder.path)}
                      className="p-1.5 rounded-lg wm-card wm-hover border wm-border wm-ink-2 transition cursor-pointer"
                      title="Inspect in File Explorer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* App Intelligence Card */}
                <div className="p-3 rounded-lg wm-card border wm-border flex flex-col md:flex-row md:items-start justify-between gap-2 text-[11px]">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-semibold wm-ink">
                      <Info className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>{folder.knowledge.creator}</span>
                    </div>
                    <div className="wm-ink-2">{folder.knowledge.useCase}</div>
                  </div>
                  <div className="md:text-right shrink-0 md:max-w-xs space-y-0.5">
                    <div className="wm-muted">{folder.knowledge.growthHabit}</div>
                    <div className="font-medium" style={{ color: 'var(--safe-fg)' }}>
                      {folder.knowledge.safeAdvice}
                    </div>
                  </div>
                </div>

                <div className="h-1.5 rounded-full wm-track overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor:
                        folder.status === 'ghost'
                          ? 'var(--warn-fg)'
                          : folder.status === 'safe_cache'
                            ? 'var(--safe-fg)'
                            : 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            );
          })
        )}
        </div>
      </div>

      {/* Sticky Bottom Bar */}
      {subView === 'rules' && (
        <div className="px-6 py-3.5 wm-chrome border-t wm-border flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs wm-ink-2">
            <span className="wm-ink font-bold tabular-nums">{selectedItems.length}</span> selected ·
            Verified size:{' '}
            <span className="font-bold tabular-nums" style={{ color: 'var(--safe-fg)' }}>
              {formatBytes(selectedBytes, 2)}
            </span>{' '}
            <span className="wm-muted">
              (via{' '}
              {cleanMode === 'smart'
                ? 'Smart Safe'
                : cleanMode === 'recycle'
                  ? 'Recycle Bin'
                  : cleanMode === 'quarantine'
                    ? 'D: Quarantine Vault'
                    : 'Direct Delete'}
              )
            </span>
          </div>

          <button
            onClick={handleCleanSelected}
            disabled={isCleaning || selectedItems.length === 0}
            className="px-5 py-2.5 rounded-xl wm-btn-primary font-semibold text-xs flex items-center gap-2 transition disabled:opacity-40 cursor-pointer"
          >
            {isCleaning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {isCleaning
                ? 'Sweeping…'
                : `Sweep Selected (${formatBytes(selectedBytes, 1)})`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
