import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { shell } from 'electron';
import type {
  CleanItemResult,
  CleanMode,
  CleanProgressEvent,
  CleanResult,
  CleanTarget,
  QuarantineEntryRecord,
  QuarantineSession,
} from '../../shared/types';
import { getRealDirStats, isHardProtectedPath, mapWithConcurrency, pathExists } from './fsUtils';
import {
  addQuarantineSession,
  appendHistory,
  getPersonalFolderRoots,
  isPathUnderList,
  loadVaultState,
  resolveQuarantineBaseDir,
  saveVaultState,
} from './vaultStore';

let activeCancelRequested = false;

export function cancelActiveClean(): void {
  activeCancelRequested = true;
}

async function collectFilesForTarget(
  target: CleanTarget,
): Promise<Array<{ filePath: string; sizeBytes: number }>> {
  const files: Array<{ filePath: string; sizeBytes: number }> = [];
  const extSet = target.fileExtensions?.length
    ? new Set(target.fileExtensions.map((e) => e.toLowerCase()))
    : null;
  const minAgeCutoff =
    target.minAgeDays && target.minAgeDays > 0
      ? Date.now() - target.minAgeDays * 86_400_000
      : null;

  for (const rootPath of target.paths) {
    if (activeCancelRequested) break;
    if (isHardProtectedPath(rootPath)) continue;

    let rootStat;
    try {
      rootStat = await fsp.lstat(rootPath);
    } catch {
      continue;
    }
    if (rootStat.isSymbolicLink()) continue;

    if (rootStat.isFile()) {
      const ext = path.extname(rootPath).toLowerCase();
      if (extSet && !extSet.has(ext)) continue;
      if (minAgeCutoff && rootStat.mtimeMs > minAgeCutoff) continue;
      files.push({ filePath: rootPath, sizeBytes: rootStat.size });
      continue;
    }

    const stack: string[] = [rootPath];
    while (stack.length > 0 && !activeCancelRequested) {
      const current = stack.pop()!;
      if (isHardProtectedPath(current)) continue;

      let dir;
      try {
        dir = await fsp.opendir(current);
      } catch {
        continue;
      }

      try {
        for await (const entry of dir) {
          if (activeCancelRequested) break;
          if (entry.isSymbolicLink()) continue;
          const full = path.join(current, entry.name);
          if (entry.isDirectory()) {
            stack.push(full);
          } else if (entry.isFile()) {
            if (extSet) {
              const ext = path.extname(entry.name).toLowerCase();
              if (!extSet.has(ext)) continue;
            }
            try {
              const st = await fsp.lstat(full);
              if (minAgeCutoff && st.mtimeMs > minAgeCutoff) continue;
              files.push({ filePath: full, sizeBytes: st.size });
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // ignore
      }
    }
  }

  return files;
}

async function moveFileAcrossVolumes(src: string, dest: string): Promise<void> {
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  try {
    await fsp.rename(src, dest);
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EXDEV') {
      await fsp.copyFile(src, dest);
      await fsp.unlink(src);
    } else {
      throw err;
    }
  }
}

async function pruneEmptySubdirs(rootPath: string): Promise<void> {
  if (isHardProtectedPath(rootPath)) return;
  try {
    const st = await fsp.lstat(rootPath);
    if (!st.isDirectory() || st.isSymbolicLink()) return;
    const entries = await fsp.readdir(rootPath, { withFileTypes: true });
    for (const e of entries) {
      if (e.isDirectory() && !e.isSymbolicLink()) {
        const sub = path.join(rootPath, e.name);
        await pruneEmptySubdirs(sub);
        try {
          const remaining = await fsp.readdir(sub);
          if (remaining.length === 0) {
            await fsp.rmdir(sub);
          }
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }
}

/**
 * Resolves the effective deletion action for a target under the chosen mode:
 * - 'smart': Green-tier disposable caches -> fast parallel direct delete (immediate C: space release);
 *            AI/Dev & Review & Duplicates -> Quarantine Vault on D: (immediate C: release + 1-click undo).
 */
function resolveEffectiveAction(
  mode: CleanMode,
  tier: CleanTarget['tier'],
): 'direct' | 'quarantine' | 'recycle' {
  if (mode === 'permanent') return 'direct';
  if (mode === 'quarantine') return 'quarantine';
  if (mode === 'recycle') return 'recycle';
  // smart mode
  return tier === 'safe' ? 'direct' : 'quarantine';
}

export async function executeSafeClean(
  targets: CleanTarget[],
  mode: CleanMode,
  onProgress?: (ev: CleanProgressEvent) => void,
  options?: { allowPersonalFolderTargets?: boolean },
): Promise<CleanResult> {
  activeCancelRequested = false;

  const vaultState = await loadVaultState();
  const protectedRoots = [
    ...vaultState.protection.protectedPaths,
    ...(vaultState.protection.protectPersonalFolders && !options?.allowPersonalFolderTargets
      ? getPersonalFolderRoots()
      : []),
  ];
  const isBlockedByShield = (p: string) =>
    isHardProtectedPath(p) || isPathUnderList(p, protectedRoots);

  const sessionId = `clean-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const timestamp = Date.now();
  const needsQuarantine = targets.some((t) => resolveEffectiveAction(mode, t.tier) === 'quarantine');

  let quarantineDir: string | undefined;
  const quarantineEntries: QuarantineEntryRecord[] = [];

  if (needsQuarantine) {
    const base = await resolveQuarantineBaseDir();
    quarantineDir = path.join(base, sessionId);
    await fsp.mkdir(quarantineDir, { recursive: true });
  }

  let totalReclaimed = 0;
  let totalDeleted = 0;
  let totalSkippedLocked = 0;
  let totalSkippedLockedBytes = 0;
  const itemResults: CleanItemResult[] = [];
  let lastEmitMs = 0;

  const emitProgress = (
    currentName: string,
    completedCount: number,
    processedFiles: number,
    totalFiles: number,
    force = false,
  ) => {
    const now = Date.now();
    if (!force && now - lastEmitMs < 120) return;
    lastEmitMs = now;

    const itemFrac = totalFiles > 0 ? Math.min(1, processedFiles / totalFiles) : 0;
    const overallPct = Math.min(
      99,
      Math.round(((completedCount + itemFrac) / Math.max(1, targets.length)) * 100),
    );
    onProgress?.({
      currentName,
      completedCount,
      totalCount: targets.length,
      processedFiles,
      totalFiles,
      reclaimedBytesSoFar: totalReclaimed,
      skippedLockedSoFar: totalSkippedLocked,
      percent: overallPct,
    });
  };

  for (let i = 0; i < targets.length; i++) {
    if (activeCancelRequested) break;
    const target = targets[i];
    const action = resolveEffectiveAction(mode, target.tier);

    emitProgress(`Indexing ${target.name}…`, i, 0, 0, true);

    let itemReclaimed = 0;
    let itemDeleted = 0;
    let itemLocked = 0;
    let itemLockedBytes = 0;
    let totalInTarget = 0;
    let processedInTarget = 0;

    // Fast folder-batched Recycle Bin path when trashing whole directories without filters
    if (action === 'recycle' && !target.fileExtensions?.length && !target.minAgeDays) {
      const topEntries: Array<{ entryPath: string; isDir: boolean }> = [];
      for (const rootPath of target.paths) {
        if (isBlockedByShield(rootPath)) continue;
        try {
          const st = await fsp.lstat(rootPath);
          if (st.isSymbolicLink()) continue;
          if (st.isFile()) {
            topEntries.push({ entryPath: rootPath, isDir: false });
          } else if (st.isDirectory()) {
            const children = await fsp.readdir(rootPath, { withFileTypes: true });
            for (const c of children) {
              if (!c.isSymbolicLink()) {
                topEntries.push({ entryPath: path.join(rootPath, c.name), isDir: c.isDirectory() });
              }
            }
          }
        } catch {
          // ignore
        }
      }

      totalInTarget = topEntries.length;
      emitProgress(target.name, i, 0, totalInTarget, true);

      for (const entry of topEntries) {
        if (activeCancelRequested) break;
        if (isHardProtectedPath(entry.entryPath)) continue;

        const stats = await getRealDirStats(entry.entryPath);
        try {
          await shell.trashItem(entry.entryPath);
          itemReclaimed += stats.sizeBytes;
          itemDeleted += Math.max(1, stats.fileCount);
          totalReclaimed += stats.sizeBytes;
          totalDeleted += Math.max(1, stats.fileCount);
        } catch {
          // If a subfolder contains a locked file, skip just the locked items cleanly
          itemLocked += Math.max(1, stats.fileCount);
          itemLockedBytes += stats.sizeBytes;
          totalSkippedLocked += Math.max(1, stats.fileCount);
          totalSkippedLockedBytes += stats.sizeBytes;
        }
        processedInTarget += 1;
        emitProgress(target.name, i, processedInTarget, totalInTarget);
      }
    } else {
      // High-speed parallel worker pool for direct unlink (32x) & quarantine (16x) & filtered recycle (4x)
      const files = await collectFilesForTarget(target);
      totalInTarget = files.length;
      emitProgress(target.name, i, 0, totalInTarget, true);

      const concurrency = action === 'direct' ? 32 : action === 'quarantine' ? 16 : 4;

      await mapWithConcurrency(files, concurrency, async (file) => {
        if (activeCancelRequested) return;
        if (isBlockedByShield(file.filePath)) return;

        try {
          if (action === 'direct') {
            await fsp.unlink(file.filePath);
          } else if (action === 'quarantine' && quarantineDir) {
            const safeRel = file.filePath.replace(/[:\\\/]+/g, path.sep).replace(/^\\+/, '');
            const destPath = path.join(quarantineDir, safeRel);
            await moveFileAcrossVolumes(file.filePath, destPath);
            quarantineEntries.push({
              originalPath: file.filePath,
              quarantinedPath: destPath,
              sizeBytes: file.sizeBytes,
            });
          } else {
            await shell.trashItem(file.filePath);
          }
          itemReclaimed += file.sizeBytes;
          itemDeleted += 1;
          totalReclaimed += file.sizeBytes;
          totalDeleted += 1;
        } catch {
          itemLocked += 1;
          itemLockedBytes += file.sizeBytes;
          totalSkippedLocked += 1;
          totalSkippedLockedBytes += file.sizeBytes;
        } finally {
          processedInTarget += 1;
          emitProgress(target.name, i, processedInTarget, totalInTarget);
        }
      });

      if (!activeCancelRequested && !target.fileExtensions?.length) {
        for (const p of target.paths) {
          await pruneEmptySubdirs(p);
        }
      }
    }

    let status: CleanItemResult['status'] = 'cleaned';
    if (itemDeleted === 0 && itemLocked > 0) status = 'skipped';
    else if (itemLocked > 0) status = 'partial';
    else if (itemDeleted === 0) status = 'skipped';

    itemResults.push({
      id: target.id,
      name: target.name,
      reclaimedBytes: itemReclaimed,
      deletedFiles: itemDeleted,
      skippedLockedFiles: itemLocked,
      skippedLockedBytes: itemLockedBytes,
      status,
    });

    emitProgress(target.name, i + 1, totalInTarget, totalInTarget, true);
  }

  onProgress?.({
    currentName: activeCancelRequested ? 'Cancelled — finalizing report…' : 'Finalizing verified report…',
    completedCount: targets.length,
    totalCount: targets.length,
    processedFiles: totalDeleted + totalSkippedLocked,
    totalFiles: totalDeleted + totalSkippedLocked,
    reclaimedBytesSoFar: totalReclaimed,
    skippedLockedSoFar: totalSkippedLocked,
    percent: 100,
  });

  if (quarantineDir && quarantineEntries.length > 0) {
    const quarantinedBytes = quarantineEntries.reduce((a, b) => a + b.sizeBytes, 0);
    const session: QuarantineSession = {
      sessionId,
      timestamp,
      label:
        targets.length === 1
          ? targets[0].name
          : `${targets.length} categories (${targets[0].name}, …)`,
      totalBytes: quarantinedBytes,
      fileCount: quarantineEntries.length,
      quarantineDir,
      restored: false,
      entries: quarantineEntries,
    };
    await fsp.writeFile(
      path.join(quarantineDir, 'manifest.json'),
      JSON.stringify(session, null, 2),
      'utf8',
    );
    await addQuarantineSession(session);
  } else if (quarantineDir) {
    // Clean up unused empty quarantine dir
    await fsp.rm(quarantineDir, { recursive: true, force: true }).catch(() => {});
  }

  if (totalDeleted > 0 || totalReclaimed > 0) {
    await appendHistory({
      id: sessionId,
      timestamp,
      type: 'clean',
      title:
        targets.length === 1
          ? `Cleaned ${targets[0].name}`
          : `Safe Sweep (${targets.length} categories)`,
      mode,
      reclaimedBytes: totalReclaimed,
      filesAffected: totalDeleted,
      skippedLockedFiles: totalSkippedLocked,
    });
  }

  return {
    sessionId,
    timestamp,
    mode,
    reclaimedBytes: totalReclaimed,
    deletedFiles: totalDeleted,
    skippedLockedFiles: totalSkippedLocked,
    skippedLockedBytes: totalSkippedLockedBytes,
    quarantinePath: quarantineEntries.length > 0 ? quarantineDir : undefined,
    cancelled: activeCancelRequested,
    itemResults,
  };
}

export async function cleanDuplicateFiles(
  filePaths: string[],
  mode: CleanMode,
  onProgress?: (ev: CleanProgressEvent) => void,
): Promise<CleanResult> {
  const safePaths = filePaths.filter((p) => !isHardProtectedPath(p));
  const target: CleanTarget = {
    id: 'duplicate-cleanup',
    name: `Duplicate Files (${safePaths.length} files)`,
    paths: safePaths,
    tier: 'review',
  };
  return executeSafeClean([target], mode, onProgress, { allowPersonalFolderTargets: true });
}

export async function restoreQuarantineSession(
  sessionId: string,
): Promise<{ restoredFiles: number; failedFiles: number; restoredBytes: number }> {
  const state = await loadVaultState();
  const session = state.quarantineSessions.find((s) => s.sessionId === sessionId);
  if (!session) {
    throw new Error('Quarantine session not found.');
  }

  let restoredFiles = 0;
  let failedFiles = 0;
  let restoredBytes = 0;

  for (const entry of session.entries) {
    try {
      if (await pathExists(entry.quarantinedPath)) {
        await moveFileAcrossVolumes(entry.quarantinedPath, entry.originalPath);
        restoredFiles += 1;
        restoredBytes += entry.sizeBytes;
      }
    } catch {
      failedFiles += 1;
    }
  }

  session.restored = failedFiles === 0;
  if (session.restored) {
    try {
      await fsp.rm(session.quarantineDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }

  await saveVaultState(state);
  await appendHistory({
    id: `restore-${Date.now()}`,
    timestamp: Date.now(),
    type: 'restore',
    title: `Restored "${session.label}"`,
    reclaimedBytes: restoredBytes,
    filesAffected: restoredFiles,
    skippedLockedFiles: failedFiles,
  });

  return { restoredFiles, failedFiles, restoredBytes };
}

export async function purgeQuarantineSession(sessionId: string): Promise<void> {
  const state = await loadVaultState();
  const idx = state.quarantineSessions.findIndex((s) => s.sessionId === sessionId);
  if (idx === -1) return;
  const session = state.quarantineSessions[idx];
  try {
    await fsp.rm(session.quarantineDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
  state.quarantineSessions.splice(idx, 1);
  await saveVaultState(state);
}
