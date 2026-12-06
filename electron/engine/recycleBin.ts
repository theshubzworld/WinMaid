import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { RecycleBinStats } from '../../shared/types';
import { appendHistory } from './vaultStore';

const execFileAsync = promisify(execFile);

const QUERY_PS = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential)]
public struct SHQUERYRBINFO {
  public int cbSize;
  public long i64Size;
  public long i64NumItems;
}
public class RbUtil {
  [DllImport("shell32.dll", CharSet=CharSet.Unicode)]
  public static extern int SHQueryRecycleBin(string pszRootPath, ref SHQUERYRBINFO pSHQueryRBInfo);
}
"@
$info = New-Object SHQUERYRBINFO
$info.cbSize = [System.Runtime.InteropServices.Marshal]::SizeOf($info)
$hr = [RbUtil]::SHQueryRecycleBin([NullString]::Value, [ref]$info)
if ($hr -eq 0) {
  Write-Output "$($info.i64Size)|$($info.i64NumItems)"
} else {
  Write-Output "ERR:$hr|0"
}
`;

const EMPTY_PS = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class RbEmpty {
  [DllImport("shell32.dll", CharSet=CharSet.Unicode)]
  public static extern int SHEmptyRecycleBin(IntPtr hwnd, string pszRootPath, uint dwFlags);
}
"@
# SHERB_NOCONFIRMATION (1) | SHERB_NOPROGRESSUI (2) | SHERB_NOSOUND (4) = 7
$hr = [RbEmpty]::SHEmptyRecycleBin([IntPtr]::Zero, [NullString]::Value, 7)
Write-Output $hr
`;

export async function getRecycleBinStats(): Promise<RecycleBinStats> {
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', QUERY_PS],
      { windowsHide: true, timeout: 60000 },
    );
    const line = stdout.trim().split(/\r?\n/).pop() || '0|0';
    const [bytesStr, itemsStr] = line.split('|');
    return {
      sizeBytes: Math.max(0, Number(bytesStr) || 0),
      itemCount: Math.max(0, Number(itemsStr) || 0),
    };
  } catch {
    return { sizeBytes: 0, itemCount: 0 };
  }
}

export async function emptyWindowsRecycleBin(): Promise<{
  reclaimedBytes: number;
  emptiedItems: number;
  remaining: RecycleBinStats;
}> {
  const before = await getRecycleBinStats();
  if (before.sizeBytes === 0 && before.itemCount === 0) {
    return { reclaimedBytes: 0, emptiedItems: 0, remaining: before };
  }

  await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', EMPTY_PS],
    { windowsHide: true, timeout: 120000 },
  );

  const after = await getRecycleBinStats();
  const reclaimedBytes = Math.max(0, before.sizeBytes - after.sizeBytes);
  const emptiedItems = Math.max(0, before.itemCount - after.itemCount);

  if (reclaimedBytes > 0 || emptiedItems > 0) {
    await appendHistory({
      id: `rb-${Date.now()}`,
      timestamp: Date.now(),
      type: 'clean',
      title: 'Emptied Windows Recycle Bin',
      mode: 'permanent',
      reclaimedBytes,
      filesAffected: emptiedItems,
      skippedLockedFiles: after.itemCount,
    });
  }

  return { reclaimedBytes, emptiedItems, remaining: after };
}
