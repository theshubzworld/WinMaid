import path from 'node:path';
import type { DriveInfo, MacroSegment } from '../../shared/types';
import { getRealDirStats, mapWithConcurrency, pathExists } from './fsUtils';
import { getPersonalFolderRoots } from './vaultStore';

interface StaticMacroCache {
  programsBytes: number;
  windowsBytes: number;
  personalBytes: number;
  cachedAt: number;
}

let cachedStatic: StaticMacroCache | null = null;
const STATIC_CACHE_TTL_MS = 20 * 60 * 1000;

/**
 * Computes a real macro breakdown of C: ("Where did the other 300 GB go?")
 * reusing already-scanned AppData and Hidden Giants bytes so scan stays fast.
 * When reuseStaticBuckets is true, reuses in-session Program Files / Windows / Personal
 * measurements so post-clean refreshes finish in seconds instead of re-walking 190+ GB.
 */
export async function buildCDriveMacroMap(params: {
  sysDrive?: DriveInfo;
  appDataTotalBytes: number;
  systemFilesBytes: number;
  vhdxBytes: number;
  reuseStaticBuckets?: boolean;
}): Promise<MacroSegment[]> {
  const { sysDrive, appDataTotalBytes, systemFilesBytes, vhdxBytes, reuseStaticBuckets } = params;
  if (!sysDrive || sysDrive.usedBytes <= 0) return [];

  let programsBytes: number;
  let windowsBytes: number;
  let personalBytes: number;

  const canReuse =
    reuseStaticBuckets &&
    cachedStatic !== null &&
    Date.now() - cachedStatic.cachedAt < STATIC_CACHE_TTL_MS;

  if (canReuse && cachedStatic) {
    programsBytes = cachedStatic.programsBytes;
    windowsBytes = cachedStatic.windowsBytes;
    personalBytes = cachedStatic.personalBytes;
  } else {
    const sysRoot = `${sysDrive.letter}:\\`;
    const winDir = process.env.SystemRoot || path.join(sysRoot, 'Windows');
    const pf = process.env.ProgramFiles || path.join(sysRoot, 'Program Files');
    const pf86 = process.env['ProgramFiles(x86)'] || path.join(sysRoot, 'Program Files (x86)');

    // Unique personal folder roots sitting on C:
    const personalRoots: string[] = [];
    const seen = new Set<string>();
    for (const r of getPersonalFolderRoots()) {
      if (!r.toUpperCase().startsWith(`${sysDrive.letter}:\\`)) continue;
      const key = path.resolve(r).toLowerCase();
      if (seen.has(key)) continue;
      if (await pathExists(r)) {
        seen.add(key);
        personalRoots.push(r);
      }
    }

    // Deduplicate nested personal paths (e.g. OneDrive\Desktop if OneDrive is already included)
    const dedupedPersonal = personalRoots.filter(
      (p) =>
        !personalRoots.some(
          (other) =>
            other !== p &&
            path.resolve(p).toLowerCase().startsWith(path.resolve(other).toLowerCase() + '\\'),
        ),
    );

    // Measure Program Files, Windows (bounded depth for speed), and Personal folders in parallel
    const [pfStats, pf86Stats, winStats, personalResults] = await Promise.all([
      getRealDirStats(pf, { maxDepth: 8 }),
      getRealDirStats(pf86, { maxDepth: 8 }),
      getRealDirStats(winDir, { maxDepth: 5 }),
      mapWithConcurrency(dedupedPersonal, 4, (p) => getRealDirStats(p, { maxDepth: 8 })),
    ]);

    programsBytes = pfStats.sizeBytes + pf86Stats.sizeBytes;
    windowsBytes = winStats.sizeBytes;
    personalBytes = personalResults.reduce((a, b) => a + b.sizeBytes, 0);
    cachedStatic = {
      programsBytes,
      windowsBytes,
      personalBytes,
      cachedAt: Date.now(),
    };
  }
  // Avoid double-counting VHDX files already sitting inside AppData
  const appDataMinusVhdx = Math.max(0, appDataTotalBytes - vhdxBytes);

  const accounted =
    appDataMinusVhdx + windowsBytes + programsBytes + personalBytes + systemFilesBytes + vhdxBytes;
  const otherBytes = Math.max(0, sysDrive.usedBytes - accounted);

  const raw: Array<Omit<MacroSegment, 'percentOfUsed'>> = [
    {
      id: 'appdata',
      label: 'AppData & Caches',
      sizeBytes: appDataMinusVhdx,
      colorVar: 'var(--accent)',
      description: 'AppData\\Local, LocalLow & Roaming (browser, Electron, AI/dev & app data)',
    },
    {
      id: 'programs',
      label: 'Installed Programs',
      sizeBytes: programsBytes,
      colorVar: '#8b5cf6',
      description: 'Program Files & Program Files (x86)',
    },
    {
      id: 'windows',
      label: 'Windows OS & WinSxS',
      sizeBytes: windowsBytes,
      colorVar: '#64748b',
      description: 'C:\\Windows core OS files & WinSxS component store',
    },
    {
      id: 'personal',
      label: 'Personal Folders (Protected)',
      sizeBytes: personalBytes,
      colorVar: 'var(--safe-fg)',
      description: 'OneDrive, Desktop, Downloads, Documents, Pictures, Music & Videos',
    },
    {
      id: 'system_files',
      label: 'Hibernate & Pagefile',
      sizeBytes: systemFilesBytes,
      colorVar: 'var(--warn-fg)',
      description: 'C:\\hiberfil.sys & C:\\pagefile.sys kernel reservations',
    },
    {
      id: 'wsl_docker',
      label: 'WSL2 & Docker Disks',
      sizeBytes: vhdxBytes,
      colorVar: '#06b6d4',
      description: 'Virtual Linux & Docker .vhdx disk images',
    },
    {
      id: 'other',
      label: 'Other C: Data & Metadata',
      sizeBytes: otherBytes,
      colorVar: '#475569',
      description: 'ProgramData, Recycle Bin, .cache/.conda/.ollama in user profile & NTFS overhead',
    },
  ];

  const used = Math.max(1, sysDrive.usedBytes);
  return raw
    .filter((s) => s.sizeBytes > 25 * 1024 * 1024)
    .map((s) => ({
      ...s,
      percentOfUsed: Math.round((s.sizeBytes / used) * 1000) / 10,
    }));
}
