import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { app } from 'electron';
import { BRAND } from '../../shared/brand';
import type {
  ActiveRelocation,
  HistoryEntry,
  ProtectionSettings,
  QuarantineSession,
  ScanSnapshot,
  VaultState,
} from '../../shared/types';
import { getDrivesInfo } from './drives';
import { inspectLink, pathExists } from './fsUtils';

const DEFAULT_PROTECTION: ProtectionSettings = {
  protectPersonalFolders: true,
  protectedPaths: [],
};

const EMPTY_STATE: VaultState = {
  lifetimeReclaimedBytes: 0,
  quarantineSessions: [],
  history: [],
  activeRelocations: [],
  protection: { ...DEFAULT_PROTECTION, protectedPaths: [] },
  snapshots: [],
};

export function getPersonalFolderRoots(): string[] {
  const userProfile = process.env.USERPROFILE || '';
  const roots = new Set<string>();
  if (userProfile) {
    for (const sub of [
      'Downloads',
      'Desktop',
      'Documents',
      'Pictures',
      'Videos',
      'Music',
      'OneDrive',
      'OneDrive - Personal',
    ]) {
      roots.add(path.join(userProfile, sub));
    }
  }
  for (const envKey of ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial']) {
    const val = process.env[envKey];
    if (val) roots.add(val);
  }
  return Array.from(roots);
}

export function isPathUnderList(targetPath: string, roots: string[]): boolean {
  const norm = path.resolve(targetPath).toLowerCase().replace(/[\\\/]+$/, '');
  for (const r of roots) {
    if (!r) continue;
    const rn = path.resolve(r).toLowerCase().replace(/[\\\/]+$/, '');
    if (norm === rn || norm.startsWith(rn + '\\')) return true;
  }
  return false;
}

function getStateFilePath(): string {
  return path.join(app.getPath('userData'), 'vault-state.json');
}

export async function loadVaultState(): Promise<VaultState> {
  const filePath = getStateFilePath();
  try {
    const raw = await fsp.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<VaultState>;
    const state: VaultState = {
      lifetimeReclaimedBytes: parsed.lifetimeReclaimedBytes ?? 0,
      quarantineSessions: Array.isArray(parsed.quarantineSessions) ? parsed.quarantineSessions : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      activeRelocations: Array.isArray(parsed.activeRelocations) ? parsed.activeRelocations : [],
      protection: {
        protectPersonalFolders: parsed.protection?.protectPersonalFolders ?? true,
        protectedPaths: Array.isArray(parsed.protection?.protectedPaths)
          ? parsed.protection!.protectedPaths
          : [],
      },
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
    };

    // Refresh health status of active relocations
    for (const rel of state.activeRelocations) {
      const link = await inspectLink(rel.sourcePath);
      const targetOk = await pathExists(rel.targetPath);
      rel.healthy = link.isJunction && targetOk;
    }

    return state;
  } catch {
    return {
      ...EMPTY_STATE,
      quarantineSessions: [],
      history: [],
      activeRelocations: [],
      protection: { protectPersonalFolders: true, protectedPaths: [] },
      snapshots: [],
    };
  }
}

export async function updateProtectionSettings(
  patch: Partial<ProtectionSettings>,
): Promise<VaultState> {
  const state = await loadVaultState();
  state.protection = {
    protectPersonalFolders:
      patch.protectPersonalFolders ?? state.protection.protectPersonalFolders,
    protectedPaths: patch.protectedPaths ?? state.protection.protectedPaths,
  };
  await saveVaultState(state);
  return state;
}

export async function saveVaultState(state: VaultState): Promise<void> {
  const filePath = getStateFilePath();
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${Date.now()}.tmp`;
  await fsp.writeFile(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  await fsp.rename(tmpPath, filePath);
}

export async function recordScanSnapshot(snapshot: ScanSnapshot): Promise<void> {
  const state = await loadVaultState();
  state.snapshots.unshift(snapshot);
  if (state.snapshots.length > 30) {
    state.snapshots = state.snapshots.slice(0, 30);
  }
  await saveVaultState(state);
}

export async function appendHistory(entry: HistoryEntry): Promise<VaultState> {
  const state = await loadVaultState();
  state.history.unshift(entry);
  if (state.history.length > 100) {
    state.history = state.history.slice(0, 100);
  }
  if (entry.type === 'clean' || entry.type === 'duplicates') {
    state.lifetimeReclaimedBytes += entry.reclaimedBytes;
  }
  await saveVaultState(state);
  return state;
}

export async function addQuarantineSession(session: QuarantineSession): Promise<VaultState> {
  const state = await loadVaultState();
  state.quarantineSessions.unshift(session);
  await saveVaultState(state);
  return state;
}

export async function addActiveRelocation(rel: ActiveRelocation): Promise<VaultState> {
  const state = await loadVaultState();
  state.activeRelocations = state.activeRelocations.filter(
    (r) => r.sourcePath.toLowerCase() !== rel.sourcePath.toLowerCase(),
  );
  state.activeRelocations.unshift(rel);
  await saveVaultState(state);
  return state;
}

export async function removeActiveRelocation(id: string): Promise<VaultState> {
  const state = await loadVaultState();
  state.activeRelocations = state.activeRelocations.filter((r) => r.id !== id);
  await saveVaultState(state);
  return state;
}

/**
 * Picks the best drive for the Quarantine Vault (prefers secondary drive with most free space
 * so quarantining files from C: immediately frees C: drive space).
 */
export async function resolveQuarantineBaseDir(): Promise<string> {
  const drives = await getDrivesInfo();
  const nonSys = drives
    .filter((d) => !d.isSystem && d.freeBytes > 2 * 1024 ** 3)
    .sort((a, b) => b.freeBytes - a.freeBytes)[0];

  if (nonSys) {
    const dir = path.join(`${nonSys.letter}:\\`, BRAND.quarantineDirName);
    try {
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    } catch {
      // Fallback to userData
    }
  }

  const fallback = path.join(app.getPath('userData'), BRAND.quarantineDirName);
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}
