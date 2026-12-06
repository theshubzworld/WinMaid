import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { HiddenGiantItem } from '../../shared/types';
import { getRealDirStats, pathExists } from './fsUtils';

const execFileAsync = promisify(execFile);

/**
 * Queries real byte sizes of hidden root system files (hiberfil.sys, pagefile.sys, swapfile.sys)
 * which Node lstat can sometimes get EBUSY on if locked by the Windows kernel.
 */
async function queryRootSystemFileSizes(): Promise<Record<string, number>> {
  const result: Record<string, number> = {};
  const sysDrive = process.env.SystemDrive || 'C:';

  try {
    const ps = [
      `$root = '${sysDrive}\\';`,
      `@('hiberfil.sys','pagefile.sys','swapfile.sys') | ForEach-Object {`,
      `  $p = Join-Path $root $_;`,
      `  $it = Get-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue;`,
      `  if ($it) { "$($_)|$($it.Length)" }`,
      `}`,
    ].join(' ');

    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { windowsHide: true, timeout: 6000 },
    );

    for (const line of stdout.split(/\r?\n/)) {
      const [name, lenStr] = line.trim().split('|');
      if (name && lenStr) {
        result[name.toLowerCase()] = Math.max(0, Number(lenStr) || 0);
      }
    }
  } catch {
    // Fallback to direct lstat
    for (const name of ['hiberfil.sys', 'pagefile.sys', 'swapfile.sys']) {
      try {
        const st = await fsp.lstat(path.join(`${sysDrive}\\`, name));
        result[name] = st.size;
      } catch {
        // ignore
      }
    }
  }

  return result;
}

/**
 * Discovers real WSL2 & Docker Desktop virtual disk (.vhdx) files on C:.
 */
async function discoverVhdxFiles(): Promise<Array<{ name: string; filePath: string; sizeBytes: number }>> {
  const local = process.env.LOCALAPPDATA || '';
  if (!local) return [];

  const found: Array<{ name: string; filePath: string; sizeBytes: number }> = [];
  const candidateRoots = [
    path.join(local, 'Docker', 'wsl'),
    path.join(local, 'Packages'),
    path.join(local, 'wsl'),
  ];

  for (const root of candidateRoots) {
    if (!(await pathExists(root))) continue;
    const stack: Array<{ dir: string; depth: number }> = [{ dir: root, depth: 0 }];
    while (stack.length > 0) {
      const { dir, depth } = stack.pop()!;
      if (depth > 3) continue;
      let entries;
      try {
        entries = await fsp.readdir(dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const e of entries) {
        if (e.isSymbolicLink()) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (
            root.endsWith('Packages') &&
            depth === 0 &&
            !/ubuntu|debian|kali|suse|alpine|fedora|canonical|docker|wsl/i.test(e.name)
          ) {
            continue;
          }
          stack.push({ dir: full, depth: depth + 1 });
        } else if (e.isFile() && e.name.toLowerCase().endsWith('.vhdx')) {
          try {
            const st = await fsp.lstat(full);
            if (st.size >= 50 * 1024 * 1024) {
              const parentLabel = path.basename(path.dirname(full));
              const grandLabel = path.basename(path.dirname(path.dirname(full)));
              const friendly = /docker/i.test(full)
                ? `Docker Desktop Virtual Disk (${e.name})`
                : `WSL2 Linux Virtual Disk (${grandLabel} / ${parentLabel})`;
              found.push({ name: friendly, filePath: full, sizeBytes: st.size });
            }
          } catch {
            // ignore
          }
        }
      }
    }
  }

  return found.sort((a, b) => b.sizeBytes - a.sizeBytes);
}

