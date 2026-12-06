import { contextBridge, ipcRenderer } from 'electron';
import type {
  ActiveRelocation,
  CleanMode,
  CleanProgressEvent,
  CleanResult,
  CleanTarget,
  DriveInfo,
  DuplicateProgressEvent,
  DuplicateScanOptions,
  DuplicateScanResult,
  FullScanResult,
  HiddenGiantItem,
  MacroSegment,
  ProtectionSettings,
  RecycleBinStats,
  RelocateProgressEvent,
  RelocationCandidate,
  ScanProgressEvent,
  UserFolderPreset,
  VaultState,
} from '../shared/types';

export interface CacheVaultApi {
  window: {
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<boolean>;
    isMaximized: () => Promise<boolean>;
    close: () => Promise<void>;
    onMaximizedChange: (cb: (isMax: boolean) => void) => () => void;
  };
  system: {
    getDrives: () => Promise<DriveInfo[]>;
    getRecycleBin: () => Promise<RecycleBinStats>;
    emptyRecycleBin: () => Promise<{
      reclaimedBytes: number;
      emptiedItems: number;
      remaining: RecycleBinStats;
    }>;
    runGiantAction: (
      actionType: HiddenGiantItem['actionType'],
      targetPath?: string,
    ) => Promise<{ launched: boolean; message: string }>;
    openPath: (targetPath: string) => Promise<boolean>;
    pickFolder: () => Promise<string | null>;
  };
  scan: {
    runFull: (options?: { quickRefresh?: boolean }) => Promise<FullScanResult>;
    refreshGiants: () => Promise<{
      drives: DriveInfo[];
      hiddenGiants: HiddenGiantItem[];
      macroMap: MacroSegment[];
    }>;
    refreshBinAndDrives: () => Promise<{
      drives: DriveInfo[];
      recycleBin: RecycleBinStats;
    }>;
    onProgress: (cb: (ev: ScanProgressEvent) => void) => () => void;
  };
  clean: {
    execute: (targets: CleanTarget[], mode: CleanMode) => Promise<CleanResult>;
    cancel: () => Promise<boolean>;
    onProgress: (cb: (ev: CleanProgressEvent) => void) => () => void;
  };
  relocator: {
    getCandidates: () => Promise<RelocationCandidate[]>;
    move: (payload: {
      name: string;
      sourcePath: string;
      targetDriveLetter: string;
      envVarName?: string;
      alsoSetEnvVar?: boolean;
      owningProcesses?: string[];
    }) => Promise<ActiveRelocation>;
    restore: (relocationId: string) => Promise<void>;
    onProgress: (cb: (ev: RelocateProgressEvent) => void) => () => void;
  };
  duplicates: {
    getPresets: () => Promise<UserFolderPreset[]>;
    scan: (options: DuplicateScanOptions) => Promise<DuplicateScanResult>;
    clean: (filePaths: string[], mode: CleanMode) => Promise<CleanResult>;
    onProgress: (cb: (ev: DuplicateProgressEvent) => void) => () => void;
  };
  vault: {
    getState: () => Promise<VaultState>;
    restoreSession: (
      sessionId: string,
    ) => Promise<{ restoredFiles: number; failedFiles: number; restoredBytes: number }>;
    purgeSession: (sessionId: string) => Promise<VaultState>;
    updateProtection: (patch: Partial<ProtectionSettings>) => Promise<VaultState>;
  };
}

function subscribe<T>(channel: string, cb: (ev: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, data: T) => cb(data);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: CacheVaultApi = {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
    isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
    close: () => ipcRenderer.invoke('window:close'),
    onMaximizedChange: (cb) => subscribe<boolean>('window:maximized', cb),
  },
  system: {
    getDrives: () => ipcRenderer.invoke('system:drives'),
    getRecycleBin: () => ipcRenderer.invoke('system:recycle-bin'),
    emptyRecycleBin: () => ipcRenderer.invoke('system:empty-recycle-bin'),
    runGiantAction: (actionType, targetPath) =>
      ipcRenderer.invoke('system:run-giant-action', { actionType, targetPath }),
    openPath: (targetPath) => ipcRenderer.invoke('system:open-path', targetPath),
    pickFolder: () => ipcRenderer.invoke('system:pick-folder'),
  },
  scan: {
    runFull: (options) => ipcRenderer.invoke('scan:full', options),
    refreshGiants: () => ipcRenderer.invoke('scan:refresh-giants'),
    refreshBinAndDrives: () => ipcRenderer.invoke('scan:refresh-bin-drives'),
    onProgress: (cb) => subscribe<ScanProgressEvent>('scan:progress', cb),
  },
  clean: {
    execute: (targets, mode) => ipcRenderer.invoke('clean:execute', { targets, mode }),
    cancel: () => ipcRenderer.invoke('clean:cancel'),
    onProgress: (cb) => subscribe<CleanProgressEvent>('clean:progress', cb),
  },
  relocator: {
    getCandidates: () => ipcRenderer.invoke('relocator:candidates'),
    move: (payload) => ipcRenderer.invoke('relocator:move', payload),
    restore: (relocationId) => ipcRenderer.invoke('relocator:restore', relocationId),
    onProgress: (cb) => subscribe<RelocateProgressEvent>('relocate:progress', cb),
  },
  duplicates: {
    getPresets: () => ipcRenderer.invoke('duplicates:presets'),
    scan: (options) => ipcRenderer.invoke('duplicates:scan', options),
    clean: (filePaths, mode) => ipcRenderer.invoke('duplicates:clean', { filePaths, mode }),
    onProgress: (cb) => subscribe<DuplicateProgressEvent>('duplicates:progress', cb),
  },
  vault: {
    getState: () => ipcRenderer.invoke('vault:state'),
    restoreSession: (sessionId) => ipcRenderer.invoke('vault:restore-session', sessionId),
    purgeSession: (sessionId) => ipcRenderer.invoke('vault:purge-session', sessionId),
    updateProtection: (patch) => ipcRenderer.invoke('vault:update-protection', patch),
  },
};

contextBridge.exposeInMainWorld('cacheVault', api);
