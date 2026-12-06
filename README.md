<div align="center">

<img src="docs/assets/og-banner.png" alt="WinMaid — Inspect daily. Tidy safely. Free C:." width="100%">

<br>

### Inspect daily. Tidy safely. Free C:.
**A free, local-first Windows daily storage caretaker that explains which app creates every gigabyte in `AppData`, sweeps safe caches at 32× parallel speed, offloads AI models &amp; dev toolchains to `D:` via NTFS junctions, shrinks Windows Hidden Giants, and catches exact BLAKE2b duplicates — no account, no telemetry, no fake registry cleaners.**

<br>

<a href="https://github.com/theshubzworld/WinMaid/releases/latest"><img src="https://img.shields.io/badge/%E2%AC%87%20Download-Windows%2010%20%2F%2011-2563eb?style=for-the-badge" alt="Download for Windows"></a>&nbsp;
<a href="https://theshubzworld.github.io/WinMaid/"><img src="https://img.shields.io/badge/%F0%9F%8C%90%20Website-theshubzworld.github.io%2FWinMaid-181920?style=for-the-badge" alt="WinMaid Website"></a>&nbsp;
<a href="https://buymeacoffee.com/shubzworld"><img src="https://img.shields.io/badge/%E2%98%95%20Buy%20Me%20a%20Coffee-Support%20WinMaid-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=181920" alt="Buy Me a Coffee"></a>

<br>

