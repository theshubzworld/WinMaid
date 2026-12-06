import React, { useEffect, useMemo, useState } from 'react';
import {
  CopyCheck,
  FolderPlus,
  Search,
  ShieldCheck,
  FolderOpen,
  Trash2,
  Check,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CleanMode,
  CleanResult,
  DuplicateProgressEvent,
  DuplicateScanResult,
  UserFolderPreset,
} from '../../shared/types';
import { formatBytes, formatDateTime } from '../lib/format';

interface DuplicatesViewProps {
  cleanMode: CleanMode;
  protectPersonalFolders: boolean;
  result: DuplicateScanResult | null;
  onScanComplete: (res: DuplicateScanResult) => void;
  onCleaned: (res: CleanResult) => void;
}

const MIN_SIZE_OPTIONS = [
  { label: '500 KB+', bytes: 500 * 1024 },
  { label: '1 MB+', bytes: 1024 * 1024 },
  { label: '10 MB+', bytes: 10 * 1024 * 1024 },
  { label: '50 MB+', bytes: 50 * 1024 * 1024 },
];

export const DuplicatesView: React.FC<DuplicatesViewProps> = ({
  cleanMode,
  protectPersonalFolders,
  result,
  onScanComplete,
  onCleaned,
}) => {
  const [presets, setPresets] = useState<UserFolderPreset[]>([]);
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);
  const [minSizeBytes, setMinSizeBytes] = useState<number>(1024 * 1024);
  const [scanning, setScanning] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [progress, setProgress] = useState<DuplicateProgressEvent | null>(null);
  const [markedPaths, setMarkedPaths] = useState<Set<string>>(new Set());

  useEffect(() => {
    window.cacheVault.duplicates.getPresets().then((list) => {
      setPresets(list);
      if (!protectPersonalFolders) {
        const defaults = list
          .filter((p) => p.exists && ['downloads'].includes(p.id))
          .map((p) => p.path);
        setSelectedFolders(defaults);
      }
    });
    const unsub = window.cacheVault.duplicates.onProgress((ev) => setProgress(ev));
    return unsub;
  }, []);

  const toggleFolder = (folderPath: string) => {
    setSelectedFolders((prev) =>
      prev.includes(folderPath) ? prev.filter((p) => p !== folderPath) : [...prev, folderPath],
    );
  };

  const handleAddCustomFolder = async () => {
    const picked = await window.cacheVault.system.pickFolder();
    if (!picked) return;
    setSelectedFolders((prev) => (prev.includes(picked) ? prev : [...prev, picked]));
  };

  const applyAutoPick = (res: DuplicateScanResult, strategy: 'newest' | 'oldest' | 'shortest') => {
    const toDelete = new Set<string>();
    for (const group of res.groups) {
      const sorted = [...group.files];
      if (strategy === 'newest') sorted.sort((a, b) => b.modifiedMs - a.modifiedMs);
      else if (strategy === 'oldest') sorted.sort((a, b) => a.modifiedMs - b.modifiedMs);
      else sorted.sort((a, b) => a.path.length - b.path.length);
      for (let i = 1; i < sorted.length; i++) toDelete.add(sorted[i].path);
    }
    setMarkedPaths(toDelete);
  };

  const handleScan = async () => {
    if (selectedFolders.length === 0) return;
    setScanning(true);
    setProgress({
      stage: 'walking',
      message: 'Starting 3-stage BLAKE2b duplicate scan…',
      scannedFiles: 0,
      percent: 5,
    });
    try {
      const res = await window.cacheVault.duplicates.scan({
        folders: selectedFolders,
        minSizeBytes,
      });
      onScanComplete(res);
      applyAutoPick(res, 'newest');
    } finally {
      setScanning(false);
    }
  };

  const toggleFileMark = (groupHash: string, filePath: string) => {
    if (!result) return;
    const group = result.groups.find((g) => g.hash === groupHash);
    if (!group) return;

    setMarkedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(filePath)) {
        next.delete(filePath);
      } else {
        const currentlyMarkedInGroup = group.files.filter((f) => next.has(f.path)).length;
        if (currentlyMarkedInGroup >= group.files.length - 1) return prev;
        next.add(filePath);
      }
      return next;
    });
  };

  const markedStats = useMemo(() => {
    if (!result) return { count: 0, bytes: 0 };
    let count = 0;
    let bytes = 0;
    for (const g of result.groups) {
      for (const f of g.files) {
        if (markedPaths.has(f.path)) {
          count += 1;
          bytes += f.sizeBytes;
        }
      }
    }
    return { count, bytes };
  }, [result, markedPaths]);

  const handleCleanDuplicates = async () => {
    if (markedPaths.size === 0) return;
    setCleaning(true);
    try {
      const paths = Array.from(markedPaths);
      const cleanRes = await window.cacheVault.duplicates.clean(paths, cleanMode);
      onCleaned(cleanRes);
      const refreshed = await window.cacheVault.duplicates.scan({
        folders: selectedFolders,
        minSizeBytes,
      });
      onScanComplete(refreshed);
      applyAutoPick(refreshed, 'newest');
    } finally {
      setCleaning(false);
    }
  };

  const customFolders = selectedFolders.filter((p) => !presets.some((pr) => pr.path === p));

  return (
    <div className="h-full flex flex-col">
      {/* Top Config Panel */}
      <div className="px-6 pt-5 pb-4 border-b wm-border wm-chrome space-y-4 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold wm-ink tracking-tight">
              Categorized Duplicate Hunter
            </h1>
            <p className="text-xs wm-ink-2">
              Opt into any personal category or custom folder for 100% exact BLAKE2b byte
              deduplication. At least 1 copy is always kept, and removed copies go to D: Quarantine.
            </p>
          </div>

          <button
            onClick={handleScan}
            disabled={scanning || selectedFolders.length === 0}
            className="px-4 py-2 rounded-xl wm-btn-primary font-semibold text-xs flex items-center gap-2 transition disabled:opacity-45 cursor-pointer"
          >
            {scanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>{scanning ? 'Verifying Exact Hashes…' : 'Scan Selected Folders'}</span>
          </button>
        </div>

        {/* Folder Chips + Min Size */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {presets.map((preset) => {
              const active = selectedFolders.includes(preset.path);
              return (
                <button
                  key={preset.id}
                  disabled={!preset.exists}
                  onClick={() => toggleFolder(preset.path)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-30 flex items-center gap-1 ${
                    active ? 'wm-pill-accent' : 'wm-card wm-border wm-ink-2 wm-hover'
                  }`}
                  title="Secure Personal Folder — click to opt-in for duplicate scan only (1 copy always protected)"
                >
                  {protectPersonalFolders && (
                    <ShieldCheck className="w-3 h-3" style={{ color: 'var(--safe-fg)' }} />
                  )}
                  {preset.label}
                </button>
              );
            })}

            {customFolders.map((cf) => (
              <span
                key={cf}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold wm-pill-accent border"
              >
                <span className="truncate max-w-[160px]">{cf}</span>
                <button onClick={() => toggleFolder(cf)} className="cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            <button
              onClick={handleAddCustomFolder}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold wm-card wm-hover border border-dashed wm-border-strong wm-ink flex items-center gap-1 transition cursor-pointer"
            >
              <FolderPlus className="w-3 h-3" style={{ color: 'var(--accent)' }} />
              Add Custom Folder
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="wm-muted font-medium">Min size:</span>
            {MIN_SIZE_OPTIONS.map((opt) => (
              <button
                key={opt.bytes}
                onClick={() => setMinSizeBytes(opt.bytes)}
                className={`px-2 py-1 rounded-md border font-semibold transition cursor-pointer ${
                  minSizeBytes === opt.bytes
                    ? 'wm-pill-accent'
                    : 'wm-card wm-border wm-muted hover:wm-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {scanning && progress && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                {progress.message}
              </span>
              <span className="wm-muted tabular-nums font-semibold">{progress.percent}%</span>
            </div>
            <div className="h-1.5 rounded-full wm-track overflow-hidden">
              <div
                className="h-full transition-all duration-300 rounded-full"
                style={{ width: `${progress.percent}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Results Area */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {!result ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
            <div className="w-14 h-14 rounded-2xl wm-panel border wm-border flex items-center justify-center">
              <CopyCheck className="w-7 h-7" style={{ color: 'var(--accent)' }} />
            </div>
            <div className="text-sm font-bold wm-ink">
              Pick one or more folders above to hunt exact duplicates
            </div>
            <p className="text-xs wm-ink-2 max-w-md">
              Personal folders are unselected by default to keep them safe — click{' '}
              <strong>Downloads</strong>, <strong>Pictures</strong>, <strong>OneDrive</strong>, or{' '}
              <strong>Add Custom Folder</strong> whenever you want to deduplicate them.
            </p>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full wm-pill-safe border text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              System, Program Files, AppData &amp; Symlinks Hard-Excluded
            </div>
          </div>
        ) : result.groups.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <div className="text-base font-bold" style={{ color: 'var(--safe-fg)' }}>
              Zero exact duplicates found!
            </div>
            <p className="text-xs wm-ink-2">
              Scanned {result.scannedFiles.toLocaleString()} files in{' '}
              {(result.durationMs / 1000).toFixed(1)}s.
            </p>
          </div>
        ) : (
          <>
            <div className="p-3.5 rounded-xl wm-panel border wm-border flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs wm-ink-2 tabular-nums">
                Found <strong className="wm-ink">{result.groups.length}</strong> verified groups (
                {result.totalDuplicateFiles} redundant copies ·{' '}
                <strong style={{ color: 'var(--warn-fg)' }}>
                  {formatBytes(result.totalReclaimableBytes, 2)}
                </strong>{' '}
                reclaimable)
              </div>

              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="wm-muted mr-1">Auto-Keep:</span>
                <button
                  onClick={() => applyAutoPick(result, 'newest')}
                  className="px-2.5 py-1 rounded-lg wm-card wm-hover border wm-border wm-ink font-medium transition cursor-pointer"
                >
                  Newest
                </button>
                <button
                  onClick={() => applyAutoPick(result, 'oldest')}
                  className="px-2.5 py-1 rounded-lg wm-card wm-hover border wm-border wm-ink font-medium transition cursor-pointer"
                >
                  Oldest
                </button>
                <button
                  onClick={() => applyAutoPick(result, 'shortest')}
                  className="px-2.5 py-1 rounded-lg wm-card wm-hover border wm-border wm-ink font-medium transition cursor-pointer"
                >
                  Shortest Path
                </button>
                <button
                  onClick={() => setMarkedPaths(new Set())}
                  className="px-2.5 py-1 rounded-lg wm-muted hover:wm-ink transition cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {result.groups.slice(0, 120).map((group) => (
                <div
                  key={group.hash}
                  className="rounded-xl wm-panel border wm-border overflow-hidden"
                >
                  <div className="px-4 py-2.5 wm-card border-b wm-border flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded wm-pill-warn border">
                        {group.extension}
                      </span>
                      <span className="font-bold wm-ink truncate">{group.files[0]?.name}</span>
                      <span className="wm-muted">({group.files.length} copies)</span>
                    </div>
                    <div className="tabular-nums wm-ink-2 shrink-0">
                      {formatBytes(group.sizeBytes, 2)} each ·{' '}
                      <strong style={{ color: 'var(--warn-fg)' }}>
                        save {formatBytes(group.reclaimableBytes, 2)}
                      </strong>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--hairline)]">
                    {group.files.map((file) => {
                      const isMarked = markedPaths.has(file.path);
                      return (
                        <div
                          key={file.path}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs transition"
                          style={isMarked ? { backgroundColor: 'var(--danger-bg)' } : undefined}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              onClick={() => toggleFileMark(group.hash, file.path)}
                              className="w-4 h-4 rounded border flex items-center justify-center shrink-0 transition cursor-pointer"
                              style={
                                isMarked
                                  ? {
                                      backgroundColor: 'var(--danger-fg)',
                                      borderColor: 'var(--danger-fg)',
                                      color: '#fff',
                                    }
                                  : {
                                      backgroundColor: 'rgb(var(--c-800))',
                                      borderColor: 'var(--hairline-strong)',
                                    }
                              }
                            >
                              {isMarked && <Check className="w-3 h-3 stroke-[3]" />}
                            </button>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                    isMarked ? 'wm-pill-danger' : 'wm-pill-safe'
                                  }`}
                                >
                                  {isMarked ? 'Remove' : 'Keep'}
                                </span>
                                <span className="wm-ink font-medium truncate">{file.name}</span>
                              </div>
                              <div className="text-[10px] font-mono wm-muted truncate mt-0.5">
                                {file.dir}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[11px] wm-muted tabular-nums">
                              {formatDateTime(file.modifiedMs)}
                            </span>
                            <button
                              onClick={() => window.cacheVault.system.openPath(file.path)}
                              className="p-1 rounded wm-hover wm-ink-2 transition cursor-pointer"
                              title="Show in Explorer"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Sticky Action Bar */}
      {result && result.groups.length > 0 && (
        <div className="px-6 py-3.5 wm-chrome border-t wm-border flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs wm-ink-2 tabular-nums">
            <strong className="wm-ink">{markedStats.count}</strong> duplicate copies marked ·
            Reclaim{' '}
            <strong style={{ color: 'var(--safe-fg)' }}>
              {formatBytes(markedStats.bytes, 2)}
            </strong>
          </div>

          <button
            onClick={handleCleanDuplicates}
            disabled={cleaning || markedStats.count === 0}
            className="px-5 py-2.5 rounded-xl wm-btn-primary font-semibold text-xs flex items-center gap-2 transition disabled:opacity-40 cursor-pointer"
          >
            {cleaning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : cleanMode === 'recycle' ? (
              <Trash2 className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {cleaning
                ? 'Cleaning Duplicates…'
                : `Clean ${markedStats.count} Duplicates (${formatBytes(markedStats.bytes, 1)})`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
