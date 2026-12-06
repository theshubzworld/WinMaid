import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { DriveInfo } from '../../shared/types';

const execFileAsync = promisify(execFile);

async function fetchVolumeLabels(): Promise<Map<string, string>> {
  const labels = new Map<string, string>();
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Get-Volume | Where-Object { $_.DriveLetter } | ForEach-Object { "$($_.DriveLetter)|$($_.FileSystemLabel)" }',
      ],
      { windowsHide: true, timeout: 4000 },
    );
    for (const line of stdout.split(/\r?\n/)) {
      const [letter, label] = line.trim().split('|');
      if (letter) {
        labels.set(letter.toUpperCase(), (label || '').trim());
      }
    }
  } catch {
    // Fallback to generic labels
  }
  return labels;
}

export async function getDrivesInfo(): Promise<DriveInfo[]> {
  const sysDrive = (process.env.SystemDrive || 'C:').charAt(0).toUpperCase();
  const labels = await fetchVolumeLabels();
  const drives: DriveInfo[] = [];

  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code);
    const mountPath = `${letter}:\\`;
    try {
      const stat = fs.statfsSync(mountPath);
      const totalBytes = Number(stat.blocks) * Number(stat.bsize);
      const freeBytes = Number(stat.bavail) * Number(stat.bsize);
      if (totalBytes <= 0) continue;
      const usedBytes = Math.max(0, totalBytes - freeBytes);
      const percentUsed = Math.min(100, Math.round((usedBytes / totalBytes) * 1000) / 10);
      const rawLabel = labels.get(letter) || '';
      const label = rawLabel || (letter === sysDrive ? 'System Drive' : 'Local Disk');

      drives.push({
        letter,
        mountPath,
        label,
        totalBytes,
        usedBytes,
        freeBytes,
        percentUsed,
        isSystem: letter === sysDrive,
      });
    } catch {
      // Drive letter not mounted
    }
  }

  // Sort system drive first, then alphabetically
  drives.sort((a, b) => {
    if (a.isSystem && !b.isSystem) return -1;
    if (!a.isSystem && b.isSystem) return 1;
    return a.letter.localeCompare(b.letter);
  });

  return drives;
}
