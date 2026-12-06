import React, { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  HardDrive,
  Link2,
  RotateCcw,
  FolderPlus,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { BRAND } from '../../shared/brand';
import type {
  ActiveRelocation,
  AppDataFolderEntry,
  DriveInfo,
  RelocateProgressEvent,
  RelocationCandidate,
} from '../../shared/types';
import { formatBytes, formatDateTime } from '../lib/format';

interface RelocatorViewProps {
  drives: DriveInfo[];
  appDataFolders: AppDataFolderEntry[];
  activeRelocations: ActiveRelocation[];
  preselectedTarget?: { name: string; sourcePath: string; envVarName?: string } | null;
  onClearPreselected: () => void;
  onRelocationChanged: () => void;
}

export const RelocatorView: React.FC<RelocatorViewProps> = ({
  drives,
  appDataFolders,
  activeRelocations,
  preselectedTarget,
  onClearPreselected,
  onRelocationChanged,
}) => {
  const secondaryDrives = drives.filter((d) => !d.isSystem);
  const [targetDrive, setTargetDrive] = useState<string>(secondaryDrives[0]?.letter || 'D');
  const [alsoSetEnv, setAlsoSetEnv] = useState(true);
  const [candidates, setCandidates] = useState<RelocationCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState<RelocateProgressEvent | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadCandidates = async () => {
    setLoading(true);
    try {
      const list = await window.cacheVault.relocator.getCandidates();
      setCandidates(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCandidates();
    const unsub = window.cacheVault.relocator.onProgress((ev) => setProgress(ev));
    return unsub;
  }, []);

  useEffect(() => {
    if (secondaryDrives.length > 0 && !secondaryDrives.some((d) => d.letter === targetDrive)) {
      setTargetDrive(secondaryDrives[0].letter);
    }
  }, [drives]);

  const executeMove = async (payload: {
    name: string;
    sourcePath: string;
    envVarName?: string;
    owningProcesses?: string[];
  }) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setWorking(true);
    setProgress({
      stage: 'preflight',
      message: 'Starting safe relocation...',
      copiedBytes: 0,
      totalBytes: 0,
      percent: 5,
    });

    try {
      const res = await window.cacheVault.relocator.move({
        name: payload.name,
        sourcePath: payload.sourcePath,
        targetDriveLetter: targetDrive,
        envVarName: payload.envVarName,
        alsoSetEnvVar: alsoSetEnv,
        owningProcesses: payload.owningProcesses,
      });
      setSuccessMsg(
        `Offloaded "${res.name}" (${formatBytes(res.movedBytes, 2)}) to ${res.targetPath}. Original C: path is now a live NTFS Junction.`,
      );
      onClearPreselected();
      await loadCandidates();
      onRelocationChanged();
    } catch (err: unknown) {
      setErrorMsg((err as Error)?.message || 'Relocation failed.');
    } finally {
      setWorking(false);
      setProgress(null);
    }
  };

  const handlePickCustomFolder = async () => {
    const picked = await window.cacheVault.system.pickFolder();
    if (!picked) return;
    const sysDrive = (drives.find((d) => d.isSystem)?.letter || 'C').toUpperCase();
    if (!picked.toUpperCase().startsWith(`${sysDrive}:\\`)) {
      setErrorMsg(`Please pick a folder currently located on ${sysDrive}:\\ to offload.`);
      return;
    }
    const baseName = picked.split(/[\\/]/).filter(Boolean).pop() || 'Custom Folder';
    await executeMove({ name: baseName, sourcePath: picked });
  };

  const handleRestore = async (rel: ActiveRelocation) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setWorking(true);
    try {
      await window.cacheVault.relocator.restore(rel.id);
      setSuccessMsg(`Moved "${rel.name}" safely back to ${rel.sourcePath}.`);
      await loadCandidates();
      onRelocationChanged();
    } catch (err: unknown) {
      setErrorMsg((err as Error)?.message || 'Restore failed.');
    } finally {
      setWorking(false);
      setProgress(null);
    }
  };

  // Merge curated AI/Dev candidates with heavy relocatable AppData folders (> 200 MB on C:)
  const mergedCandidates: RelocationCandidate[] = React.useMemo(() => {
    const seen = new Set(candidates.map((c) => c.sourcePath.toLowerCase()));
    const extras: RelocationCandidate[] = [];
    for (const f of appDataFolders) {
      if (!f.relocatable || f.isJunction) continue;
      if (!f.path.toUpperCase().startsWith('C:\\')) continue;
      if (seen.has(f.path.toLowerCase())) continue;
      seen.add(f.path.toLowerCase());
      extras.push({
        id: `appdata-rel-${f.id}`,
        name: `${f.name} (AppData\\${f.scope})`,
        sourcePath: f.path,
        sizeBytes: f.sizeBytes,
        fileCount: f.fileCount,
        category: 'appdata_heavy',
        description: `${f.knowledge.creator} — ${f.knowledge.useCase}`,
        owningProcesses: [],
        isRunning: f.isRunning,
        isJunction: false,
      });
    }
    return [...candidates, ...extras].sort((a, b) => b.sizeBytes - a.sizeBytes);
  }, [candidates, appDataFolders]);

  return (
    <div className="w-full p-5 space-y-5">
      {/* Header Card */}
      <div className="rounded-2xl wm-panel border wm-border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full wm-pill-accent border text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Zero Data Loss · Byte-Verified NTFS Junctions</span>
          </div>
          <h1 className="text-xl font-bold wm-ink tracking-tight">
            C: → {targetDrive}: Safe AI &amp; Cache Offloader
          </h1>
          <p className="text-xs wm-ink-2 max-w-2xl leading-relaxed">
            Move multi-GB HuggingFace models, Ollama weights, Miniconda/pip/npm caches, and heavy
            AppData folders off <code className="wm-ink font-semibold">C:\</code> onto{' '}
            <code className="font-semibold" style={{ color: 'var(--accent)' }}>
              {targetDrive}:\{BRAND.relocatedDirName}
            </code>
            . Windows and every AI tool keep reading the original path seamlessly with 1-click
            rollback.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          {secondaryDrives.length > 0 ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl wm-card border wm-border">
              <HardDrive className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <select
                value={targetDrive}
                onChange={(e) => setTargetDrive(e.target.value)}
                className="bg-transparent text-xs font-semibold wm-ink focus:outline-none cursor-pointer"
              >
                {secondaryDrives.map((d) => (
                  <option
                    key={d.letter}
                    value={d.letter}
                    style={{ backgroundColor: 'rgb(var(--c-800))', color: 'var(--ink)' }}
                  >
                    {d.letter}: ({formatBytes(d.freeBytes, 1)} free)
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="px-3 py-2 rounded-xl wm-pill-warn border text-xs font-medium">
              No secondary drive detected
            </div>
          )}

          <button
            disabled={working || secondaryDrives.length === 0}
            onClick={handlePickCustomFolder}
            className="px-3.5 py-2 rounded-xl wm-card wm-hover border wm-border text-xs font-semibold wm-ink flex items-center justify-center gap-1.5 transition disabled:opacity-40 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            Move Custom C: Folder
          </button>
        </div>
      </div>

      {/* Env var toggle */}
      <label className="inline-flex items-center gap-2.5 text-xs wm-ink-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={alsoSetEnv}
          onChange={(e) => setAlsoSetEnv(e.target.checked)}
          className="w-3.5 h-3.5 rounded"
          style={{ accentColor: 'var(--accent)' }}
        />
        <span>
          Also set official Windows User Environment Variables when supported (
          <code className="font-semibold" style={{ color: 'var(--accent)' }}>
            HF_HOME
          </code>
          ,{' '}
          <code className="font-semibold" style={{ color: 'var(--accent)' }}>
            PIP_CACHE_DIR
          </code>
          ,{' '}
          <code className="font-semibold" style={{ color: 'var(--accent)' }}>
            OLLAMA_MODELS
          </code>
          )
        </span>
      </label>

      {/* Preselected Quick Move Banner */}
      {preselectedTarget && (
        <div className="p-4 rounded-xl wm-pill-accent border flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold wm-ink">
              Ready to offload: {preselectedTarget.name}
            </div>
            <div className="text-[11px] wm-ink-2 font-mono mt-0.5">
              {preselectedTarget.sourcePath} → {targetDrive}:\{BRAND.relocatedDirName}\…
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClearPreselected}
              className="px-3 py-1.5 rounded-lg wm-card border wm-border text-xs wm-ink-2 hover:wm-ink cursor-pointer"
            >
              Cancel
            </button>
            <button
              disabled={working || secondaryDrives.length === 0}
              onClick={() => executeMove(preselectedTarget)}
              className="px-4 py-1.5 rounded-lg wm-btn-primary font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Start Safe Move to {targetDrive}:
            </button>
          </div>
        </div>
      )}

      {/* Progress Banner */}
      {working && progress && (
        <div className="p-4 rounded-xl wm-panel border wm-border space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 wm-ink font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--accent)' }} />
              {progress.message}
            </span>
            <span className="tabular-nums font-bold" style={{ color: 'var(--accent)' }}>
              {progress.percent}%
            </span>
          </div>
          <div className="h-2 rounded-full wm-track overflow-hidden">
            <div
              className="h-full transition-all duration-300 rounded-full"
              style={{ width: `${progress.percent}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl wm-pill-danger border text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl wm-pill-safe border text-xs flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Relocatable Candidates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold wm-ink">
            Heavy AI, Dev &amp; AppData Folders on C: (Ready to Offload)
          </h2>
          <span className="text-[11px] wm-muted tabular-nums">
            {mergedCandidates.length} detected
          </span>
        </div>

        {loading ? (
          <div className="p-10 rounded-2xl wm-panel border wm-border text-center text-xs wm-muted">
            Scanning offloadable caches on C:…
          </div>
        ) : mergedCandidates.length === 0 ? (
          <div className="p-10 rounded-2xl wm-panel border wm-border text-center text-xs wm-muted">
            No heavy AI/Dev or AppData caches detected on C:. You can still move any folder using{' '}
            <strong style={{ color: 'var(--accent)' }}>Move Custom C: Folder</strong> above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3.5">
            {mergedCandidates.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-xl wm-panel border wm-border flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[13px] font-bold wm-ink flex items-center gap-2 flex-wrap">
                        {c.name}
                        {c.isJunction && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full wm-pill-safe border">
                            Already on {c.junctionTarget?.charAt(0).toUpperCase()}:
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono wm-muted mt-0.5 break-all">
                        {c.sourcePath}
                      </div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-sm font-bold" style={{ color: 'var(--accent)' }}>
                        {c.isJunction ? '0 B on C:' : formatBytes(c.sizeBytes, 2)}
                      </div>
                      {!c.isJunction && (
                        <div className="text-[10px] wm-muted">
                          {c.fileCount.toLocaleString()} files
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] wm-ink-2 leading-relaxed">{c.description}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t wm-border">
                  <div className="flex items-center gap-1.5 text-[10px]">
                    {c.envVarName && (
                      <span className="px-1.5 py-0.5 rounded wm-card border wm-border font-mono font-semibold" style={{ color: 'var(--accent)' }}>
                        {c.envVarName}
                      </span>
                    )}
                    {c.isRunning && (
                      <span className="px-1.5 py-0.5 rounded wm-pill-warn border font-semibold">
                        Close app first
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => window.cacheVault.system.openPath(c.sourcePath)}
                      className="p-1.5 rounded-lg wm-card wm-hover border wm-border wm-ink-2 transition cursor-pointer"
                      title="Inspect in Explorer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>
                    {!c.isJunction && (
                      <button
                        disabled={working || c.isRunning || secondaryDrives.length === 0}
                        onClick={() =>
                          executeMove({
                            name: c.name,
                            sourcePath: c.sourcePath,
                            envVarName: c.envVarName,
                            owningProcesses: c.owningProcesses,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg wm-btn-primary text-[11px] font-semibold flex items-center gap-1.5 transition disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        Move to {targetDrive}:
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Relocations */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold wm-ink">
          Active Managed Offloads ({activeRelocations.length})
        </h2>

        {activeRelocations.length === 0 ? (
          <div className="p-6 rounded-xl wm-panel border wm-border text-xs wm-muted">
            No active offloads managed by WinMaid yet. Any folder you move to {targetDrive}: will
            appear here with 1-click rollback.
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeRelocations.map((rel) => (
              <div
                key={rel.id}
                className="p-4 rounded-xl wm-panel border wm-border flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link2 className="w-4 h-4 shrink-0" style={{ color: 'var(--safe-fg)' }} />
                    <span className="text-[13px] font-bold wm-ink">{rel.name}</span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        rel.healthy ? 'wm-pill-safe' : 'wm-pill-danger'
                      }`}
                    >
                      {rel.healthy ? 'Junction Healthy' : 'Needs Check'}
                    </span>
                    <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--safe-fg)' }}>
                      {formatBytes(rel.movedBytes, 2)} saved on C:
                    </span>
                  </div>
                  <div className="text-[10px] font-mono wm-ink-2 truncate">
                    {rel.sourcePath}{' '}
                    <span style={{ color: 'var(--accent)' }}>──▶</span> {rel.targetPath}
                  </div>
                  <div className="text-[10px] wm-muted">
                    Moved {formatDateTime(rel.relocatedAt)} · {rel.movedFiles.toLocaleString()} files
                    {rel.envVarName ? ` · Env: ${rel.envVarName}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => window.cacheVault.system.openPath(rel.targetPath)}
                    className="p-1.5 rounded-lg wm-card wm-hover border wm-border wm-ink-2 transition cursor-pointer"
                    title="Open Offloaded Folder"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                  <button
                    disabled={working}
                    onClick={() => handleRestore(rel)}
                    className="px-3 py-1.5 rounded-lg wm-card wm-hover border wm-border text-[11px] font-semibold wm-ink flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Move Back to C:
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
