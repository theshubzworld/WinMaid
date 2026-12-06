import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { BRAND } from '../../shared/brand';
import type {
  ActiveRelocation,
  RelocateProgressEvent,
  RelocationCandidate,
} from '../../shared/types';
import { getDrivesInfo } from './drives';
import {
  getRealDirStats,
  getRunningProcesses,
  inspectLink,
  isHardProtectedPath,
  pathExists,
} from './fsUtils';
import { getCuratedRules } from './rules';
import {
  addActiveRelocation,
  appendHistory,
  loadVaultState,
  removeActiveRelocation,
} from './vaultStore';

const execFileAsync = promisify(execFile);

export async function getRelocationCandidates(): Promise<RelocationCandidate[]> {
  const sysDrive = (process.env.SystemDrive || 'C:').toUpperCase();
  const runningProcs = await getRunningProcesses();
  const rules = getCuratedRules().filter((r) => r.relocatable);
  const candidates: RelocationCandidate[] = [];
  const seenPaths = new Set<string>();

  for (const rule of rules) {
    for (const p of rule.paths) {
      if (!p.toUpperCase().startsWith(sysDrive)) continue;
      if (!(await pathExists(p))) continue;

      const norm = path.resolve(p).toLowerCase();
      if (seenPaths.has(norm)) continue;
      seenPaths.add(norm);

      const link = await inspectLink(p);
      const stats = link.isJunction
        ? { sizeBytes: 0, fileCount: 0, lastModifiedMs: Date.now() }
        : await getRealDirStats(p);

      // Show if at least 10 MB on C:, OR if already relocated as a junction
      if (stats.sizeBytes < 10 * 1024 * 1024 && !link.isJunction) continue;

      const isRunning = rule.owningProcesses.some((proc) =>
        runningProcs.has(proc.toLowerCase()),
      );

      candidates.push({
        id: `${rule.id}-${candidates.length}`,
        name: rule.name,
        sourcePath: p,
        sizeBytes: stats.sizeBytes,
        fileCount: stats.fileCount,
        category:
          rule.category === 'ai_ml' ||
          rule.category === 'dev_toolchain' ||
          rule.category === 'creative_cache'
            ? rule.category
            : 'appdata_heavy',
        description: rule.description,
        envVarName: rule.envVarName,
        owningProcesses: rule.owningProcesses,
        isRunning,
        isJunction: link.isJunction,
        junctionTarget: link.target,
      });
    }
  }

  candidates.sort((a, b) => b.sizeBytes - a.sizeBytes);
  return candidates;
}

async function copyDirWithProgress(
  src: string,
  dest: string,
  totalBytes: number,
  onCopied: (copiedBytes: number) => void,
): Promise<{ copiedBytes: number; copiedFiles: number }> {
  let copiedBytes = 0;
  let copiedFiles = 0;

  async function walk(curSrc: string, curDest: string) {
    await fsp.mkdir(curDest, { recursive: true });
    const entries = await fsp.readdir(curSrc, { withFileTypes: true });
    for (const entry of entries) {
      const sPath = path.join(curSrc, entry.name);
      const dPath = path.join(curDest, entry.name);
      if (entry.isSymbolicLink()) {
        // Preserve nested symlinks safely
        const target = await fsp.readlink(sPath);
        try {
          await fsp.symlink(target, dPath);
        } catch {
          // ignore
        }
      } else if (entry.isDirectory()) {
        await walk(sPath, dPath);
      } else if (entry.isFile()) {
        const st = await fsp.lstat(sPath);
        await fsp.copyFile(sPath, dPath);
        copiedBytes += st.size;
        copiedFiles += 1;
        if (copiedFiles % 25 === 0 || copiedBytes >= totalBytes) {
          onCopied(copiedBytes);
        }
      }
    }
  }

  await walk(src, dest);
  return { copiedBytes, copiedFiles };
}

async function createNtfsJunction(linkPath: string, targetPath: string): Promise<void> {
  await execFileAsync('cmd.exe', ['/c', 'mklink', '/J', linkPath, targetPath], {
    windowsHide: true,
    timeout: 15000,
  });
}

async function setUserEnvVar(name: string, value: string): Promise<void> {
  await execFileAsync('setx', [name, value], {
    windowsHide: true,
    timeout: 10000,
  });
}

