import type { CategoryId, KnowledgeVerdict, SafetyTier, ThemeId } from '../../shared/types';

export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes === 0) return '0 B';
  const sign = bytes < 0 ? '-' : '';
  const abs = Math.abs(bytes);
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(abs) / Math.log(k)));
  const val = abs / Math.pow(k, i);
  const dp = i <= 1 ? 0 : val >= 100 ? 1 : decimals;
  return `${sign}${val.toFixed(dp)} ${sizes[i]}`;
}

export function formatSignedBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || Math.abs(bytes) < 1024) return '0 B';
  return bytes > 0 ? `+${formatBytes(bytes, decimals)}` : formatBytes(bytes, decimals);
}

export function formatRelativeTime(timestampMs: number): string {
  if (!timestampMs) return 'Unknown';
  const diff = Date.now() - timestampMs;
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  const days = Math.floor(diff / 86_400_000);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export function formatDateTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const STUDIO_THEMES: Array<{
  id: ThemeId;
  label: string;
  swatch: string;
  ring: string;
  isDark: boolean;
}> = [
  { id: 'paper', label: 'Paper', swatch: '#F5F1E9', ring: '#C0B7A9', isDark: false },
  { id: 'matcha', label: 'Matcha', swatch: '#ECF2E9', ring: '#ADBDA7', isDark: false },
  { id: 'dark', label: 'Carbon', swatch: '#111318', ring: '#363C4A', isDark: true },
  { id: 'espresso', label: 'Espresso', swatch: '#1B1714', ring: '#4C4037', isDark: true },
];

export const TIER_META: Record<
  SafetyTier,
  { label: string; pillClass: string; dotColor: string; desc: string }
> = {
  safe: {
    label: 'Safe Sweep',
    pillClass: 'wm-pill-safe',
    dotColor: 'var(--safe-fg)',
    desc: 'Auto-regenerated cache — zero user data risk',
  },
  ai_dev: {
    label: 'AI & Dev',
    pillClass: 'wm-pill-accent',
    dotColor: 'var(--accent)',
    desc: 'AI models, wheels & toolchains — clean or offload to D:',
  },
  review: {
    label: 'Review First',
    pillClass: 'wm-pill-warn',
    dotColor: 'var(--warn-fg)',
    desc: 'Orphaned AppData or old installers — inspect before deleting',
  },
  protected: {
    label: 'Protected',
    pillClass: 'wm-pill-danger',
    dotColor: 'var(--danger-fg)',
    desc: 'Locked system or personal folders',
  },
};

export const VERDICT_PILL: Record<KnowledgeVerdict, string> = {
  sweep_daily: 'wm-pill-safe',
  sweep_subcache: 'wm-pill-safe',
  relocate_d: 'wm-pill-accent',
  keep_core: 'wm-pill-danger',
  review_ghost: 'wm-pill-warn',
};

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  windows_temp: 'Windows Temp',
  browser_cache: 'Browser Cache',
  electron_cache: 'Desktop App Cache',
  gpu_shader: 'GPU Shaders',
  ai_ml: 'AI & ML Cache',
  dev_toolchain: 'Dev Toolchain',
  creative_cache: 'Creative Suite',
  ghost_appdata: 'Orphaned AppData',
  downloads_installers: 'Old Installers',
  system_cache: 'System Cache',
};
