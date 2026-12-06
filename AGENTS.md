# WinMaid — Engineering Invariants & Guardrails

Read this before modifying scanning, cleaning, relocation, icon assets, or packaging.

## 1. Real Verified Bytes Only
- Never display guessed or heuristic `"Est. size"` readouts anywhere in the UI.
- Always compute exact real filesystem bytes via `getRealDirStats()` (strictly skipping symlinks/junctions with `lstat` / `entry.isSymbolicLink()` so NTFS junctions are never double-counted or recursively looped).

## 2. Cleaning Performance & Safety Invariants (`electron/engine/cleaner.ts`)
- **Never call `shell.trashItem()` sequentially per leaf file** on cache directories with 10,000+ tiny files — each COM `IFileOperation` takes ~30 ms (30+ minutes for 50k files) and moving `C:` files to `C:\$Recycle.Bin` does not immediately free `C:` disk space.
- Default `smart` mode uses `32×` parallel `fsp.unlink()` for verified Green-tier disposable caches and `16×` parallel moves to `D:\WinMaid-Quarantine` for Review items & Duplicates (immediate `C:` space release + 1-click Restore).
- `recycle` mode must batch top-level child entries of unfiltered cache directories instead of recursing to every leaf blob.
- Enforce `isHardProtectedPath()` AND `vaultState.protection` (Secure Personal Folders Shield + user `protectedPaths`) inside both `scanner.ts` and `cleaner.ts`.

## 3. Native Windows x64 Recycle Bin ABI (`electron/engine/recycleBin.ts`)
- In C# P/Invoke `SHQUERYRBINFO`, **do not use `Pack=4`** on x64 Windows — default sequential alignment (`cbSize = 24`) is required by `shell32.dll!SHQueryRecycleBin`.
- Always pass `[NullString]::Value` (never PowerShell `$null`, which marshals as `""`) when querying or emptying all drives, and allow a generous timeout (`60000ms+`) for Recycle Bins containing 30,000+ items.

## 4. Atomic State Persistence (`electron/engine/vaultStore.ts`)
- Write `vault-state.json` to `<path>.<ts>.tmp` first, then atomically `rename()` into place so a crash mid-write never corrupts quarantine manifests or relocation records.

## 5. Desktop Icon & Packaging Invariants
- Never place a square or rounded-square tile behind the WinMaid desktop icon.
- When rasterizing SVGs via Electron, draw onto an offscreen HTML `<canvas>` and export via `canvas.toDataURL('image/png')` (never `BrowserWindow.capturePage()`, which composites against opaque white). Always assert all 4 corner pixels have `alpha === 0`.
- Keep `app.setAppUserModelId('com.winmaid.studio')` matching `package.json` `build.appId`, and ship both `WinMaid-Setup-<ver>.exe` (NSIS) and `WinMaid-<ver>-Portable.exe`.
