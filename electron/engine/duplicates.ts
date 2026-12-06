import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type {
  DuplicateFileEntry,
  DuplicateGroup,
  DuplicateProgressEvent,
  DuplicateScanOptions,
  DuplicateScanResult,
  UserFolderPreset,
} from '../../shared/types';
import { mapWithConcurrency, pathExists } from './fsUtils';

const BLOCKED_DIR_NAMES = new Set([
  'windows',
  'program files',
  'program files (x86)',
  'programdata',
  'winsxs',
  'system volume information',
  '$recycle.bin',
  'recovery',
  '.git',
  'node_modules',
  '.venv',
  'venv',
  '__pycache__',
  'appdata',
]);

function isUnsafeDuplicateRoot(dirPath: string): boolean {
  const norm = path.resolve(dirPath).toLowerCase();
  if (norm.length <= 3) return true; // Do not blindly scan raw C:\ root without exclusions
  const winDir = (process.env.SystemRoot || 'C:\\Windows').toLowerCase();
  if (
    norm === winDir ||
    norm.startsWith(winDir + '\\') ||
    norm.startsWith('c:\\program files') ||
    norm.startsWith('c:\\programdata')
  ) {
    return true;
  }
  return false;
}

export async function getUserFolderPresets(): Promise<UserFolderPreset[]> {
  const userProfile = process.env.USERPROFILE || 'C:\\Users\\Default';
  const oneDrivePath =
    process.env.OneDrive ||
    process.env.OneDriveConsumer ||
    path.join(userProfile, 'OneDrive');

  const defs = [
    { id: 'downloads', label: 'Downloads', path: path.join(userProfile, 'Downloads') },
    { id: 'desktop', label: 'Desktop', path: path.join(userProfile, 'Desktop') },
    { id: 'documents', label: 'Documents', path: path.join(userProfile, 'Documents') },
    { id: 'pictures', label: 'Pictures / Gallery', path: path.join(userProfile, 'Pictures') },
    { id: 'videos', label: 'Videos', path: path.join(userProfile, 'Videos') },
    { id: 'music', label: 'Music', path: path.join(userProfile, 'Music') },
    { id: 'onedrive', label: 'OneDrive', path: oneDrivePath },
  ];

  const out: UserFolderPreset[] = [];
  for (const d of defs) {
    out.push({ ...d, exists: await pathExists(d.path) });
  }
  return out;
}

async function computePartialHash(filePath: string, sizeBytes: number): Promise<string> {
  const chunkSize = 64 * 1024;
  const hash = crypto.createHash('blake2b512');
  const fh = await fsp.open(filePath, 'r');
  try {
    const headLen = Math.min(chunkSize, sizeBytes);
    const headBuf = Buffer.allocUnsafe(headLen);
    await fh.read(headBuf, 0, headLen, 0);
    hash.update(headBuf);

    if (sizeBytes > chunkSize) {
      const tailLen = Math.min(chunkSize, sizeBytes - chunkSize);
      const tailBuf = Buffer.allocUnsafe(tailLen);
      await fh.read(tailBuf, 0, tailLen, sizeBytes - tailLen);
      hash.update(tailBuf);
    }
    return hash.digest('hex');
  } finally {
    await fh.close();
  }
}

