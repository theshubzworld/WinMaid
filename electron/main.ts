import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { BRAND } from '../shared/brand';
import type {
  CleanMode,
  CleanTarget,
  DuplicateScanOptions,
  HiddenGiantItem,
} from '../shared/types';
import {
  cancelActiveClean,
  cleanDuplicateFiles,
  executeSafeClean,
  purgeQuarantineSession,
  restoreQuarantineSession,
} from './engine/cleaner';
import { getDrivesInfo } from './engine/drives';
import { getUserFolderPresets, scanExactDuplicates } from './engine/duplicates';
import { runHiddenGiantAction } from './engine/hiddenGiants';
import { emptyWindowsRecycleBin, getRecycleBinStats } from './engine/recycleBin';
import {
  getRelocationCandidates,
  relocateFolderToDrive,
  restoreRelocationToOrigin,
} from './engine/relocator';
import {
  refreshBinAndDrivesOnly,
  refreshHiddenGiantsOnly,
  runFullSystemScan,
} from './engine/scanner';
import { loadVaultState, updateProtectionSettings } from './engine/vaultStore';

let mainWindow: BrowserWindow | null = null;

if (process.platform === 'win32') {
  app.setAppUserModelId(BRAND.appId);
  app.commandLine.appendSwitch('log-level', '3');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function resolveIconPath(): string | undefined {
  const candidates = [
    path.join(app.getAppPath(), 'build', 'winmaid-icon.png'),
    path.join(app.getAppPath(), 'public', 'icons', 'winmaid-icon-128.png'),
    path.join(__dirname, '..', '..', 'build', 'winmaid-icon.png'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function createWindow() {
  const isDev = !app.isPackaged && Boolean(process.env.VITE_DEV_SERVER_URL || process.env.NODE_ENV === 'development');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1020,
    minHeight: 680,
    title: BRAND.name,
    backgroundColor: '#080A0F',
    frame: false,
    titleBarStyle: 'hidden',
    show: false,
    icon: resolveIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized', false);
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// =============================================================================
// IPC HANDLERS
// =============================================================================

ipcMain.handle('window:minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('window:toggle-maximize', () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
    return false;
  }
  mainWindow.maximize();
  return true;
});

ipcMain.handle('window:is-maximized', () => {
  return mainWindow?.isMaximized() ?? false;
});

ipcMain.handle('window:close', () => {
  mainWindow?.close();
});

ipcMain.handle('system:drives', async () => {
  return getDrivesInfo();
});

ipcMain.handle('system:recycle-bin', async () => {
  return getRecycleBinStats();
});

ipcMain.handle('system:empty-recycle-bin', async () => {
  return emptyWindowsRecycleBin();
});

ipcMain.handle(
  'system:run-giant-action',
  async (
    _ev,
    payload: { actionType: HiddenGiantItem['actionType']; targetPath?: string },
  ) => {
    return runHiddenGiantAction(payload.actionType, payload.targetPath);
  },
);

ipcMain.handle('system:open-path', async (_ev, targetPath: string) => {
  try {
    const stat = fs.lstatSync(targetPath);
    if (stat.isFile()) {
      shell.showItemInFolder(targetPath);
    } else {
      await shell.openPath(targetPath);
    }
    return true;
  } catch {
    shell.showItemInFolder(targetPath);
    return false;
  }
});

ipcMain.handle('system:pick-folder', async () => {
  if (!mainWindow) return null;
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Select Folder to Scan',
  });
  if (res.canceled || res.filePaths.length === 0) return null;
  return res.filePaths[0];
});

ipcMain.handle('scan:full', async (_ev, options?: { quickRefresh?: boolean }) => {
  return runFullSystemScan((progress) => {
    mainWindow?.webContents.send('scan:progress', progress);
  }, options);
});

ipcMain.handle('scan:refresh-giants', async () => {
  return refreshHiddenGiantsOnly();
});

ipcMain.handle('scan:refresh-bin-drives', async () => {
  return refreshBinAndDrivesOnly();
});

ipcMain.handle(
  'clean:execute',
  async (_ev, payload: { targets: CleanTarget[]; mode: CleanMode }) => {
    return executeSafeClean(payload.targets, payload.mode, (progress) => {
      mainWindow?.webContents.send('clean:progress', progress);
    });
  },
);

ipcMain.handle('clean:cancel', () => {
  cancelActiveClean();
  return true;
});

ipcMain.handle('relocator:candidates', async () => {
  return getRelocationCandidates();
});

ipcMain.handle(
  'relocator:move',
  async (
    _ev,
    payload: {
      name: string;
      sourcePath: string;
      targetDriveLetter: string;
      envVarName?: string;
      alsoSetEnvVar?: boolean;
      owningProcesses?: string[];
    },
  ) => {
    return relocateFolderToDrive(payload, (progress) => {
      mainWindow?.webContents.send('relocate:progress', progress);
    });
  },
);

ipcMain.handle('relocator:restore', async (_ev, relocationId: string) => {
  return restoreRelocationToOrigin(relocationId, (progress) => {
    mainWindow?.webContents.send('relocate:progress', progress);
  });
});

ipcMain.handle('duplicates:presets', async () => {
  return getUserFolderPresets();
});

ipcMain.handle('duplicates:scan', async (_ev, options: DuplicateScanOptions) => {
  return scanExactDuplicates(options, (progress) => {
    mainWindow?.webContents.send('duplicates:progress', progress);
  });
});

ipcMain.handle(
  'duplicates:clean',
  async (_ev, payload: { filePaths: string[]; mode: CleanMode }) => {
    return cleanDuplicateFiles(payload.filePaths, payload.mode, (progress) => {
      mainWindow?.webContents.send('clean:progress', progress);
    });
  },
);

ipcMain.handle('vault:state', async () => {
  return loadVaultState();
});

ipcMain.handle('vault:restore-session', async (_ev, sessionId: string) => {
  return restoreQuarantineSession(sessionId);
});

ipcMain.handle('vault:purge-session', async (_ev, sessionId: string) => {
  await purgeQuarantineSession(sessionId);
  return loadVaultState();
});

ipcMain.handle(
  'vault:update-protection',
  async (
    _ev,
    patch: { protectPersonalFolders?: boolean; protectedPaths?: string[] },
  ) => {
    return updateProtectionSettings(patch);
  },
);
