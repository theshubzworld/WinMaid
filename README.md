<p align="center">
  <img src="./docs/assets/og-banner.png" alt="WinMaid — Inspect daily. Tidy safely. Free C:." width="100%" />
</p>

<h1 align="center">WinMaid</h1>

<p align="center">
  <strong>Inspect daily. Tidy safely. Free C:.</strong><br/>
  Local-first Windows daily storage caretaker that explains which app creates every gigabyte in <code>AppData</code>, sweeps safe caches in seconds, offloads AI models &amp; dev toolchains to <code>D:</code> via verified NTFS junctions, and catches exact duplicates.
</p>

<p align="center">
  <a href="https://theshubzworld.github.io/WinMaid/"><img src="https://img.shields.io/badge/Website-WinMaid-2563eb?style=for-the-badge" alt="Website" /></a>
  <a href="https://github.com/theshubzworld/WinMaid/releases/latest"><img src="https://img.shields.io/github/v/release/theshubzworld/WinMaid?style=for-the-badge&color=10b981" alt="Latest Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-3b82f6?style=for-the-badge" alt="Apache-2.0 License" /></a>
  <a href="https://buymeacoffee.com/shubzworld"><img src="https://img.shields.io/badge/Buy_Me_a_Coffee-Shubz_World-ffdd00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=181920" alt="Buy Me a Coffee" /></a>
</p>

---

## Why WinMaid?

Legacy Windows cleaners push scareware and risky "registry fixes" while ignoring where storage actually goes on modern PCs (**AppData**, **Electron apps**, **HuggingFace**, **Ollama**, **Conda/pip/uv**, **npm/pnpm**, **Adobe/CapCut**). Disk tree-mappers show huge folders but leave you guessing what is safe to delete.

**WinMaid** gives you clarity and speed with zero risk:

| Capability | What WinMaid Does |
|---|---|
| **Daily Inspector, Sparkline & Runway Forecast** | Saves snapshots on every check-in, plots a **C: free-space trend sparkline**, predicts your **C: space runway** (days until `< 10 GB`), and highlights which apps grew the most. |
| **Complete C: Macro Storage Map** | Shows where 100% of `C:` is going (`AppData`, `Programs`, `Windows / WinSxS`, `Personal Folders`, `Hibernate & Pagefile`, `WSL2 / Docker Disks`, and `Other`) in one segmented bar. |
| **Smart Daily Playbook** | Prioritized step-by-step action checklist ranked by highest GB saved × lowest risk (*Sweep Safe Caches → Empty Recycle Bin → Offload to D: → Shrink Hidden Giants*). |
| **Windows Hidden Giants Analyzer** | Measures real sizes of `C:\hiberfil.sys`, `C:\Windows\WinSxS`, `WSL2 / Docker .vhdx`, and `C:\pagefile.sys` — and launches only official Microsoft tools (`powercfg /h off`, `DISM /StartComponentCleanup`, `diskpart compact vdisk`). |
| **App Cache Knowledge Guide** | Explains **who created each folder**, **why it exists (use case)**, **how fast it grows**, and the **safe verdict** (*Sweep Daily*, *Sweep Sub-Caches Only*, *Move to D:*, or *Keep Core*). |
| **32× Parallel Smart Sweep** | Sweeps disposable Green-tier caches (`Temp`, Chrome/Edge/Brave caches, VS Code/Discord/Slack/Cursor Electron caches, NVIDIA/DirectX shaders) in seconds and frees `C:` immediately. |
| **C: → D: AI & Cache Offloader** | Copies multi-GB AI models & dev caches (HuggingFace, Ollama, Conda, pip, uv, npm, Playwright) to `D:\WinMaid-Relocated`, verifies byte integrity, creates an atomic **NTFS Directory Junction** (+ optional env vars like `HF_HOME`, `OLLAMA_MODELS`, `PIP_CACHE_DIR`), and supports **1-click rollback**. |
| **Categorized Exact Duplicate Hunter** | 3-stage size → partial `BLAKE2b` → full `BLAKE2b` verification. Hard-skips `Windows`, `Program Files`, `AppData`, `.git`, `node_modules`, and symlinks. Always keeps at least 1 copy and routes removed copies to `D:` Quarantine. |
| **Secure Personal Folders Shield** | Locks **OneDrive - Personal**, **Desktop**, **Downloads**, **Documents**, **Pictures / Gallery**, **Music**, and **Videos** out of cache sweeps by default (plus 1-click locking for any custom folder). |
| **4 Cozy Studio Themes** | Instant switcher for **Warm Paper**, **Matcha Cream**, **Carbon Dark**, and **Midnight Espresso** with Electric Cobalt (`#2563EB`) accents. |

---

## Download for Windows 10 / 11 (x64)

Grab the latest release from **[GitHub Releases](https://github.com/theshubzworld/WinMaid/releases/latest)**:
- **`WinMaid-Setup-1.1.1.exe`** — Standard Windows Installer (Desktop & Start Menu shortcuts, clean uninstaller)
- **`WinMaid-1.1.1-Portable.exe`** — Standalone portable executable (zero install required)

> **Unsigned Windows SmartScreen Note:** WinMaid is free, open-source, and currently unsigned. If Windows SmartScreen prompts *"Windows protected your PC"*, click **More info → Run anyway**, or inspect and build from source below.

---

## Build From Source

```bash
git clone https://github.com/theshubzworld/WinMaid.git
cd WinMaid
npm install
npm run dev          # Launch in development mode
npm run dist:win     # Build WinMaid-Setup-1.1.1.exe & WinMaid-1.1.1-Portable.exe
```

---

## Privacy & Local-First Guarantee

- **100% Offline** — Zero cloud uploads, zero accounts, zero telemetry, zero ads.
- **Zero Fake Registry Cleaners** — WinMaid never touches Windows Registry stability keys.
- **Real Verified Bytes Only** — Every displayed size and post-sweep reclaimed total comes from actual filesystem measurements.

---

## More Apps by Shubz World

- **[SliceRing](https://theshubzworld.github.io/SliceRing/)** — Hold-and-spin radial utility ring for Windows
- **[ShutDaCut](https://theshubzworld.github.io/ShutDaCut/)** — Local-first AI video editor for Windows
- **[Recordme](https://theshubzworld.github.io/RecordME/)** — Local-first screen recorder, annotator & OCR studio
- **[Owlio](https://theshubzworld.github.io/OwliO/)** — Ultra-fast, context-aware AI voice dictation for Windows

Licensed under the **[Apache License 2.0](./LICENSE)**.