async function computeFullHash(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('blake2b512');
    const stream = fs.createReadStream(filePath, { highWaterMark: 1024 * 1024 });
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export async function scanExactDuplicates(
  options: DuplicateScanOptions,
  onProgress?: (ev: DuplicateProgressEvent) => void,
): Promise<DuplicateScanResult> {
  const startedAt = Date.now();
  const minSize = Math.max(1024, options.minSizeBytes || 1024 * 1024);

  let scannedFiles = 0;
  let skippedSystemPaths = 0;
  const bySize = new Map<number, DuplicateFileEntry[]>();
  const visitedFiles = new Set<string>();

  onProgress?.({
    stage: 'walking',
    message: 'Walking selected safe folders...',
    scannedFiles: 0,
    percent: 8,
  });

  // Stage 1: Walk folders & group by exact byte size
  for (const root of options.folders) {
    if (isUnsafeDuplicateRoot(root)) {
      skippedSystemPaths += 1;
      continue;
    }

    const stack: string[] = [root];
    while (stack.length > 0) {
      const current = stack.pop()!;
      let dir;
      try {
        dir = await fsp.opendir(current);
      } catch {
        continue;
      }

      try {
        for await (const entry of dir) {
          if (entry.isSymbolicLink()) {
            skippedSystemPaths += 1;
            continue;
          }
          const full = path.join(current, entry.name);
          if (entry.isDirectory()) {
            if (BLOCKED_DIR_NAMES.has(entry.name.toLowerCase())) {
              skippedSystemPaths += 1;
              continue;
            }
            stack.push(full);
          } else if (entry.isFile()) {
            const normKey = full.toLowerCase();
            if (visitedFiles.has(normKey)) continue;
            visitedFiles.add(normKey);

            try {
              const st = await fsp.lstat(full);
              scannedFiles += 1;
              if (scannedFiles % 400 === 0) {
                onProgress?.({
                  stage: 'walking',
                  message: `Indexed ${scannedFiles.toLocaleString()} files...`,
                  scannedFiles,
                  percent: 25,
                });
              }
              if (st.size < minSize) continue;
              const list = bySize.get(st.size) || [];
              list.push({
                path: full,
                name: entry.name,
                dir: current,
                sizeBytes: st.size,
                modifiedMs: st.mtimeMs,
              });
              bySize.set(st.size, list);
            } catch {
              // skip unreadable
            }
          }
        }
      } catch {
        // ignore
      }
    }
  }

  // Filter out unique sizes
  const sizeCandidates: DuplicateFileEntry[] = [];
  for (const list of bySize.values()) {
    if (list.length >= 2) {
      sizeCandidates.push(...list);
    }
  }

  onProgress?.({
    stage: 'partial_hash',
    message: `Stage 2: Fast partial-hashing ${sizeCandidates.length.toLocaleString()} size-matched candidates...`,
    scannedFiles,
    percent: 48,
  });

  // Stage 2: Partial BLAKE2b hash (first + last 64 KB)
  const byPartial = new Map<string, DuplicateFileEntry[]>();
  await mapWithConcurrency(sizeCandidates, 8, async (file) => {
    try {
      const pHash = await computePartialHash(file.path, file.sizeBytes);
      const key = `${file.sizeBytes}:${pHash}`;
      const list = byPartial.get(key) || [];
      list.push(file);
      byPartial.set(key, list);
    } catch {
      // ignore locked files
    }
  });

  const fullCandidates: DuplicateFileEntry[] = [];
  for (const list of byPartial.values()) {
    if (list.length >= 2) {
      fullCandidates.push(...list);
    }
  }

  onProgress?.({
    stage: 'full_hash',
    message: `Stage 3: Full BLAKE2b byte verification on ${fullCandidates.length.toLocaleString()} files...`,
    scannedFiles,
    percent: 72,
  });

  // Stage 3: Full BLAKE2b hash (100% exact verification)
  const byFull = new Map<string, DuplicateFileEntry[]>();
  let hashed = 0;
  await mapWithConcurrency(fullCandidates, 4, async (file) => {
    try {
      const fHash = await computeFullHash(file.path);
      const list = byFull.get(fHash) || [];
      list.push(file);
      byFull.set(fHash, list);
    } catch {
      // ignore locked files
    } finally {
      hashed += 1;
      if (hashed % 10 === 0 || hashed === fullCandidates.length) {
        const pct = 72 + Math.min(25, Math.round((hashed / Math.max(1, fullCandidates.length)) * 25));
        onProgress?.({
          stage: 'full_hash',
          message: `Verified ${hashed}/${fullCandidates.length} exact hash candidates...`,
          scannedFiles,
          percent: pct,
        });
      }
    }
  });

  const groups: DuplicateGroup[] = [];
  let totalDuplicateFiles = 0;
  let totalReclaimableBytes = 0;

  for (const [hash, files] of byFull.entries()) {
    if (files.length < 2) continue;
    // Sort newest first by default
    files.sort((a, b) => b.modifiedMs - a.modifiedMs);
    const sizeBytes = files[0].sizeBytes;
    const reclaimableBytes = sizeBytes * (files.length - 1);
    const ext = path.extname(files[0].name).toLowerCase().replace(/^\./, '') || 'file';

    groups.push({
      hash,
      sizeBytes,
      reclaimableBytes,
      extension: ext,
      files,
    });

    totalDuplicateFiles += files.length - 1;
    totalReclaimableBytes += reclaimableBytes;
  }

  groups.sort((a, b) => b.reclaimableBytes - a.reclaimableBytes);

  onProgress?.({
    stage: 'done',
    message: `Found ${groups.length} verified duplicate groups`,
    scannedFiles,
    percent: 100,
  });

  return {
    scannedAt: Date.now(),
    durationMs: Date.now() - startedAt,
    scannedFiles,
    skippedSystemPaths,
    groups,
    totalDuplicateFiles,
    totalReclaimableBytes,
  };
}