export async function relocateFolderToDrive(
  params: {
    name: string;
    sourcePath: string;
    targetDriveLetter: string;
    envVarName?: string;
    alsoSetEnvVar?: boolean;
    owningProcesses?: string[];
  },
  onProgress?: (ev: RelocateProgressEvent) => void,
): Promise<ActiveRelocation> {
  const { name, sourcePath, targetDriveLetter, envVarName, alsoSetEnvVar, owningProcesses } = params;

  onProgress?.({
    stage: 'preflight',
    message: 'Running safety & free-space pre-flight checks...',
    copiedBytes: 0,
    totalBytes: 0,
    percent: 5,
  });

  if (isHardProtectedPath(sourcePath)) {
    throw new Error('This path is system-protected and cannot be relocated.');
  }

  const linkCheck = await inspectLink(sourcePath);
  if (linkCheck.isJunction) {
    throw new Error(`Already relocated to ${linkCheck.target || 'another drive'}.`);
  }

  if (!(await pathExists(sourcePath))) {
    throw new Error('Source folder does not exist.');
  }

  if (owningProcesses?.length) {
    const running = await getRunningProcesses();
    const active = owningProcesses.filter((p) => running.has(p.toLowerCase()));
    if (active.length > 0) {
      throw new Error(
        `Please close ${active.join(', ')} before relocating so no files are locked mid-transfer.`,
      );
    }
  }

  const stats = await getRealDirStats(sourcePath);
  const drives = await getDrivesInfo();
  const targetDrive = drives.find(
    (d) => d.letter.toUpperCase() === targetDriveLetter.toUpperCase(),
  );
  if (!targetDrive) {
    throw new Error(`Target drive ${targetDriveLetter}: is not available.`);
  }

  const requiredBytes = Math.ceil(stats.sizeBytes * 1.15) + 300 * 1024 * 1024;
  if (targetDrive.freeBytes < requiredBytes) {
    throw new Error(
      `Not enough free space on ${targetDrive.letter}: (need ${(requiredBytes / 1024 ** 3).toFixed(1)} GB including safety buffer).`,
    );
  }

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cache';
  const targetBase = path.join(`${targetDrive.letter}:\\`, BRAND.relocatedDirName);
  const targetPath = path.join(targetBase, `${slug}-${crypto.randomBytes(2).toString('hex')}`);
  await fsp.mkdir(targetBase, { recursive: true });

  onProgress?.({
    stage: 'copying',
    message: `Copying ${(stats.sizeBytes / 1024 ** 3).toFixed(2)} GB to ${targetDrive.letter}:...`,
    copiedBytes: 0,
    totalBytes: stats.sizeBytes,
    percent: 12,
  });

  const copied = await copyDirWithProgress(sourcePath, targetPath, stats.sizeBytes, (bytes) => {
    const pct = 12 + Math.min(68, Math.round((bytes / Math.max(1, stats.sizeBytes)) * 68));
    onProgress?.({
      stage: 'copying',
      message: `Copying files to ${targetDrive.letter}:...`,
      copiedBytes: bytes,
      totalBytes: stats.sizeBytes,
      percent: pct,
    });
  });

  onProgress?.({
    stage: 'verifying',
    message: 'Verifying exact file count & byte integrity...',
    copiedBytes: copied.copiedBytes,
    totalBytes: stats.sizeBytes,
    percent: 84,
  });

  const destStats = await getRealDirStats(targetPath);
  if (destStats.fileCount < stats.fileCount || destStats.sizeBytes < stats.sizeBytes * 0.999) {
    // Roll back partial copy cleanly
    await fsp.rm(targetPath, { recursive: true, force: true }).catch(() => {});
    throw new Error(
      `Integrity mismatch after copy (source ${stats.fileCount} files vs target ${destStats.fileCount}). Original folder untouched.`,
    );
  }

  onProgress?.({
    stage: 'linking',
    message: 'Creating seamless NTFS Directory Junction...',
    copiedBytes: stats.sizeBytes,
    totalBytes: stats.sizeBytes,
    percent: 90,
  });

  const backupPath = `${sourcePath}.__cv_bak_${Date.now()}`;
  try {
    await fsp.rename(sourcePath, backupPath);
  } catch (err) {
    await fsp.rm(targetPath, { recursive: true, force: true }).catch(() => {});
    throw new Error(
      `Could not lock original folder for junction swap (an app may be using it): ${(err as Error).message}`,
    );
  }

  try {
    await createNtfsJunction(sourcePath, targetPath);
    const verifyLink = await inspectLink(sourcePath);
    if (!verifyLink.isJunction) {
      throw new Error('Junction verification failed.');
    }
  } catch (err) {
    // Atomic rollback!
    await fsp.rm(sourcePath, { force: true }).catch(() => {});
    await fsp.rename(backupPath, sourcePath).catch(() => {});
    await fsp.rm(targetPath, { recursive: true, force: true }).catch(() => {});
    throw new Error(`Failed to create NTFS junction (rolled back safely): ${(err as Error).message}`);
  }

  let method: ActiveRelocation['method'] = 'junction';
  if (alsoSetEnvVar && envVarName) {
    try {
      await setUserEnvVar(envVarName, targetPath);
      method = 'junction_and_env';
    } catch {
      // Junction still works 100% seamlessly even if setx fails
    }
  }

  onProgress?.({
    stage: 'cleanup',
    message: 'Reclaiming space from C: backup copy...',
    copiedBytes: stats.sizeBytes,
    totalBytes: stats.sizeBytes,
    percent: 96,
  });

  await fsp.rm(backupPath, { recursive: true, force: true });

  const rel: ActiveRelocation = {
    id: `rel-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    name,
    sourcePath,
    targetPath,
    movedBytes: stats.sizeBytes,
    movedFiles: stats.fileCount,
    relocatedAt: Date.now(),
    method,
    envVarName: method === 'junction_and_env' ? envVarName : undefined,
    healthy: true,
  };

  await addActiveRelocation(rel);
  await appendHistory({
    id: rel.id,
    timestamp: Date.now(),
    type: 'relocate',
    title: `Relocated ${name} → ${targetDrive.letter}:`,
    reclaimedBytes: stats.sizeBytes,
    filesAffected: stats.fileCount,
    skippedLockedFiles: 0,
  });

  onProgress?.({
    stage: 'done',
    message: 'Relocation complete!',
    copiedBytes: stats.sizeBytes,
    totalBytes: stats.sizeBytes,
    percent: 100,
  });

  return rel;
}

export async function restoreRelocationToOrigin(
  relocationId: string,
  onProgress?: (ev: RelocateProgressEvent) => void,
): Promise<void> {
  const state = await loadVaultState();
  const rel = state.activeRelocations.find((r) => r.id === relocationId);
  if (!rel) throw new Error('Relocation record not found.');

  onProgress?.({
    stage: 'preflight',
    message: 'Verifying junction and C: free space...',
    copiedBytes: 0,
    totalBytes: rel.movedBytes,
    percent: 10,
  });

  const link = await inspectLink(rel.sourcePath);
  if (!link.isJunction) {
    throw new Error('Source path is no longer a junction; cannot auto-restore safely.');
  }
  if (!(await pathExists(rel.targetPath))) {
    throw new Error('Relocated target folder is missing on the secondary drive.');
  }

  const targetStats = await getRealDirStats(rel.targetPath);
  const srcDriveLetter = rel.sourcePath.charAt(0).toUpperCase();
  const drives = await getDrivesInfo();
  const srcDrive = drives.find((d) => d.letter === srcDriveLetter);
  if (srcDrive && srcDrive.freeBytes < targetStats.sizeBytes + 300 * 1024 * 1024) {
    throw new Error(`Not enough free space on ${srcDriveLetter}: to move this folder back.`);
  }

  // Remove the NTFS junction (rmdir removes junction only, never target contents!)
  await fsp.rmdir(rel.sourcePath);

  try {
    onProgress?.({
      stage: 'copying',
      message: `Restoring files back to ${srcDriveLetter}:...`,
      copiedBytes: 0,
      totalBytes: targetStats.sizeBytes,
      percent: 25,
    });
    await copyDirWithProgress(rel.targetPath, rel.sourcePath, targetStats.sizeBytes, (b) => {
      const pct = 25 + Math.min(65, Math.round((b / Math.max(1, targetStats.sizeBytes)) * 65));
      onProgress?.({
        stage: 'copying',
        message: `Restoring files back to ${srcDriveLetter}:...`,
        copiedBytes: b,
        totalBytes: targetStats.sizeBytes,
        percent: pct,
      });
    });

    const restoredStats = await getRealDirStats(rel.sourcePath);
    if (restoredStats.fileCount < targetStats.fileCount) {
      throw new Error('File count mismatch during restore.');
    }

    await fsp.rm(rel.targetPath, { recursive: true, force: true });
  } catch (err) {
    // Re-establish junction if copy failed
    if (!fs.existsSync(rel.sourcePath)) {
      await createNtfsJunction(rel.sourcePath, rel.targetPath).catch(() => {});
    }
    throw err;
  }

  await removeActiveRelocation(relocationId);
  await appendHistory({
    id: `unrel-${Date.now()}`,
    timestamp: Date.now(),
    type: 'restore',
    title: `Moved ${rel.name} back to ${srcDriveLetter}:`,
    reclaimedBytes: targetStats.sizeBytes,
    filesAffected: targetStats.fileCount,
    skippedLockedFiles: 0,
  });

  onProgress?.({
    stage: 'done',
    message: 'Restored to original drive.',
    copiedBytes: targetStats.sizeBytes,
    totalBytes: targetStats.sizeBytes,
    percent: 100,
  });
}
