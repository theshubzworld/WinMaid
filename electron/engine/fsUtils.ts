import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface DirStats {
  sizeBytes: number;
  fileCount: number;
  lastModifiedMs: number;
}

export interface DirStatsOptions {
  maxDepth?: number;
  fileExtensions?: string[];
  minAgeDays?: number;
  skipDirs?: Set<string>;
}

const DEFAULT_SKIP_DIRS = new Set([
  '$recycle.bin',
  'system volume information',
]);

/**
 * Hard-protected roots that CacheVault will NEVER delete or relocate.
 */
export function isHardProtectedPath(rawPath: string): boolean {
  const norm = path.resolve(rawPath).toLowerCase().replace(/[\\\/]+$/, '');
  if (!norm || norm.length <= 3) return true; // Drive root like c: or c:\

  const userProfile = (process.env.USERPROFILE || '').toLowerCase().replace(/[\\\/]+$/, '');
  const localAppData = (process.env.LOCALAPPDATA || '').toLowerCase().replace(/[\\\/]+$/, '');
  const roamingAppData = (process.env.APPDATA || '').toLowerCase().replace(/[\\\/]+$/, '');
  const winDir = (process.env.SystemRoot || 'C:\\Windows').toLowerCase().replace(/[\\\/]+$/, '');

  const exactForbidden = new Set([
    userProfile,
    localAppData,
    roamingAppData,
    path.join(userProfile, 'appdata'),
    path.join(userProfile, 'appdata', 'locallow'),
    path.join(userProfile, 'documents'),
    path.join(userProfile, 'desktop'),
    path.join(userProfile, 'pictures'),
    path.join(userProfile, 'videos'),
    path.join(userProfile, 'music'),
    path.join(userProfile, '.ssh'),
    path.join(userProfile, '.gnupg'),
    path.join(userProfile, '.aws'),
    winDir,
    'c:\\program files',
    'c:\\program files (x86)',
    'c:\\programdata',
    'c:\\users',
  ]);

  if (exactForbidden.has(norm)) return true;

  const prefixForbidden = [
    path.join(winDir, 'system32'),
    path.join(winDir, 'syswow64'),
    path.join(winDir, 'winsxs'),
    path.join(winDir, 'boot'),
    path.join(winDir, 'servicing'),
    path.join(userProfile, '.ssh'),
    path.join(userProfile, '.gnupg'),
  ];

  for (const pref of prefixForbidden) {
    if (norm === pref || norm.startsWith(pref + '\\')) {
      return true;
    }
  }

  return false;
}

export async function pathExists(p: string): Promise<boolean> {
  try {
    await fsp.lstat(p);
    return true;
  } catch {
    return false;
  }
}

export async function inspectLink(p: string): Promise<{ isJunction: boolean; target?: string }> {
  try {
    const lst = await fsp.lstat(p);
    if (lst.isSymbolicLink()) {
      let target: string | undefined;
      try {
        target = await fsp.readlink(p);
      } catch {
        target = undefined;
      }
      return { isJunction: true, target };
    }
    return { isJunction: false };
  } catch {
    return { isJunction: false };
  }
}

/**
 * Fast, real filesystem byte & file counter.
 * Strictly never follows symlinks/junctions to prevent double-counting or loops.
 */