export async function inspectHiddenGiants(): Promise<{
  items: HiddenGiantItem[];
  systemFilesBytes: number;
  vhdxBytes: number;
  winSxsBytes: number;
}> {
  const sysDrive = process.env.SystemDrive || 'C:';
  const winDir = process.env.SystemRoot || `${sysDrive}\\Windows`;
  const winSxsPath = path.join(winDir, 'WinSxS');

  const [sysFiles, vhdxList, winSxsStats] = await Promise.all([
    queryRootSystemFileSizes(),
    discoverVhdxFiles(),
    getRealDirStats(winSxsPath, { maxDepth: 4 }),
  ]);

  const items: HiddenGiantItem[] = [];
  const hiberBytes = sysFiles['hiberfil.sys'] || 0;
  const pageBytes = (sysFiles['pagefile.sys'] || 0) + (sysFiles['swapfile.sys'] || 0);
  const systemFilesBytes = hiberBytes + pageBytes;
  const vhdxBytes = vhdxList.reduce((a, b) => a + b.sizeBytes, 0);

  if (hiberBytes > 0) {
    items.push({
      id: 'giant-hiberfil',
      kind: 'hiberfil',
      name: 'Windows Hibernation File (hiberfil.sys)',
      path: `${sysDrive}\\hiberfil.sys`,
      sizeBytes: hiberBytes,
      reclaimableHint: '100% reclaimable immediately',
      explanation:
        'Windows reserves 40–75% of your RAM on C: for Hibernate and Fast Startup — even on desktop PCs that only ever use Sleep or Shut Down.',
      tradeoff:
        'Safe to disable on desktops (Sleep mode stays 100% untouched). Re-enable anytime with 1 click.',
      actionType: 'disable_hibernate',
      actionLabel: 'Disable Hibernate (Admin)',
      requiresAdmin: true,
    });
  } else {
    items.push({
      id: 'giant-hiberfil-off',
      kind: 'hiberfil',
      name: 'Windows Hibernation (Disabled)',
      path: `${sysDrive}\\hiberfil.sys`,
      sizeBytes: 0,
      reclaimableHint: 'Already saving RAM-sized space on C:',
      explanation:
        'Hibernation is currently off, keeping your C: drive free of a multi-GB hiberfil.sys reservation.',
      tradeoff: 'If you ever need Hibernate back on a laptop, you can re-enable it in 1 click.',
      actionType: 'enable_hibernate',
      actionLabel: 'Re-Enable Hibernate',
      requiresAdmin: true,
    });
  }

  if (winSxsStats.sizeBytes > 500 * 1024 * 1024) {
    items.push({
      id: 'giant-winsxs',
      kind: 'winsxs',
      name: 'Windows Component Store (WinSxS)',
      path: winSxsPath,
      sizeBytes: winSxsStats.sizeBytes,
      reclaimableHint: 'Usually 2–10 GB superseded update backups',
      explanation:
        'Stores Windows OS components and old superseded Windows Update backups. Never delete files here manually — always use Microsoft’s official DISM cleanup.',
      tradeoff:
        '100% safe official Microsoft command (`DISM /StartComponentCleanup`). Prevents uninstalling very old Windows updates.',
      actionType: 'dism_cleanup',
      actionLabel: 'Run Official DISM Cleanup (Admin)',
      requiresAdmin: true,
    });
  }

  for (let i = 0; i < vhdxList.length; i++) {
    const v = vhdxList[i];
    items.push({
      id: `giant-vhdx-${i}`,
      kind: 'vhdx',
      name: v.name,
      path: v.filePath,
      sizeBytes: v.sizeBytes,
      reclaimableHint: 'Reclaims deleted Linux/Docker blocks',
      explanation:
        'WSL2 and Docker virtual hard disks grow dynamically when you pull images or build containers, but Windows never auto-shrinks them after you delete containers.',
      tradeoff:
        'WinMaid runs `wsl --shutdown` then official `diskpart compact vdisk`. Close running Docker/WSL terminals first.',
      actionType: 'compact_vhdx',
      actionLabel: 'Compact .vhdx Disk (Admin)',
      requiresAdmin: true,
    });
  }

  if (pageBytes > 0) {
    items.push({
      id: 'giant-pagefile',
      kind: 'pagefile',
      name: 'Windows Virtual Memory (pagefile.sys)',
      path: `${sysDrive}\\pagefile.sys`,
      sizeBytes: pageBytes,
      reclaimableHint: 'Informational — keep Windows-managed',
      explanation:
        'Active virtual memory swap space used by Windows when RAM is heavily utilized (AI models, video editing, many Chrome tabs).',
      tradeoff:
        'Do not disable pagefile.sys — WinMaid shows it here strictly so you know where those gigabytes on C: are going.',
      actionType: 'info_only',
      actionLabel: 'Protected OS File',
      requiresAdmin: false,
    });
  }

  return {
    items,
    systemFilesBytes,
    vhdxBytes,
    winSxsBytes: winSxsStats.sizeBytes,
  };
}

/**
 * Launches an official Microsoft elevated PowerShell action (with visible progress window
 * and UAC elevation) so users can safely shrink hiberfil.sys, WinSxS, or WSL2/Docker .vhdx.
 */
export async function runHiddenGiantAction(
  actionType: HiddenGiantItem['actionType'],
  targetPath?: string,
): Promise<{ launched: boolean; message: string }> {
  let innerScript = '';

  if (actionType === 'disable_hibernate') {
    innerScript = `powercfg /h off; Write-Host ''; Write-Host 'Hibernation disabled — hiberfil.sys removed from C:!' -ForegroundColor Green; Start-Sleep -Seconds 2`;
  } else if (actionType === 'enable_hibernate') {
    innerScript = `powercfg /h on; Write-Host ''; Write-Host 'Hibernation re-enabled.' -ForegroundColor Cyan; Start-Sleep -Seconds 2`;
  } else if (actionType === 'dism_cleanup') {
    innerScript = `Write-Host 'WinMaid — Running Official Microsoft DISM Component Cleanup...' -ForegroundColor Cyan; DISM.exe /Online /Cleanup-Image /StartComponentCleanup; Write-Host ''; Write-Host 'DISM Cleanup complete! Return to WinMaid and click Inspect to see updated C: free space.' -ForegroundColor Green; Read-Host 'Press Enter to close'`;
  } else if (actionType === 'compact_vhdx' && targetPath) {
    const safePath = targetPath.replace(/'/g, "''");
    innerScript = [
      `Write-Host 'WinMaid — Safely shutting down WSL2 & compacting virtual disk...' -ForegroundColor Cyan;`,
      `wsl --shutdown; Start-Sleep -Seconds 2;`,
      `$dp = Join-Path $env:TEMP ('wm_compact_' + [guid]::NewGuid().ToString('N') + '.txt');`,
      `@("select vdisk file=""${safePath}""","attach vdisk readonly","compact vdisk","detach vdisk","exit") | Set-Content -Path $dp -Encoding ASCII;`,
      `diskpart /s $dp;`,
      `Remove-Item $dp -Force -ErrorAction SilentlyContinue;`,
      `Write-Host ''; Write-Host 'VHDX compaction complete! Return to WinMaid and click Inspect.' -ForegroundColor Green;`,
      `Read-Host 'Press Enter to close'`,
    ].join(' ');
  } else {
    return { launched: false, message: 'No executable action for this item.' };
  }

  const encoded = Buffer.from(innerScript, 'utf16le').toString('base64');
  await execFileAsync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Start-Process powershell.exe -Verb RunAs -ArgumentList '-NoProfile','-EncodedCommand','${encoded}'`,
    ],
    { windowsHide: true, timeout: 15000 },
  );

  return {
    launched: true,
    message: 'Official elevated Windows tool launched. Click Inspect once it finishes to refresh real drive space.',
  };
}