[![Latest release](https://img.shields.io/github/v/release/theshubzworld/WinMaid?style=flat-square&color=181920&label=release)](https://github.com/theshubzworld/WinMaid/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/theshubzworld/WinMaid/total?style=flat-square&color=2563eb)](https://github.com/theshubzworld/WinMaid/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-2563eb?style=flat-square)](https://github.com/theshubzworld/WinMaid/releases)
[![Built with](https://img.shields.io/badge/Electron%20%2B%20React%20%2B%20TypeScript-181920?style=flat-square)](#-building-from-source)
[![License](https://img.shields.io/badge/license-Apache%202.0-10b981?style=flat-square)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-3b82f6?style=flat-square)](https://github.com/theshubzworld/WinMaid/issues)

<br>

[**Why WinMaid**](#-why-winmaid) ·
[**Quick start**](#-quick-start) ·
[**Features**](#-features) ·
[**Themes**](#-studio-themes) ·
[**Hidden Giants**](#-windows-hidden-giants) ·
[**Safety & Privacy**](#-safety--privacy-by-design) ·
[**Build**](#-building-from-source)

</div>

<sub>

> Unsigned Windows builds may show a SmartScreen prompt the first time you run the installer or portable executable. Click **More info → Run anyway**, or build it yourself with `npm run dist:win`.

</sub>

---

## ✨ Why WinMaid

Legacy Windows cleaners push upsells and risky "registry fixes" while missing where gigabytes actually go on modern PCs (**AppData**, **Electron apps**, **HuggingFace**, **Ollama**, **Miniconda/pip/uv**, **npm/pnpm**, **Adobe/CapCut**, **WinSxS**, **WSL2/Docker**). Raw disk tree-mappers show huge folders but leave you terrified to touch anything inside `AppData`.

**WinMaid** is a calm, transparent Windows daily storage inspector built for real verified bytes, instant speed, and zero guesswork.

| You want to… | Module / Tool | What happens |
| :-- | :-: | :-- |
| 📊 See where 100% of `C:` space went | **Daily Inspector** | Full `C:` Macro Map, free-space sparkline, C: runway forecast, and a ranked **Smart Daily Playbook**. |
| 📖 Understand what an `AppData` folder is | **App &amp; Cache Map** | Shows **Created By**, **Use Case**, **Growth Habit**, and **Safe Verdict** across 45+ Windows, AI, Dev &amp; Creative apps. |
| ⚡ Free gigabytes of safe junk in seconds | **32× Smart Sweep** | Clears disposable Temp, Browser, Electron &amp; GPU shader caches in parallel — logins &amp; settings stay untouched. |
| 🔀 Free `C:` without deleting AI models | **C: → D: Offloader** | Copies HuggingFace, Ollama, Conda, pip, npm or heavy AppData to `D:`, verifies bytes, swaps in an **NTFS Junction** + 1-click rollback. |
| 🧱 Shrink `hiberfil.sys`, `WinSxS` &amp; `WSL2` | **Hidden Giants** | Measures kernel/OS giants and launches only official elevated Microsoft tools (`powercfg`, `DISM`, `diskpart compact`). |
| 🧬 Catch exact duplicate files safely | **Duplicate Hunter** | 3-stage size → partial `BLAKE2b` → full `BLAKE2b` check; always keeps 1 copy and moves dupes to `D:` Quarantine. |

### WinMaid at a glance

| | **WinMaid** | CCleaner | WizTree | Disk Cleanup |
| :-- | :-: | :-: | :-: | :-: |
| Price &amp; license | **Free, open source (Apache 2.0)** | Nagware / Pro upsells | Freeware | Built-in |
| Plain-English App Cache Guide (45+ apps) | ✅ Creator, Use Case &amp; Verdict | ❌ | ❌ | ⚠️ Basic OS only |
| `C:` → `D:` AI Model &amp; Cache Offloader | ✅ NTFS Junction + 1-Click Rollback | ❌ | ❌ | ❌ |
| Daily Growth Sparkline &amp; `C:` Runway | ✅ Automatic daily snapshots | ❌ | ❌ | ❌ |
| Full `C:` Macro Map + Hidden Giants (`DISM`/`.vhdx`) | ✅ Official Microsoft commands | ❌ | ⚠️ View only | ⚠️ WinSxS only |
| Categorized Exact `BLAKE2b` Duplicate Hunter | ✅ 1-copy protected + `D:` Quarantine | ⚠️ Basic | ❌ | ❌ |
| Personal Folders Secure Shield (OneDrive/Downloads/etc.) | ✅ **Locked ON by default** | ❌ | Manual | ⚠️ Downloads toggle |
| Cozy Studio Themes | ✅ **4 themes** (Paper, Matcha, Dark, Espresso) | ❌ | ❌ | ❌ |

---

## 🚀 Quick start

Choose either download from the [**latest release**](https://github.com/theshubzworld/WinMaid/releases/latest):

1. **Windows Installer — `WinMaid-Setup-1.1.1.exe` *(Recommended)*:**
   - Standard NSIS installer with custom install directory, Desktop &amp; Start Menu shortcuts, clean uninstaller, and the transparent **Origami W-Sweep** icon.
2. **Portable Single-File — `WinMaid-1.1.1-Portable.exe`:**
   - Zero install — double-click and run immediately from any folder or USB drive.
3. **Inspect &amp; Act:**
   - WinMaid runs a read-only full inspection on launch, maps `C:` &amp; `AppData`, and builds your prioritized **Smart Daily Playbook** — sweep safe caches, empty the Recycle Bin, or offload heavy AI caches to `D:` in one click.

---

## 🧰 Features

### 📊 Daily Inspector, Growth Sparkline &amp; Complete `C:` Macro Map
- **Complete `C:` Macro Storage Bar:** Instantly see how your `C:` drive splits across `AppData & Caches`, `Installed Programs`, `Windows OS & WinSxS`, `Personal Folders (Protected)`, `Hibernate & Pagefile`, `WSL2 & Docker Disks`, and `Other`.
- **Snapshot History &amp; `C:` Space Runway:** Saves lightweight check-in snapshots atomically so WinMaid plots your `C:` free-space sparkline, flags top growing folders since your last visit, and forecasts days until `C:` drops below `10 GB`.
- **Smart Daily Playbook:** Automatically ranks your highest-GB, lowest-risk moves (*Sweep Safe Caches → Empty Recycle Bin → Offload to D: → Shrink Hidden Giants*).

### 📖 App &amp; Cache Map ("Who Created This?")
- **45+ Built-in App Knowledge Profiles:** Explains `Claude-Data`, `VS Code`, `Cursor`, `Google Chrome`, `Edge`, `NVIDIA`, `HuggingFace`, `Ollama`, `Miniconda`, `pip`/`uv`, `npm`/`pnpm`, `Playwright`, `Adobe`, `CapCut`, `Discord`, `Spotify`, and more — plus smart heuristics for newly installed Electron apps.
- **Orphaned AppData Detection:** Cross-references `AppData` against installed Windows programs to highlight untouched folders left behind by uninstalled apps.
- **1-Click Folder Lock:** Click the lock icon on any AppData folder to add it to your **Secure Protected List** so WinMaid never scans or sweeps it.

### ⚡ 32× Parallel Smart Sweep &amp; Instant Targeted Refresh
- **4 Sweep Modes:** **Smart** *(default — 32× parallel direct sweep for Green disposable caches + 16× parallel `D:` Quarantine for Review/Duplicates)*, **Vault** *(all to `D:` Quarantine with 1-click Restore)*, **Recycle** *(folder-batched Windows Recycle Bin)*, or **Direct**.
- **Live File Progress &amp; Stop Control:** Streams real-time file counts, verified bytes reclaimed, locked-file skips, and a clean **Stop** button.
- **Targeted Fast Refresh (`v1.1.1`):** Emptying Recycle Bin refreshes in `< 1s`, **Hidden Giants → Refresh Real Sizes** only re-checks drives &amp; kernel/virtual giants, and post-sweep refreshes reuse in-session static `Program Files` &amp; `Personal Folders` totals — while top-bar **Inspect** runs a full deep scan anytime.

### 🔀 `C:` → `D:` Safe AI &amp; Cache Offloader
- Detects multi-GB AI/Dev caches (`HuggingFace`, `Ollama`, `LM Studio`, `Miniconda`, `pip`, `uv`, `npm`, `pnpm`, `Playwright`, `NuGet`, `Gradle`, `Adobe`, `CapCut`) plus heavy relocatable `AppData` folders.
- Copies files to `D:\WinMaid-Relocated`, verifies exact file count &amp; byte integrity, swaps in an atomic **NTFS Directory Junction** (plus optional official env vars like `HF_HOME`, `OLLAMA_MODELS`, `PIP_CACHE_DIR`), and includes **1-click Move Back to `C:`** rollback.

### 🧬 Categorized `BLAKE2b` Exact Duplicate Hunter
- 3-stage verification pipeline (`Exact Byte Size` → `64 KB Head+Tail BLAKE2b` → `Full BLAKE2b`) guarantees **zero false positives**.
- Personal categories (`Downloads`, `Desktop`, `Documents`, `Pictures / Gallery`, `Videos`, `Music`, `OneDrive`) stay unselected by default so you opt in intentionally — at least 1 copy in every group is always protected, and `Windows`, `Program Files`, `AppData`, `.git`, `node_modules`, and symlinks are hard-excluded.

---

## 🎨 Studio Themes

Switch live from the title-bar theme pill (persisted in `localStorage`) — matching the unified **Shubz World** 4-theme studio palette with **Electric Cobalt (`#2563EB` / `#3B82F6`)** accents:

| Theme | Vibe | Surface |
| :-- | :-- | :-- |
| **Warm Paper** | Cozy ivory daylight desk | `#FBF8F3` |
| **Matcha Cream** | Calm sage-tinted light studio | `#F5F9F3` |
| **Carbon Dark** | Deep neutral obsidian studio | `#0C0D12` |
| **Midnight Espresso** | Warm roasted-coffee dark mode | `#130F0C` |

---

## ⚙️ Windows Hidden Giants

WinMaid inspects multi-GB kernel &amp; virtual storage giants outside normal cache folders and **only** launches official Microsoft elevated Windows commands (via standard UAC elevation):

| Giant | Path | Official Tool Launched |
| :-- | :-- | :-- |
| **Hibernation File** | `C:\hiberfil.sys` | `powercfg /h off` (or `powercfg /h on` to re-enable) |
| **Component Store** | `C:\Windows\WinSxS` | `DISM.exe /Online /Cleanup-Image /StartComponentCleanup` |
| **WSL2 / Docker Disks** | `*.vhdx` under `Docker\wsl` &amp; `Packages` | `wsl --shutdown` + `diskpart compact vdisk` |
| **Virtual Memory** | `C:\pagefile.sys` | Read-only visibility (kept Windows-managed for stability) |

---

## 🔒 Safety &amp; Privacy by design

- **100% Local &amp; Offline:** Zero cloud uploads, zero accounts, zero telemetry, zero ads.
- **Secure Personal Folders Shield (ON by default):** **OneDrive - Personal**, **Desktop**, **Downloads**, **Documents**, **Pictures / Gallery**, **Music**, and **Videos** are hard-blocked inside both the scanner and cleaner engine during cache sweeps.
- **Real Verified Bytes Only:** No guessed `"Est. size"` readouts — every scanned size and post-sweep reclaimed total is measured directly from NTFS.
- **Zero Fake Registry Cleaners:** WinMaid never modifies or "optimizes" Windows Registry stability keys.
- **D: Quarantine Vault &amp; Atomic State:** Review items and duplicates move off `C:` with a `manifest.json` for 1-click restore, and app state writes atomically via `.tmp` → `rename`.

---

## 🛠️ Building from source

### Prerequisites
- **Windows 10 / 11** (64-bit)
- **Node.js 20+** and **npm**

```powershell
# 1. Clone the repo
git clone https://github.com/theshubzworld/WinMaid.git
cd WinMaid

# 2. Install dependencies
npm install

# 3. Run in development mode (Vite hot reload + Electron)
npm run dev

# 4. Production typecheck + renderer + Electron build
npx tsc --noEmit && npm run build

# 5. Run secret scan check
node tests/secret-scan.mjs

# 6. Build Windows NSIS installer & Portable executable (output in release/)
npm run dist:win
```

---

## 🤝 Contributing

Contributions are very welcome — whether that's new App Knowledge profiles, safe cache rules, performance improvements, or bug fixes.

1. Fork the repo and branch from `main`:
   ```powershell
   git checkout -b feature/my-improvement
   ```
2. Make your change, then confirm TypeScript, build, and secret scan pass cleanly:
   ```powershell
   npx tsc --noEmit && npm run build && node tests/secret-scan.mjs
   ```
3. Commit and open a Pull Request.

Found a bug or have an idea? [Open an issue](https://github.com/theshubzworld/WinMaid/issues).

---

## 🧩 More apps by Shubz World

<table>
  <tr>
    <td align="center" width="52">
      <a href="https://theshubzworld.github.io/SliceRing/">
        <img src="docs/assets/SliceRing-Icon.png" width="36" height="36" alt="SliceRing" />
      </a>
    </td>
    <td>
      <strong><a href="https://theshubzworld.github.io/SliceRing/">SliceRing</a></strong> &nbsp;·&nbsp; <a href="https://theshubzworld.github.io/SliceRing/">Website</a> &nbsp;·&nbsp; <a href="https://github.com/theshubzworld/SliceRing">GitHub</a><br />
      <sub>Hold <code>Space</code> on any file in Windows Explorer or Desktop for 35+ instant local actions — live exact-KB compression, visual trimmer, 600 DPI PDF to PNG &amp; one-click Undo.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="52">
      <a href="https://theshubzworld.github.io/ShutDaCut/">
        <img src="docs/assets/shutdacut-icon-128.png" width="36" height="36" alt="ShutDaCut" />
      </a>
    </td>
    <td>
      <strong><a href="https://theshubzworld.github.io/ShutDaCut/">ShutDaCut</a></strong> &nbsp;·&nbsp; <a href="https://theshubzworld.github.io/ShutDaCut/">Website</a> &nbsp;·&nbsp; <a href="https://github.com/theshubzworld/ShutDaCut">GitHub</a><br />
      <sub>Free, local-first Windows AI video editor with a 60fps multi-track timeline, Groq Whisper word-synced lyrics, Premiere-style Color &amp; EQ, 4 Studio Themes &amp; NVIDIA NVENC + NGX 4K upscaling.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="52">
      <a href="https://theshubzworld.github.io/RecordME/">
        <img src="docs/assets/recordme-icon-128.png" width="36" height="36" alt="Recordme" />
      </a>
    </td>
    <td>
      <strong><a href="https://theshubzworld.github.io/RecordME/">Recordme</a></strong> &nbsp;·&nbsp; <a href="https://theshubzworld.github.io/RecordME/">Website</a> &nbsp;·&nbsp; <a href="https://github.com/theshubzworld/RecordME">GitHub</a><br />
      <sub>Free Windows system-tray screen recorder, 5 ms freeze-frame snip with auto window snap, 13-tool Paint Studio, 65 ms offline OCR &amp; smart auto-zoom motion editor.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="52">
      <a href="https://theshubzworld.github.io/OwliO/">
        <img src="docs/assets/owlio-icon-128.png" width="36" height="36" alt="Owlio" />
      </a>
    </td>
    <td>
      <strong><a href="https://theshubzworld.github.io/OwliO/">Owlio</a></strong> &nbsp;·&nbsp; <a href="https://theshubzworld.github.io/OwliO/">Website</a> &nbsp;·&nbsp; <a href="https://github.com/theshubzworld/OwliO">GitHub</a><br />
      <sub>Free, 100% offline Windows voice typing across 100+ languages, 27 Indian languages &amp; Hinglish powered by local Whisper, Bodhan Flex &amp; Parakeet TDT.</sub>
    </td>
  </tr>
</table>

---

## 📄 License

Released under the **Apache License 2.0**. See [LICENSE](LICENSE) for the full terms.

<br>

<div align="center">

<img src="public/icons/winmaid-icon-128.png" width="44" height="44" alt="WinMaid icon">

**WinMaid** · *Inspect daily. Tidy safely. Free C:.*

<sub>Crafted for Windows with ❤️ by <a href="https://github.com/theshubzworld">Shubz World (@theshubzworld)</a> · <a href="https://theinstadna.com">theinstadna.com</a> · Instagram: <a href="https://instagram.com/theinstadna">@theinstadna</a> · <a href="https://instagram.com/shubz.ai.labs">@shubz.ai.labs</a></sub>

<br><br>

<a href="https://buymeacoffee.com/shubzworld"><img src="https://img.shields.io/badge/%E2%98%95%20Buy%20Me%20a%20Coffee-Support%20Shubz%20World-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=181920" alt="Buy Me a Coffee"></a>

</div>
