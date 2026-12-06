(function () {
  const THEME_KEY = 'winmaid-site-theme';
  const VALID_THEMES = ['paper', 'matcha', 'dark', 'espresso'];

  function applyTheme(next) {
    const theme = VALID_THEMES.includes(next) ? next : 'paper';
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (_) {}

    document.querySelectorAll('[data-set-theme]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-set-theme') === theme);
    });
    document.querySelectorAll('[data-swatch-theme]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-swatch-theme') === theme);
    });
  }

  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.getAttribute('data-set-theme')));
  });
  document.querySelectorAll('[data-swatch-theme]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.getAttribute('data-swatch-theme')));
  });

  applyTheme(document.documentElement.getAttribute('data-theme') || 'paper');

  // Interactive Hero Studio Monitor
  const MONITOR_VIEWS = {
    inspector: {
      title: 'WINMAID · DAILY INSPECTOR',
      kicker: 'Verified Safe Daily Sweep',
      big: '13.08 GB',
      bigColor: '#34d399',
      chip: 'Sweep Now',
      rows: [
        {
          name: 'VS Code & Electron App Caches',
          size: '4.82 GB',
          sub: 'Microsoft VS Code / Discord · Logins & extensions stay untouched',
          pct: 74,
          color: '#10b981',
        },
        {
          name: 'Windows User Temp & Crash Dumps',
          size: '3.64 GB',
          sub: 'Scratch extraction leftovers · Locked files safely skipped',
          pct: 58,
          color: '#10b981',
        },
        {
          name: 'Chrome, Edge & NVIDIA Shaders',
          size: '4.62 GB',
          sub: 'Auto-regenerated page & DirectX shader caches',
          pct: 68,
          color: '#3b82f6',
        },
      ],
    },
    knowledge: {
      title: 'WINMAID · APP CACHE GUIDE',
      kicker: 'AppData Intelligence · 137 Folders',
      big: '129.08 GB',
      bigColor: '#60a5fa',
      chip: 'Who Created What',
      rows: [
        {
          name: 'Claude-Data (AppData\\Local)',
          size: '10.07 GB',
          sub: 'Anthropic Claude Desktop · Sweep sub-caches only, keep core data',
          pct: 84,
          color: '#3b82f6',
        },
        {
          name: 'Adobe Media Cache (AppData\\Roaming)',
          size: '7.42 GB',
          sub: 'Premiere & After Effects conformed audio/video · Safe to sweep idle',
          pct: 62,
          color: '#10b981',
        },
        {
          name: 'Orphaned Leftovers (Untouched 90d+)',
          size: '1.85 GB',
          sub: 'No matching installed Windows program · Inspect before quarantine',
          pct: 28,
          color: '#fbbf24',
        },
      ],
    },
    offloader: {
      title: 'WINMAID · C: → D: OFFLOADER',
      kicker: 'Zero-Loss NTFS Junction Offload',
      big: '+18.56 GB',
      bigColor: '#60a5fa',
      chip: 'Move to D:',
      rows: [
        {
          name: 'HuggingFace Hub (HF_HOME)',
          size: '8.44 GB',
          sub: 'LLM weights & LoRAs · Verified copy → NTFS Junction → 1-click rollback',
          pct: 86,
          color: '#3b82f6',
        },
        {
          name: 'Miniconda / pip / uv Wheels',
          size: '5.75 GB',
          sub: 'Python CUDA & PyTorch wheels · Existing venvs keep working',
          pct: 64,
          color: '#3b82f6',
        },
        {
          name: 'npm & Playwright Browsers',
          size: '4.37 GB',
          sub: 'Global JS tarballs & headless Chromium binaries',
          pct: 49,
          color: '#60a5fa',
        },
      ],
    },
    duplicates: {
      title: 'WINMAID · BLAKE2B DUPLICATE HUNTER',
      kicker: '3-Stage Exact Byte Verification',
      big: '4.12 GB',
      bigColor: '#fbbf24',
      chip: '1-Click Undo',
      rows: [
        {
          name: 'model-checkpoint-fp16.safetensors (2 copies)',
          size: '2.40 GB',
          sub: 'Keep newest copy · Move duplicate safely to D:\\WinMaid-Quarantine',
          pct: 80,
          color: '#fbbf24',
        },
        {
          name: 'screen-recording-export.mp4 (3 copies)',
          size: '1.18 GB',
          sub: '100% identical BLAKE2b digest · Personal folders opt-in only',
          pct: 48,
          color: '#fbbf24',
        },
        {
          name: 'System, Program Files, AppData & .git',
          size: 'Protected',
          sub: 'Hard-excluded from duplicate scans so OS hardlinks never break',
          pct: 100,
          color: '#10b981',
        },
      ],
    },
  };

  function renderMonitor(tabKey) {
    const data = MONITOR_VIEWS[tabKey] || MONITOR_VIEWS.inspector;
    const titleEl = document.getElementById('monitor-title');
    const stageEl = document.getElementById('monitor-stage');
    if (titleEl) titleEl.textContent = data.title;
    if (!stageEl) return;

    stageEl.innerHTML =
      `<div class="mon-banner">` +
      `  <div><div class="mon-kicker">${data.kicker}</div><div class="mon-big" style="color:${data.bigColor}">${data.big}</div></div>` +
      `  <div class="mon-chip">${data.chip}</div>` +
      `</div>` +
      `<div class="mon-list">` +
      data.rows
        .map(
          (r) =>
            `<div class="mon-row">` +
            `  <div class="mon-row-head"><span>${r.name}</span><span class="mono" style="color:${r.color}">${r.size}</span></div>` +
            `  <div class="mon-row-sub">${r.sub}</div>` +
            `  <div class="mon-bar"><span style="width:${r.pct}%;background:${r.color}"></span></div>` +
            `</div>`,
        )
        .join('') +
      `</div>`;

    document.querySelectorAll('[data-demo-tab]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-demo-tab') === tabKey);
    });
  }

  document.querySelectorAll('[data-demo-tab]').forEach((btn) => {
    btn.addEventListener('click', () => renderMonitor(btn.getAttribute('data-demo-tab')));
  });
  renderMonitor('inspector');

  // Tabbed Reference Panel
  const REF_DATA = {
    safe: [
      {
        title: 'Windows User & System Temp',
        badge: '32× Parallel',
        path: '%LOCALAPPDATA%\\Temp · C:\\Windows\\Temp',
        desc: 'Installer scratch files & update leftovers. Locked files in active use are automatically skipped.',
      },
      {
        title: 'Browser Caches (Logins Untouched)',
        badge: 'Safe Daily',
        path: 'Chrome · Edge · Brave Cache / Code Cache / GPUCache',
        desc: 'Clears cached web assets & shaders while keeping cookies, sessions, bookmarks, and passwords 100% intact.',
      },
      {
        title: 'Auto-Discovered Electron App Caches',
        badge: 'Smart Scan',
        path: 'VS Code · Cursor · Discord · Slack · Spotify · Notion · CapCut',
        desc: 'Automatically locates Cache, Code Cache, GPUCache, DawnCache & Crashpad inside AppData without touching settings.',
      },
      {
        title: 'GPU Shaders, Thumbnails & Recycle Bin',
        badge: 'Native Win32',
        path: 'NVIDIA DXCache · D3DSCache · Explorer thumbcache · SHQueryRecycleBin',
        desc: 'Sweeps stale compiled shaders & thumbnails and queries/empties the Windows Recycle Bin natively.',
      },
    ],
    ai: [
      {
        title: 'HuggingFace Hub Models & Cache',
        badge: 'HF_HOME',
        path: '%USERPROFILE%\\.cache\\huggingface → D:\\WinMaid-Relocated',
        desc: 'Offloads multi-GB LLMs, diffusers & LoRAs to D: via byte-verified copy + NTFS Directory Junction.',
      },
      {
        title: 'Ollama & LM Studio Local Weights',
        badge: 'OLLAMA_MODELS',
        path: '%USERPROFILE%\\.ollama\\models · %USERPROFILE%\\.lmstudio',
        desc: 'Frees 10–60+ GB on C: while every local model continues running seamlessly with 1-click rollback.',
      },
      {
        title: 'Python pip, uv & Miniconda Packages',
        badge: 'PIP_CACHE_DIR',
        path: '%LOCALAPPDATA%\\pip\\Cache · uv\\cache · miniconda3\\pkgs',
        desc: 'Moves or cleans gigabytes of cached CUDA & PyTorch wheels without breaking installed virtual environments.',
      },
      {
        title: 'npm, pnpm, Playwright, NuGet & Gradle',
        badge: 'Dev Toolchains',
        path: 'npm-cache · pnpm\\store · ms-playwright · .nuget · .gradle',
        desc: 'Reclaims developer cache bloat on C: via NTFS junctions and official user environment variables.',
      },
    ],
    shield: [
      {
        title: 'Personal Folders Secure Shield',
        badge: 'Locked ON',
        path: 'OneDrive - Personal · Desktop · Downloads · Documents · Pictures · Music · Videos',
        desc: 'Hard-excluded from Safe Clean & Cache Sweeps by default. Opt into any category intentionally only inside Duplicate Hunter.',
      },
      {
        title: 'Core Windows & Credentials',
        badge: 'Hard-Locked',
        path: 'System32 · WinSxS · Program Files · .ssh · .gnupg · AppData\\Local\\Packages',
        desc: 'Permanently blocked inside the cleaner and relocator engine — never modified or deleted.',
      },
      {
        title: 'D: Quarantine Vault (1-Click Undo)',
        badge: 'Recoverable',
        path: 'D:\\WinMaid-Quarantine\\<session>\\manifest.json',
        desc: 'Review items and removed duplicate copies move off C: with exact path manifests for instant 1-click restore.',
      },
      {
        title: 'Zero Registry Cleaners',
        badge: 'No Snake Oil',
        path: 'No HKLM/HKCU "registry optimizer" hacks',
        desc: 'WinMaid only reads Uninstall DisplayNames (read-only) to help identify orphaned AppData leftovers.',
      },
    ],
  };

  function renderRef(key) {
    const grid = document.getElementById('ref-grid');
    if (!grid) return;
    const list = REF_DATA[key] || REF_DATA.safe;
    grid.innerHTML = list
      .map(
        (item) =>
          `<div class="ref-item">` +
          `  <div class="ref-title"><span>${item.title}</span><span class="meta-pill">${item.badge}</span></div>` +
          `  <div class="ref-path">${item.path}</div>` +
          `  <div class="ref-desc">${item.desc}</div>` +
          `</div>`,
      )
      .join('');
    document.querySelectorAll('[data-ref-tab]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-ref-tab') === key);
    });
  }

  document.querySelectorAll('[data-ref-tab]').forEach((btn) => {
    btn.addEventListener('click', () => renderRef(btn.getAttribute('data-ref-tab')));
  });
  renderRef('safe');

  // Live GitHub Release Hydration
  function formatMB(bytes) {
    if (!bytes) return '';
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  fetch('https://api.github.com/repos/theshubzworld/WinMaid/releases/latest')
    .then((r) => (r.ok ? r.json() : null))
    .then((rel) => {
      if (!rel || !rel.tag_name) return;
      document.querySelectorAll('[data-release-version]').forEach((el) => {
        el.textContent = rel.tag_name;
      });
      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      const setup = assets.find((a) => /Setup.*\.exe$/i.test(a.name));
      const portable = assets.find((a) => /Portable.*\.exe$/i.test(a.name));

      if (setup) {
        const sizeLabel = formatMB(setup.size);
        document.querySelectorAll('[data-release-size]').forEach((el) => {
          el.textContent = `${sizeLabel} · x64`;
        });
        ['nav-download-btn', 'hero-download-btn', 'installer-link', 'footer-download-btn'].forEach(
          (id) => {
            const el = document.getElementById(id);
            if (el) el.setAttribute('href', setup.browser_download_url);
          },
        );
        const nm = document.getElementById('installer-name');
        const mt = document.getElementById('installer-meta');
        if (nm) nm.textContent = setup.name;
        if (mt) mt.textContent = `NSIS Windows x64 Installer · ${sizeLabel}`;
      }

      if (portable) {
        const pSize = formatMB(portable.size);
        ['hero-portable-btn', 'portable-link'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.setAttribute('href', portable.browser_download_url);
        });
        const nm = document.getElementById('portable-name');
        const mt = document.getElementById('portable-meta');
        if (nm) nm.textContent = portable.name;
        if (mt) mt.textContent = `Standalone Portable x64 · ${pSize}`;
      }

      const totalDownloads = assets.reduce((sum, a) => sum + (a.download_count || 0), 0);
      const statsEl = document.getElementById('release-stats');
      if (statsEl) {
        const pub = rel.published_at ? new Date(rel.published_at).toLocaleDateString() : '';
        statsEl.textContent = `Published ${pub} · ${totalDownloads.toLocaleString()} downloads · Apache-2.0`;
      }
    })
    .catch(() => {});
})();
