import fsp from 'node:fs/promises';
import path from 'node:path';
import type {
  AppDataFolderEntry,
  DailyDeltaSummary,
  DailyGrowingFolder,
  FullScanResult,
  PlaybookStep,
  ScanItem,
  ScanProgressEvent,
  SmartRecommendation,
} from '../../shared/types';
import { resolveAppKnowledge } from './appKnowledge';
import { getDrivesInfo } from './drives';
import { inspectHiddenGiants } from './hiddenGiants';
import { buildCDriveMacroMap } from './macroMap';
import { getRecycleBinStats } from './recycleBin';
import {
  getPersonalFolderRoots,
  isPathUnderList,
  loadVaultState,
  recordScanSnapshot,
} from './vaultStore';
import {
  getInstalledAppNames,
  getRealDirStats,
  getRunningProcesses,
  inspectLink,
  mapWithConcurrency,
  pathExists,
} from './fsUtils';
import {
  ELECTRON_CACHE_SUBDIRS,
  getCuratedRules,
  KNOWN_SYSTEM_VENDORS,
} from './rules';

function normalizeToken(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function matchesInstalledApp(folderName: string, installedTokens: string[]): string | undefined {
  const norm = normalizeToken(folderName);
  if (norm.length < 3) return undefined;
  for (const app of installedTokens) {
    const appNorm = normalizeToken(app);
    if (appNorm.length < 3) continue;
    if (appNorm.includes(norm) || norm.includes(appNorm)) {
      return app;
    }
  }
  return undefined;
}

const AI_DEV_FOLDER_HINTS = [
  'pip',
  'uv',
  'conda',
  'huggingface',
  'torch',
  'ollama',
  'lm-studio',
  'lmstudio',
  'npm-cache',
  'pnpm',
  'yarn',
  'ms-playwright',
  'puppeteer',
  'electron',
  'electron-builder',
  'nuget',
  'gradle',
  'cargo',
  'comfyui',
  'docker',
  'jetbrains',
  'python',
  'node',
  'deno',
  'bun',
];

const SAFE_CACHE_FOLDER_HINTS = [
  'temp',
  'cache',
  'crashdumps',
  'd3dscache',
  'squirreltemp',
  'fontcache',
  'iconcache',
];

let lastGiantsResult: Awaited<ReturnType<typeof inspectHiddenGiants>> | null = null;
let lastAppDataTotalBytes = 0;

export async function refreshHiddenGiantsOnly() {
  const [drives, giantsResult] = await Promise.all([getDrivesInfo(), inspectHiddenGiants()]);
  lastGiantsResult = giantsResult;
  const sysDrive = drives.find((d) => d.isSystem) || drives[0];
  const macroMap = await buildCDriveMacroMap({
    sysDrive,
    appDataTotalBytes: lastAppDataTotalBytes,
    systemFilesBytes: giantsResult.systemFilesBytes,
    vhdxBytes: giantsResult.vhdxBytes,
    reuseStaticBuckets: true,
  });
  return {
    drives,
    hiddenGiants: giantsResult.items,
    macroMap,
  };
}

export async function refreshBinAndDrivesOnly() {
  const [drives, recycleBin] = await Promise.all([getDrivesInfo(), getRecycleBinStats()]);
  return { drives, recycleBin };
}

export async function runFullSystemScan(
  onProgress?: (ev: ScanProgressEvent) => void,
  options?: { quickRefresh?: boolean },
): Promise<FullScanResult> {
  const startedAt = Date.now();
  const quickRefresh = Boolean(options?.quickRefresh);

  onProgress?.({ phase: 'drives', message: 'Reading drive health, Recycle Bin & running apps...', percent: 5 });
  const [drives, recycleBin, runningProcs, installedApps, vaultState] = await Promise.all([
    getDrivesInfo(),
    getRecycleBinStats(),
    getRunningProcesses(),
    getInstalledAppNames(),
    loadVaultState(),
  ]);

  const protection = vaultState.protection;
  const activeProtectedRoots = [
    ...(protection.protectPersonalFolders ? getPersonalFolderRoots() : []),
    ...protection.protectedPaths,
  ];

  // -------------------------------------------------------------------------
  // 1. Evaluate Curated Rules
  // -------------------------------------------------------------------------
  onProgress?.({ phase: 'rules', message: 'Scanning Windows, Browser, GPU & AI/Dev caches...', percent: 18 });
  const rules = getCuratedRules();
  const coveredPathsLower = new Set<string>();

  const curatedItemsRaw = await mapWithConcurrency(rules, 6, async (rule) => {
    const existingPaths: string[] = [];
    let anyJunction = false;
    let junctionTarget: string | undefined;

    for (const p of rule.paths) {
      if (isPathUnderList(p, activeProtectedRoots)) continue;
      if (await pathExists(p)) {
        const link = await inspectLink(p);
        if (link.isJunction) {
          anyJunction = true;
          junctionTarget = link.target;
        }
        existingPaths.push(p);
        coveredPathsLower.add(path.resolve(p).toLowerCase());
      }
    }

    if (existingPaths.length === 0) return null;

    let totalSize = 0;
    let totalFiles = 0;
    let latestMod = 0;

    for (const p of existingPaths) {
      const stats = await getRealDirStats(p, {
        fileExtensions: rule.fileExtensions,
        minAgeDays: rule.minAgeDays,
      });
      totalSize += stats.sizeBytes;
      totalFiles += stats.fileCount;
      if (stats.lastModifiedMs > latestMod) latestMod = stats.lastModifiedMs;
    }

    // Keep relocatable junctions visible even if local C: size is 0 (because it's already moved!)
    if (totalSize < 64 * 1024 && !anyJunction) return null;

    const isRunning = rule.owningProcesses.some((proc) => runningProcs.has(proc.toLowerCase()));

    const item: ScanItem = {
      id: rule.id,
      name: rule.name,
      category: rule.category,
      tier: rule.tier,
      path: existingPaths[0],
      paths: existingPaths,
      sizeBytes: totalSize,
      fileCount: totalFiles,
      lastModifiedMs: latestMod,
      description: rule.description,
      impact: rule.impact,
      owningProcesses: rule.owningProcesses,
      isRunning,
      requiresAdmin: rule.requiresAdmin,
      isJunction: anyJunction,
      junctionTarget,
      relocatable: rule.relocatable,
      recommendedAction: anyJunction ? 'keep' : rule.recommendedAction,
      envVarName: rule.envVarName,
      defaultSelected: !anyJunction && rule.defaultSelected && !isRunning,
      fileExtensions: rule.fileExtensions,
      minAgeDays: rule.minAgeDays,
      knowledge: resolveAppKnowledge(rule.name, existingPaths[0], {
        tier: rule.tier,
        category: rule.category,
      }),
    };
    return item;
  });

  const items: ScanItem[] = curatedItemsRaw.filter((x): x is ScanItem => x !== null);

  // -------------------------------------------------------------------------
  // 2. Auto-Discover Electron / Chromium App Caches across AppData
  // -------------------------------------------------------------------------
  onProgress?.({ phase: 'electron', message: 'Discovering Electron & desktop app caches...', percent: 42 });
  const userProfile = process.env.USERPROFILE || 'C:\\Users\\Default';
  const localRoot = process.env.LOCALAPPDATA || path.join(userProfile, 'AppData', 'Local');
  const roamingRoot = process.env.APPDATA || path.join(userProfile, 'AppData', 'Roaming');
  const localLowRoot = path.join(userProfile, 'AppData', 'LocalLow');

  const electronRoots: Array<{ scope: 'Local' | 'Roaming'; root: string }> = [
    { scope: 'Roaming', root: roamingRoot },
    { scope: 'Local', root: localRoot },
  ];

  const discoveredElectronCandidates: Array<{ appName: string; scope: string; baseDir: string }> = [];
  for (const { scope, root } of electronRoots) {
    try {
      const entries = await fsp.readdir(root, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.isSymbolicLink()) continue;
        const lower = entry.name.toLowerCase();
        if (lower === 'temp' || lower === 'microsoft' || lower === 'google' || lower === 'packages') continue;
        discoveredElectronCandidates.push({
          appName: entry.name,
          scope,
          baseDir: path.join(root, entry.name),
        });
      }
    } catch {
      // ignore
    }
  }

  const electronItemsRaw = await mapWithConcurrency(discoveredElectronCandidates, 8, async (cand) => {
    const foundCachePaths: string[] = [];
    if (isPathUnderList(cand.baseDir, protection.protectedPaths)) return null;
    for (const sub of ELECTRON_CACHE_SUBDIRS) {
      const full = path.join(cand.baseDir, sub);
      if (isPathUnderList(full, protection.protectedPaths)) continue;
      const norm = path.resolve(full).toLowerCase();
      if (coveredPathsLower.has(norm)) continue;
      if (await pathExists(full)) {
        const link = await inspectLink(full);
        if (!link.isJunction) {
          foundCachePaths.push(full);
        }
      }
    }
    if (foundCachePaths.length === 0) return null;

    let sizeBytes = 0;
    let fileCount = 0;
    let latestMod = 0;

    for (const cp of foundCachePaths) {
      const st = await getRealDirStats(cp);
      sizeBytes += st.sizeBytes;
      fileCount += st.fileCount;
      if (st.lastModifiedMs > latestMod) latestMod = st.lastModifiedMs;
      coveredPathsLower.add(path.resolve(cp).toLowerCase());
    }

    // Only surface Electron app caches >= 5 MB so the list stays crisp and meaningful
    if (sizeBytes < 5 * 1024 * 1024) return null;

    const procGuess = `${cand.appName.toLowerCase().replace(/\s+/g, '')}.exe`;
    const isRunning = Array.from(runningProcs).some((p) =>
      p.replace(/[^a-z0-9]/g, '').includes(normalizeToken(cand.appName)) && normalizeToken(cand.appName).length >= 4,
    );

    const item: ScanItem = {
      id: `electron-${cand.scope.toLowerCase()}-${normalizeToken(cand.appName)}`,
      name: `${cand.appName} App Cache`,
      category: 'electron_cache',
      tier: 'safe',
      path: cand.baseDir,
      paths: foundCachePaths,
      sizeBytes,
      fileCount,
      lastModifiedMs: latestMod,
      description: `Cached web assets, GPU shaders, and crash logs inside AppData\\${cand.scope}\\${cand.appName}.`,
      impact: 'Safe: your logins, workspace settings, and chats are untouched; cache rebuilds automatically.',
      owningProcesses: [procGuess],
      isRunning,
      requiresAdmin: false,
      isJunction: false,
      relocatable: false,
      recommendedAction: 'clean',
      defaultSelected: !isRunning,
      knowledge: resolveAppKnowledge(cand.appName, cand.baseDir, {
        tier: 'safe',
        category: 'electron_cache',
      }),
    };
    return item;
  });

  for (const ei of electronItemsRaw) {
    if (ei) items.push(ei);
  }

  // -------------------------------------------------------------------------
  // 3. AppData X-Ray (Top-level breakdown across Local, LocalLow, Roaming)
  // -------------------------------------------------------------------------
  onProgress?.({ phase: 'appdata', message: 'Mapping AppData\\Local, LocalLow & Roaming...', percent: 64 });

  const scopes: Array<{ scope: 'Local' | 'LocalLow' | 'Roaming'; root: string }> = [
    { scope: 'Local', root: localRoot },
    { scope: 'Roaming', root: roamingRoot },
    { scope: 'LocalLow', root: localLowRoot },
  ];

  const topDirs: Array<{ scope: 'Local' | 'LocalLow' | 'Roaming'; name: string; fullPath: string }> = [];
  for (const s of scopes) {
    try {
      const entries = await fsp.readdir(s.root, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
        topDirs.push({
          scope: s.scope,
          name: entry.name,
          fullPath: path.join(s.root, entry.name),
        });
      }
    } catch {
      // ignore
    }
  }

  let processedCount = 0;
  const appDataFoldersRaw = await mapWithConcurrency(topDirs, 8, async (dir) => {
    const link = await inspectLink(dir.fullPath);
    const stats = link.isJunction
      ? { sizeBytes: 0, fileCount: 0, lastModifiedMs: Date.now() }
      : await getRealDirStats(dir.fullPath);

    processedCount += 1;
    if (processedCount % 5 === 0 || processedCount === topDirs.length) {
      const pct = 64 + Math.min(28, Math.round((processedCount / Math.max(1, topDirs.length)) * 28));
      onProgress?.({
        phase: 'appdata',
        message: `Mapping AppData\\${dir.scope}\\${dir.name} (${processedCount}/${topDirs.length})...`,
        percent: pct,
      });
    }

    if (stats.sizeBytes < 2 * 1024 * 1024 && !link.isJunction) return null;

    const lower = dir.name.toLowerCase();
    const daysSinceModified = stats.lastModifiedMs
      ? Math.max(0, Math.floor((Date.now() - stats.lastModifiedMs) / 86_400_000))
      : 0;

    const matchedApp = matchesInstalledApp(dir.name, installedApps);
    const isKnownVendor = KNOWN_SYSTEM_VENDORS.has(lower);
    const isAiDev = AI_DEV_FOLDER_HINTS.some((h) => lower.includes(h));
    const isSafeCache = SAFE_CACHE_FOLDER_HINTS.some((h) => lower === h || lower.endsWith(h));

    const userLocked = isPathUnderList(dir.fullPath, protection.protectedPaths);
    let status: AppDataFolderEntry['status'] = 'active_app';
    if (userLocked) {
      status = 'system';
    } else if (isSafeCache) {
      status = 'safe_cache';
    } else if (isAiDev) {
      status = 'ai_dev';
    } else if (lower === 'microsoft' || lower === 'windows' || lower === 'packages' || lower === 'programs') {
      status = 'system';
    } else if (!matchedApp && !isKnownVendor && daysSinceModified >= 45 && !link.isJunction) {
      status = 'ghost';
    }

    const isRunning = Array.from(runningProcs).some(
      (p) => normalizeToken(dir.name).length >= 4 && p.replace(/[^a-z0-9]/g, '').includes(normalizeToken(dir.name)),
    );

    // Check safe subcaches inside this folder
    const safeSubCachePaths: string[] = [];
    let safeSubCacheBytes = 0;
    if (!link.isJunction && status !== 'system') {
      for (const sub of ELECTRON_CACHE_SUBDIRS) {
        const subFull = path.join(dir.fullPath, sub);
        if (await pathExists(subFull)) {
          const subLink = await inspectLink(subFull);
          if (!subLink.isJunction) {
            const subStats = await getRealDirStats(subFull);
            if (subStats.sizeBytes >= 1024 * 1024) {
              safeSubCachePaths.push(subFull);
              safeSubCacheBytes += subStats.sizeBytes;
            }
          }
        }
      }
    }

    const relocatable =
      !link.isJunction &&
      status !== 'system' &&
      status !== 'safe_cache' &&
      stats.sizeBytes >= 150 * 1024 * 1024;

    const entry: AppDataFolderEntry = {
      id: `appdata-${dir.scope.toLowerCase()}-${normalizeToken(dir.name)}`,
      name: dir.name,
      scope: dir.scope,
      path: dir.fullPath,
      sizeBytes: stats.sizeBytes,
      fileCount: stats.fileCount,
      lastModifiedMs: stats.lastModifiedMs,
      daysSinceModified,
      isJunction: link.isJunction,
      junctionTarget: link.target,
      status,
      matchedInstalledApp: matchedApp,
      isRunning,
      relocatable,
      safeSubCacheBytes,
      safeSubCachePaths,
      knowledge: resolveAppKnowledge(dir.name, dir.fullPath, { status }),
    };

    return entry;
  });

  const appDataFolders = appDataFoldersRaw
    .filter((x): x is AppDataFolderEntry => x !== null)
    .sort((a, b) => b.sizeBytes - a.sizeBytes);

  // Add notable Ghost AppData folders (> 25 MB) into Review items so user sees them in one place
  onProgress?.({ phase: 'ghosts', message: 'Mapping C: Macro Storage & Windows Hidden Giants...', percent: 91 });
  for (const f of appDataFolders) {
    if (f.status === 'ghost' && f.sizeBytes >= 25 * 1024 * 1024) {
      items.push({
        id: `ghost-${f.id}`,
        name: `${f.name} (Likely Orphaned AppData)`,
        category: 'ghost_appdata',
        tier: 'review',
        path: f.path,
        paths: [f.path],
        sizeBytes: f.sizeBytes,
        fileCount: f.fileCount,
        lastModifiedMs: f.lastModifiedMs,
        description: `Folder in AppData\\${f.scope} untouched for ${f.daysSinceModified} days with no matching installed app found.`,
        impact: 'Review before cleaning: inspect in Explorer first if this belongs to a portable tool.',
        owningProcesses: [],
        isRunning: f.isRunning,
        requiresAdmin: false,
        isJunction: false,
        relocatable: false,
        recommendedAction: 'review',
        defaultSelected: false,
        knowledge: f.knowledge,
      });
    }
  }

  // Sort items by largest size first within each tier
  items.sort((a, b) => b.sizeBytes - a.sizeBytes);

  // -------------------------------------------------------------------------
  // 4. Compute Exact Totals & Smart Recommendations
  // -------------------------------------------------------------------------
  let safeBytes = 0;
  let aiDevBytes = 0;
  let reviewBytes = 0;
  let relocatableBytes = 0;
  let runningAppsCount = 0;

  for (const item of items) {
    if (item.isJunction) continue;
    if (item.tier === 'safe') safeBytes += item.sizeBytes;
    else if (item.tier === 'ai_dev') aiDevBytes += item.sizeBytes;
    else if (item.tier === 'review') reviewBytes += item.sizeBytes;
    if (item.relocatable) relocatableBytes += item.sizeBytes;
    if (item.isRunning) runningAppsCount += 1;
  }

  const appDataTotalBytes = appDataFolders.reduce((acc, f) => acc + f.sizeBytes, 0);
  const totalReclaimableBytes = safeBytes + aiDevBytes + reviewBytes;

  const recommendations: SmartRecommendation[] = [];
  const sysDrive = drives.find((d) => d.isSystem) || drives[0];
  const secondaryDrive = drives.find((d) => !d.isSystem && d.freeBytes > 20 * 1024 ** 3);
  lastAppDataTotalBytes = appDataTotalBytes;

  // Inspect Windows Hidden Giants & Full C: Macro Breakdown
  // On quickRefresh (after cache clean / offload), reuse in-session WinSxS & static C: buckets!
  const giantsResult =
    quickRefresh && lastGiantsResult ? lastGiantsResult : await inspectHiddenGiants();
  lastGiantsResult = giantsResult;
  const macroMap = await buildCDriveMacroMap({
    sysDrive,
    appDataTotalBytes,
    systemFilesBytes: giantsResult.systemFilesBytes,
    vhdxBytes: giantsResult.vhdxBytes,
    reuseStaticBuckets: quickRefresh,
  });

  // Build prioritized Smart Action Playbook (Top moves ranked by GB & safety)
  const playbook: PlaybookStep[] = [];
  if (safeBytes >= 50 * 1024 ** 2) {
    playbook.push({
      id: 'play-safe-sweep',
      priority: 1,
      title: 'Run Daily Safe Sweep',
      detail: 'Clears disposable Temp, Browser, Electron & GPU caches at 32× parallel speed.',
      potentialBytes: safeBytes,
      riskLabel: 'Zero Risk',
      actionKind: 'safe_sweep',
      actionLabel: 'Sweep Now',
    });
  }
  if (recycleBin.sizeBytes >= 50 * 1024 ** 2) {
    playbook.push({
      id: 'play-recycle-bin',
      priority: 2,
      title: 'Empty Windows Recycle Bin',
      detail: `${recycleBin.itemCount.toLocaleString()} recycled items still occupy C: space.`,
      potentialBytes: recycleBin.sizeBytes,
      riskLabel: 'Zero Risk',
      actionKind: 'empty_bin',
      actionLabel: 'Empty Bin',
    });
  }
  const heavyAppDataOffload = appDataFolders
    .filter((f) => f.relocatable && !f.isJunction)
    .reduce((a, b) => a + b.sizeBytes, 0);
  const totalOffloadPotential = Math.max(relocatableBytes, heavyAppDataOffload);
  if (totalOffloadPotential >= 500 * 1024 ** 2 && secondaryDrive) {
    playbook.push({
      id: 'play-offload',
      priority: 3,
      title: `Offload AI & Heavy AppData to ${secondaryDrive.letter}:`,
      detail: 'Move multi-GB models & caches via verified NTFS Junctions — keep everything working.',
      potentialBytes: totalOffloadPotential,
      riskLabel: 'Zero Data Loss',
      actionKind: 'nav_relocator',
      actionLabel: `Open ${sysDrive?.letter || 'C'}: → ${secondaryDrive.letter}:`,
    });
  }
  const reclaimableGiantsBytes = giantsResult.items
    .filter((g) => g.actionType === 'disable_hibernate' || g.actionType === 'compact_vhdx' || g.actionType === 'dism_cleanup')
    .reduce((sum, g) => sum + (g.actionType === 'disable_hibernate' ? g.sizeBytes : Math.round(g.sizeBytes * 0.25)), 0);
  if (reclaimableGiantsBytes >= 1024 ** 3) {
    playbook.push({
      id: 'play-giants',
      priority: 4,
      title: 'Shrink Windows Hidden Giants',
      detail: 'Use official Microsoft tools for hiberfil.sys, WinSxS DISM, or WSL2/Docker .vhdx compaction.',
      potentialBytes: reclaimableGiantsBytes,
      riskLabel: 'Official OS Tool',
      actionKind: 'nav_giants',
      actionLabel: 'Inspect Giants',
    });
  }

  if (sysDrive && (sysDrive.percentUsed >= 88 || sysDrive.freeBytes < 25 * 1024 ** 3)) {
    recommendations.push({
      id: 'rec-low-c',
      severity: 'critical',
      title: `${sysDrive.letter}: Drive is ${sysDrive.percentUsed}% full`,
      detail: `Only ${(sysDrive.freeBytes / 1024 ** 3).toFixed(1)} GB remains free on ${sysDrive.letter}:. Clearing safe caches and relocating heavy AI/Dev caches will restore breathing room immediately.`,
      potentialBytes: safeBytes + relocatableBytes,
      actionTab: 'overview',
      actionLabel: 'Review Safe Sweep',
    });
  }

  if (relocatableBytes >= 500 * 1024 ** 2 && secondaryDrive) {
    recommendations.push({
      id: 'rec-relocate',
      severity: 'high',
      title: `Move ${(relocatableBytes / 1024 ** 3).toFixed(1)} GB of AI & Dev caches to ${secondaryDrive.letter}:`,
      detail: `Keep all your HuggingFace/Ollama/pip/npm caches working via NTFS junctions while freeing ${sysDrive?.letter || 'C'}: without deleting a single model.`,
      potentialBytes: relocatableBytes,
      actionTab: 'relocator',
      actionLabel: `Open ${sysDrive?.letter || 'C'}: → ${secondaryDrive.letter}: Relocator`,
    });
  }

  const ghostFolders = appDataFolders.filter((f) => f.status === 'ghost');
  const ghostBytes = ghostFolders.reduce((a, b) => a + b.sizeBytes, 0);
  if (ghostFolders.length > 0 && ghostBytes >= 50 * 1024 ** 2) {
    recommendations.push({
      id: 'rec-ghosts',
      severity: 'info',
      title: `${ghostFolders.length} likely orphaned AppData folder${ghostFolders.length > 1 ? 's' : ''} detected`,
      detail: `Untouched folders from uninstalled tools are holding ${(ghostBytes / 1024 ** 2).toFixed(0)} MB inside AppData.`,
      potentialBytes: ghostBytes,
      actionTab: 'appdata',
      actionLabel: 'Inspect AppData X-Ray',
    });
  }

  // Compute Daily Snapshot Delta, 7d/30d History & C: Space Runway Forecast
  const prevSnap = vaultState.snapshots[0];
  const currentFolderSizes: Record<string, number> = {};
  for (const f of appDataFolders) {
    currentFolderSizes[f.path.toLowerCase()] = f.sizeBytes;
  }

  const nowTs = Date.now();
  const currentFree = sysDrive?.freeBytes ?? 0;
  const combinedHistory = [
    ...vaultState.snapshots
      .slice(0, 29)
      .reverse()
      .map((s) => ({
        timestamp: s.timestamp,
        cDriveFreeBytes: s.cDriveFreeBytes,
        appDataTotalBytes: s.appDataTotalBytes,
      })),
    {
      timestamp: nowTs,
      cDriveFreeBytes: currentFree,
      appDataTotalBytes,
    },
  ];

  // Compute real daily growth rate only when we have snapshots spanning >= 6 hours
  let avgDailyGrowthBytes: number | null = null;
  let runwayDaysToLow: number | null = null;
  const oldestForRate = vaultState.snapshots[Math.min(vaultState.snapshots.length - 1, 13)];
  if (oldestForRate) {
    const spanDays = (nowTs - oldestForRate.timestamp) / 86_400_000;
    if (spanDays >= 0.25) {
      // Positive means C: free space is shrinking (storage is growing)
      const freeLost = oldestForRate.cDriveFreeBytes - currentFree;
      avgDailyGrowthBytes = Math.round(freeLost / spanDays);
      const lowThreshold = 10 * 1024 ** 3;
      if (avgDailyGrowthBytes > 50 * 1024 ** 2 && currentFree > lowThreshold) {
        runwayDaysToLow = Math.max(1, Math.round((currentFree - lowThreshold) / avgDailyGrowthBytes));
      }
    }
  }

  let dailyDelta: DailyDeltaSummary = {
    hasPrevious: false,
    cDriveFreeDeltaBytes: 0,
    appDataDeltaBytes: 0,
    avgDailyGrowthBytes,
    runwayDaysToLow,
    snapshotHistory: combinedHistory,
    topGrowingFolders: [],
  };

  if (prevSnap) {
    const growing: DailyGrowingFolder[] = [];
    for (const f of appDataFolders) {
      const prevBytes = prevSnap.folderSizes[f.path.toLowerCase()] ?? 0;
      const delta = f.sizeBytes - prevBytes;
      if (delta >= 5 * 1024 * 1024) {
        growing.push({
          name: f.name,
          scope: f.scope,
          path: f.path,
          deltaBytes: delta,
          currentBytes: f.sizeBytes,
          creator: f.knowledge.creator,
        });
      }
    }
    growing.sort((a, b) => b.deltaBytes - a.deltaBytes);

    dailyDelta = {
      hasPrevious: true,
      previousScanAt: prevSnap.timestamp,
      cDriveFreeDeltaBytes: currentFree - prevSnap.cDriveFreeBytes,
      appDataDeltaBytes: appDataTotalBytes - prevSnap.appDataTotalBytes,
      avgDailyGrowthBytes,
      runwayDaysToLow,
      snapshotHistory: combinedHistory,
      topGrowingFolders: growing.slice(0, 5),
    };
  }

  // Persist lightweight snapshot for Daily Inspector tracking
  try {
    await recordScanSnapshot({
      timestamp: nowTs,
      cDriveFreeBytes: currentFree,
      appDataTotalBytes,
      folderSizes: currentFolderSizes,
    });
  } catch {
    // ignore snapshot write issues
  }

  onProgress?.({ phase: 'done', message: 'Scan complete', percent: 100 });

  return {
    scannedAt: nowTs,
    durationMs: Date.now() - startedAt,
    drives,
    recycleBin,
    dailyDelta,
    macroMap,
    hiddenGiants: giantsResult.items,
    playbook,
    items,
    appDataFolders,
    totals: {
      safeBytes,
      aiDevBytes,
      reviewBytes,
      totalReclaimableBytes,
      appDataTotalBytes,
      relocatableBytes,
      runningAppsCount,
    },
    recommendations,
  };
}
