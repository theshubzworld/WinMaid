/// <reference types="vite/client" />
import type { CacheVaultApi } from '../electron/preload';

declare global {
  interface Window {
    cacheVault: CacheVaultApi;
  }
}
