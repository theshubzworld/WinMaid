import type { AppKnowledgeInfo } from '../../shared/types';

interface KnowledgeRule {
  match: (nameLower: string, pathLower: string) => boolean;
  info: AppKnowledgeInfo;
}

const KNOWLEDGE_RULES: KnowledgeRule[] = [
  {
    match: (n, p) => n.includes('claude') || p.includes('\\claude'),
    info: {
      creator: 'Anthropic Claude Desktop',
      useCase: 'Stores local Claude Desktop app runtime, MCP extension sandboxes, VM/code bundles, and webview caches.',
      growthHabit: 'Can grow 5–15 GB across updates, local workspaces, and cached webview assets.',
      verdict: 'sweep_subcache',
      verdictLabel: 'Sweep Sub-Caches Only',
      safeAdvice: 'Keep core Claude data; only sweep Cache/Code Cache/GPUCache or relocate heavy sub-folders.',
    },
  },
  {
    match: (n, p) => n === 'code' || n.includes('vscode') || p.includes('\\code\\'),
    info: {
      creator: 'Microsoft Visual Studio Code',
      useCase: 'Stores IDE extensions, language server indexes, TypeScript/Python caches, and Chromium GPU caches.',
      growthHabit: 'Accumulates 1–4 GB of CachedData, CachedExtensionVSIXs, and Code Cache over weeks.',
      verdict: 'sweep_subcache',
      verdictLabel: 'Sweep Sub-Caches Only',
      safeAdvice: 'Safe to sweep Cache, CachedData, and GPUCache daily; your settings and extensions stay untouched.',
    },
  },
  {
    match: (n) => n === 'cursor' || n.includes('cursor'),
    info: {
      creator: 'Cursor AI Code Editor',
      useCase: 'Stores AI code editor extensions, local codebase embeddings cache, and Electron webview caches.',
      growthHabit: 'Grows rapidly across large repositories and frequent auto-updates.',
      verdict: 'sweep_subcache',
      verdictLabel: 'Sweep Sub-Caches Only',
      safeAdvice: 'Sweep its Electron Cache & GPUCache safely without touching your workspace or logins.',
    },
  },
  {
    match: (n) => n.includes('antigravity') || n.includes('gemini'),
    info: {
      creator: 'Google Antigravity / Gemini Tools',
      useCase: 'Stores agent artifacts, local conversation transcripts, MCP tool schemas, and IDE caches.',
      growthHabit: 'Grows steadily with session transcripts, screenshots, and cached assets.',
      verdict: 'keep_core',
      verdictLabel: 'Keep Core App Data',
      safeAdvice: 'Keep your transcripts & skills safe; only sweep temporary webview caches if needed.',
    },
  },
  {
    match: (n, p) => n.includes('chrome') || p.includes('\\google\\chrome'),
    info: {
      creator: 'Google Chrome Browser',
      useCase: 'Caches website images, JS bundles, video chunks, and compiled WebGL shaders for faster page loads.',
      growthHabit: 'Grows 500 MB–4 GB per week during everyday browsing and media streaming.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Daily Sweep',
      safeAdvice: '100% safe to sweep Cache/Code Cache/GPUCache; passwords, bookmarks, and logins stay untouched.',
    },
  },
  {
    match: (n, p) => n === 'google' || p.includes('\\appdata\\local\\google'),
    info: {
      creator: 'Google Desktop Suite (Chrome / Drive)',
      useCase: 'Contains Chrome user profiles, cached web assets, and Google update installers.',
      growthHabit: 'Grows primarily from Chrome browsing cache and Google Drive offline mirrors.',
      verdict: 'sweep_subcache',
      verdictLabel: 'Sweep Browser Cache Only',
      safeAdvice: 'Sweep Chrome Cache safely; never delete the entire Google folder or you will lose browser profiles.',
    },
  },
  {
    match: (n, p) => n.includes('edge') || p.includes('\\microsoft\\edge'),
    info: {
      creator: 'Microsoft Edge Browser',
      useCase: 'Stores Edge page caches, WebView2 runtime caches, and compiled shaders.',
      growthHabit: 'Grows quietly even when you use other browsers because Windows apps embed WebView2.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Daily Sweep',
      safeAdvice: 'Safe to clean Cache and Code Cache anytime; sessions and favorites stay intact.',
    },
  },
  {
    match: (n) => n.includes('brave'),
    info: {
      creator: 'Brave Browser',
      useCase: 'Caches website media, JS bytecode, and GPU shaders.',
      growthHabit: 'Grows 300 MB–2 GB per week with normal browsing.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Daily Sweep',
      safeAdvice: 'Safe to sweep caches while keeping Brave Shields, wallets, and logins untouched.',
    },
  },
  {
    match: (n, p) => n.includes('nvidia') || p.includes('dxcache') || p.includes('nv_cache'),
    info: {
      creator: 'NVIDIA Graphics Driver',
      useCase: 'Stores pre-compiled DirectX, Vulkan, and OpenGL shaders for games, video editors, and AI GPU apps.',
      growthHabit: 'Grows 500 MB–4 GB as you run new games, ComfyUI, or update GPU drivers.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Daily Sweep',
      safeAdvice: 'Safe to clear; NVIDIA rebuilds only the shaders for apps you actively launch next.',
    },
  },
  {
    match: (n) => n === 'd3dscache' || n === 'amd',
    info: {
      creator: 'Windows DirectX / AMD Graphics',
      useCase: 'Pre-compiled Direct3D shaders used to speed up 3D rendering and hardware acceleration.',
      growthHabit: 'Expands gradually after GPU driver updates and 3D/video sessions.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Daily Sweep',
      safeAdvice: '100% safe to sweep; Windows regenerates needed shaders automatically.',
    },
  },
  {
    match: (n, p) => n.includes('temp') || p.endsWith('\\temp'),
    info: {
      creator: 'Windows & Installed Apps (Scratch Space)',
      useCase: 'Temporary extraction files from installers, PDF previews, AI renders, and software updaters.',
      growthHabit: 'Grows every day because many Windows apps forget to delete their temp files after exiting.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Daily Sweep',
      safeAdvice: 'Best target for a daily sweep. Active files currently locked by open apps are automatically skipped.',
    },
  },
  {
    match: (n) => n.includes('crashdumps') || n.includes('wer'),
    info: {
      creator: 'Windows Error Reporting & Diagnostics',
      useCase: 'Memory dump snapshots saved automatically when an application crashes.',
      growthHabit: 'A single app crash can leave a 200 MB–1.5 GB `.dmp` file behind forever.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Daily Sweep',
      safeAdvice: '100% safe to delete unless you are actively debugging a crash with a developer.',
    },
  },
  {
    match: (n, p) => n.includes('softwaredistribution') || n.includes('update'),
    info: {
      creator: 'Windows Update Service',
      useCase: 'Stores downloaded `.cab`/`.msu` Windows Update packages awaiting or finished installing.',
      growthHabit: 'Often holds 1–5 GB of old already-applied Windows Update installers.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe System Sweep',
      safeAdvice: 'Safe to clear downloaded update installers; Windows re-fetches anything still needed.',
    },
  },
  {
    match: (n, p) => n.includes('huggingface') || p.includes('huggingface'),
    info: {
      creator: 'HuggingFace Hub (Python AI / Diffusers / Transformers)',
      useCase: 'Stores downloaded LLM weights, Diffusion checkpoints, LoRAs, tokenizers, and datasets.',
      growthHabit: 'Single biggest C: drive killer for AI users — easily reaches 10–100+ GB.',
      verdict: 'relocate_d',
      verdictLabel: 'Move to D: (Keep Models)',
      safeAdvice: 'Relocate to D: via WinMaid Offloader (sets HF_HOME + NTFS Junction) so you keep every model without eating C:.',
    },
  },
  {
    match: (n, p) => n.includes('ollama') || p.includes('.ollama'),
    info: {
      creator: 'Ollama Local LLM Runtime',
      useCase: 'Stores pulled GGUF local AI models (Llama, Qwen, DeepSeek, Gemma) as multi-GB blobs.',
      growthHabit: 'Each 7B–70B model consumes 4–40 GB directly on C: by default.',
      verdict: 'relocate_d',
      verdictLabel: 'Move to D: (Keep Models)',
      safeAdvice: 'Relocate to D: with OLLAMA_MODELS + NTFS Junction so every model keeps running seamlessly.',
    },
  },
  {
    match: (n) => n.includes('lm-studio') || n.includes('lmstudio'),
    info: {
      creator: 'LM Studio Local AI',
      useCase: 'Stores local quantized LLM models, runtime engines, and chat indexes.',
      growthHabit: 'Expands 4–30 GB per downloaded model.',
      verdict: 'relocate_d',
      verdictLabel: 'Move to D: (Keep Models)',
      safeAdvice: 'Relocate to D: instead of deleting so you never wait to re-download models.',
    },
  },
  {
    match: (n, p) => n.includes('miniconda') || n.includes('anaconda') || n.includes('conda'),
    info: {
      creator: 'Conda / Miniconda Python Environment Manager',
      useCase: 'Caches downloaded `.conda`/`.tar.bz2` package archives (PyTorch, CUDA, NumPy, SciPy).',
      growthHabit: 'CUDA + PyTorch packages alone easily bloat `pkgs/` to 5–15 GB on C:.',
      verdict: 'relocate_d',
      verdictLabel: 'Move to D: or Prune',
      safeAdvice: 'Relocate `pkgs/` to D: or sweep unused archives while Python environments are idle.',
    },
  },
  {
    match: (n) => n === 'pip' || n.includes('pip package') || n === 'uv' || n.includes('uv python'),
    info: {
      creator: 'Python pip / Astral uv Package Manager',
      useCase: 'Keeps local wheel copies of every Python library you ever installed (PyTorch, CUDA, OpenCV).',
      growthHabit: 'Quietly grows 2–10 GB after creating a few AI virtual environments.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Clean or Move to D:',
      safeAdvice: '100% safe to sweep or relocate via PIP_CACHE_DIR / UV_CACHE_DIR — existing venvs keep working.',
    },
  },
  {
    match: (n, p) => n.includes('torch') || n.includes('whisper') || p.includes('\\.cache\\torch'),
    info: {
      creator: 'PyTorch / Whisper AI Hub',
      useCase: 'Caches pretrained vision, audio, and neural network weights downloaded automatically by AI scripts.',
      growthHabit: 'Grows 500 MB–8 GB whenever new AI scripts pull pretrained weights.',
      verdict: 'relocate_d',
      verdictLabel: 'Move to D: (Keep Weights)',
      safeAdvice: 'Move to D: via TORCH_HOME + Junction, or clear if you no longer use those scripts.',
    },
  },
  {
    match: (n) => n.includes('npm') || n.includes('pnpm') || n.includes('yarn'),
    info: {
      creator: 'Node.js Package Manager (npm / pnpm / Yarn)',
      useCase: 'Stores downloaded JS package tarballs so repeat `npm install` runs work offline and faster.',
      growthHabit: 'Grows 2–8 GB across web and Electron projects.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Clean or Move to D:',
      safeAdvice: 'npm & Yarn caches are 100% safe to clean or move to D:; for pnpm store, relocate to D: instead of deleting.',
    },
  },
  {
    match: (n) => n.includes('playwright') || n.includes('puppeteer'),
    info: {
      creator: 'Playwright / Puppeteer Browser Automation',
      useCase: 'Downloads full Chromium, Firefox, and WebKit browser binaries for AI/browser automation.',
      growthHabit: 'Each version bump adds 500 MB–1.5 GB and old revisions often stay behind.',
      verdict: 'relocate_d',
      verdictLabel: 'Move to D: (Keep Browsers)',
      safeAdvice: 'Relocate to D: via PLAYWRIGHT_BROWSERS_PATH so automation keeps working off C:.',
    },
  },
  {
    match: (n) => n.includes('electron'),
    info: {
      creator: 'Electron Desktop Packaging Cache',
      useCase: 'Caches downloaded Electron runtime zips and NSIS/signing packaging tools.',
      growthHabit: 'Adds ~150–400 MB per Electron version used in desktop app builds.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Clean or Move to D:',
      safeAdvice: 'Safe to clear; re-downloaded automatically only if you compile Electron apps.',
    },
  },
  {
    match: (n) => n.includes('nuget') || n.includes('gradle') || n.includes('cargo'),
    info: {
      creator: '.NET / Android / Rust Build Toolchain',
      useCase: 'Global dependency cache storing compiled SDK packages and libraries.',
      growthHabit: 'Grows 2–12 GB over multiple .NET, Android, or Rust projects.',
      verdict: 'relocate_d',
      verdictLabel: 'Move to D: or Clean',
      safeAdvice: 'Relocate to D: via env var + Junction, or clear safely (restored automatically on next build).',
    },
  },
  {
    match: (n) => n.includes('adobe'),
    info: {
      creator: 'Adobe Creative Cloud (Premiere / After Effects / Photoshop)',
      useCase: 'Stores conformed video/audio Media Cache Files, peak waveforms, and Creative Cloud app data.',
      growthHabit: 'A single 4K video edit can generate 3–20 GB of Media Cache files on C:.',
      verdict: 'sweep_subcache',
      verdictLabel: 'Sweep Media Cache Only',
      safeAdvice: 'Safe to sweep Media Cache & Peak Files while Adobe apps are closed; never wipe presets/plugins.',
    },
  },
  {
    match: (n) => n.includes('capcut') || n.includes('davinci') || n.includes('blender'),
    info: {
      creator: 'Creative Video / 3D Studio App',
      useCase: 'Stores downloaded effects, proxy renders, timeline thumbnails, and autosave files.',
      growthHabit: 'Grows rapidly (2–15 GB) with every video/3D project you edit.',
      verdict: 'sweep_subcache',
      verdictLabel: 'Sweep Proxy & Cache',
      safeAdvice: 'Clean render/effect caches safely when the editor is closed; keep your project files safe.',
    },
  },
  {
    match: (n) => n.includes('discord') || n.includes('slack') || n.includes('teams') || n.includes('whatsapp') || n.includes('telegram'),
    info: {
      creator: 'Desktop Messaging & Chat App',
      useCase: 'Caches chat images, GIFs, stickers, voice notes, and Electron UI bundles locally.',
      growthHabit: 'Quietly accumulates 500 MB–3 GB of image/video thumbnails over months.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Cache Sweep',
      safeAdvice: 'Safe to sweep Cache/Code Cache/GPUCache; your chats and account login stay intact.',
    },
  },
  {
    match: (n) => n.includes('spotify') || n.includes('notion') || n.includes('figma') || n.includes('obsidian') || n.includes('postman'),
    info: {
      creator: 'Electron / Web Desktop App',
      useCase: 'Stores offline media/design previews, compiled JS bytecode, and GPU shader caches.',
      growthHabit: 'Grows 200 MB–2 GB over daily usage.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Cache Sweep',
      safeAdvice: 'Sweep Cache & GPUCache safely — your playlists, notes, or workspaces are untouched.',
    },
  },
  {
    match: (n) => n === 'programs',
    info: {
      creator: 'Per-User Installed Windows Apps',
      useCase: 'Holds actual installed executables for user-scoped apps (VS Code, Python, Discord, Cursor, etc.).',
      growthHabit: 'Grows whenever you install modern apps that install per-user instead of Program Files.',
      verdict: 'keep_core',
      verdictLabel: 'Protected Installed Apps',
      safeAdvice: 'Never delete directly — uninstall unwanted apps normally through Windows Settings.',
    },
  },
  {
    match: (n) => n === 'packages',
    info: {
      creator: 'Microsoft Store & Windows UWP Apps',
      useCase: 'Sandboxed storage for Windows built-in and Microsoft Store apps (Terminal, Photos, Xbox, etc.).',
      growthHabit: 'Expands with Store app updates and local app caches.',
      verdict: 'keep_core',
      verdictLabel: 'Protected Windows Apps',
      safeAdvice: 'System-managed container; WinMaid keeps this hard-protected from accidental deletion.',
    },
  },
  {
    match: (n) => n === 'microsoft',
    info: {
      creator: 'Microsoft Windows & Office Services',
      useCase: 'Stores Windows Shell caches, OneDrive metadata, Office caches, Edge, and user credentials.',
      growthHabit: 'Grows primarily from Edge cache, Teams, and Explorer thumbnails.',
      verdict: 'keep_core',
      verdictLabel: 'Protected Core — Sweep Caches Only',
      safeAdvice: 'Keep core Microsoft folder protected; sweep only verified caches (Edge, Explorer Thumbnails, WER).',
    },
  },
];