export async function getRealDirStats(
  rootPath: string,
  options: DirStatsOptions = {},
): Promise<DirStats> {
  let sizeBytes = 0;
  let fileCount = 0;
  let lastModifiedMs = 0;

  let rootStat: fs.Stats;
  try {
    rootStat = await fsp.lstat(rootPath);
  } catch {
    return { sizeBytes: 0, fileCount: 0, lastModifiedMs: 0 };
  }

  if (rootStat.isSymbolicLink()) {
    return { sizeBytes: 0, fileCount: 0, lastModifiedMs: rootStat.mtimeMs };
  }

  const extSet = options.fileExtensions?.length
    ? new Set(options.fileExtensions.map((e) => e.toLowerCase()))
    : null;
  const minAgeCutoff =
    options.minAgeDays && options.minAgeDays > 0
      ? Date.now() - options.minAgeDays * 86_400_000
      : null;

  if (rootStat.isFile()) {
    const ext = path.extname(rootPath).toLowerCase();
    if (extSet && !extSet.has(ext)) {
      return { sizeBytes: 0, fileCount: 0, lastModifiedMs: 0 };
    }
    if (minAgeCutoff && rootStat.mtimeMs > minAgeCutoff) {
      return { sizeBytes: 0, fileCount: 0, lastModifiedMs: 0 };
    }
    return { sizeBytes: rootStat.size, fileCount: 1, lastModifiedMs: rootStat.mtimeMs };
  }

  lastModifiedMs = rootStat.mtimeMs;
  const maxDepth = options.maxDepth ?? 32;
  const skipDirs = options.skipDirs ?? DEFAULT_SKIP_DIRS;

  const stack: Array<{ dir: string; depth: number }> = [{ dir: rootPath, depth: 0 }];

  while (stack.length > 0) {
    const current = stack.pop()!;
    let dirHandle: fs.Dir;
    try {
      dirHandle = await fsp.opendir(current.dir);
    } catch {
      continue;
    }

    try {
      for await (const entry of dirHandle) {
        if (entry.isSymbolicLink()) continue;

        const fullPath = path.join(current.dir, entry.name);
        if (entry.isDirectory()) {
          if (current.depth < maxDepth && !skipDirs.has(entry.name.toLowerCase())) {
            stack.push({ dir: fullPath, depth: current.depth + 1 });
          }
        } else if (entry.isFile()) {
          if (extSet) {
            const ext = path.extname(entry.name).toLowerCase();
            if (!extSet.has(ext)) continue;
          }
          try {
            const st = await fsp.lstat(fullPath);
            if (minAgeCutoff && st.mtimeMs > minAgeCutoff) continue;
            sizeBytes += st.size;
            fileCount += 1;
            if (st.mtimeMs > lastModifiedMs) lastModifiedMs = st.mtimeMs;
          } catch {
            // Skip inaccessible or disappeared file
          }
        }
      }
    } catch {
      // Ignore partial read errors
    }
  }

  return { sizeBytes, fileCount, lastModifiedMs };
}

/**
 * Concurrency-bounded async map helper.
 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      results[idx] = await fn(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, Math.max(1, items.length)) }, () =>
    worker(),
  );
  await Promise.all(workers);
  return results;
}

export async function getRunningProcesses(): Promise<Set<string>> {
  const set = new Set<string>();
  try {
    const { stdout } = await execFileAsync('tasklist', ['/FO', 'CSV', '/NH'], {
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024,
      timeout: 5000,
    });
    for (const line of stdout.split(/\r?\n/)) {
      const match = /^"([^"]+)"/.exec(line.trim());
      if (match && match[1]) {
        set.add(match[1].toLowerCase());
      }
    }
  } catch {
    // Fallback empty
  }
  return set;
}

export async function getInstalledAppNames(): Promise<string[]> {
  const names = new Set<string>();

  // 1. Fast directory listing of Program Files
  for (const pf of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']]) {
    if (!pf) continue;
    try {
      const entries = await fsp.readdir(pf);
      for (const e of entries) names.add(e.toLowerCase());
    } catch {
      // ignore
    }
  }

  // 2. Registry Uninstall DisplayName + Publisher via single fast PowerShell command
  try {
    const psCmd = [
      '$paths = @(',
      '"HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*",',
      '"HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*",',
      '"HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*"',
      ');',
      'Get-ItemProperty $paths -ErrorAction SilentlyContinue | ForEach-Object {',
      '  if ($_.DisplayName) { $_.DisplayName }',
      '  if ($_.Publisher) { $_.Publisher }',
      '} | Sort-Object -Unique',
    ].join(' ');

    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', psCmd],
      { windowsHide: true, maxBuffer: 4 * 1024 * 1024, timeout: 6000 },
    );

    for (const line of stdout.split(/\r?\n/)) {
      const trimmed = line.trim().toLowerCase();
      if (trimmed.length >= 2) names.add(trimmed);
    }
  } catch {
    // ignore
  }

  return Array.from(names);
}