export function resolveAppKnowledge(
  name: string,
  fullPath: string,
  context?: { status?: string; tier?: string; category?: string },
): AppKnowledgeInfo {
  const n = name.toLowerCase();
  const p = fullPath.toLowerCase();

  for (const rule of KNOWLEDGE_RULES) {
    if (rule.match(n, p)) {
      return rule.info;
    }
  }

  if (context?.status === 'ghost' || context?.category === 'ghost_appdata') {
    return {
      creator: `${name} (Unmatched / Possibly Uninstalled)`,
      useCase: 'Leftover AppData folder that no longer matches an installed Windows program.',
      growthHabit: 'Frozen leftover — Windows uninstallers frequently leave AppData folders behind forever.',
      verdict: 'review_ghost',
      verdictLabel: 'Inspect Before Removing',
      safeAdvice: 'Open in Explorer to confirm it does not belong to a portable tool, then clean via Quarantine.',
    };
  }

  if (context?.category === 'electron_cache' || context?.tier === 'safe') {
    return {
      creator: `${name.replace(/\s*App Cache$/i, '')} Desktop App`,
      useCase: 'Disposable Chromium/Electron webview cache, shader cache, and diagnostic logs.',
      growthHabit: 'Rebuilds gradually during regular app usage and version updates.',
      verdict: 'sweep_daily',
      verdictLabel: 'Safe Daily Sweep',
      safeAdvice: '100% safe to sweep; logins, preferences, and user data remain untouched.',
    };
  }

  if (context?.status === 'ai_dev' || context?.tier === 'ai_dev') {
    return {
      creator: `${name} (AI / Developer Tool)`,
      useCase: 'Stores packages, build outputs, model weights, or runtime caches for developer/AI workflows.',
      growthHabit: 'Can grow multiple gigabytes across dependencies and tool updates.',
      verdict: 'relocate_d',
      verdictLabel: 'Inspect or Move to D:',
      safeAdvice: 'Consider relocating to D: via WinMaid Offloader to free C: without losing downloaded assets.',
    };
  }

  return {
    creator: `${name} Application Data`,
    useCase: 'Stores application configuration, local databases, cached assets, and user state.',
    growthHabit: 'Varies by app usage; inspect sub-caches before removing anything.',
    verdict: 'keep_core',
    verdictLabel: 'Keep Core — Inspect Sub-Caches',
    safeAdvice: 'Keep core settings intact; sweep only verified Cache subfolders or lock in Secure List.',
  };
}
