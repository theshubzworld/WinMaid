import React, { useCallback, useEffect, useState } from 'react';
import type {
  CleanMode,
  CleanProgressEvent,
  CleanResult,
  CleanTarget,
  DuplicateScanResult,
  FullScanResult,
  NavTab,
  ScanProgressEvent,
  ThemeId,
  VaultState,
} from '../shared/types';
import { AppDataXRayView } from './components/AppDataXRayView';
import { CleanResultModal } from './components/CleanResultModal';
import { DuplicatesView } from './components/DuplicatesView';
import { HiddenGiantsView } from './components/HiddenGiantsView';
import { OverviewView } from './components/OverviewView';
import { RelocatorView } from './components/RelocatorView';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { VaultView } from './components/VaultView';
import { formatBytes } from './lib/format';

const EMPTY_VAULT: VaultState = {
  lifetimeReclaimedBytes: 0,
  quarantineSessions: [],
  history: [],
  activeRelocations: [],
  protection: {
    protectPersonalFolders: true,
    protectedPaths: [],
  },
  snapshots: [],
};

function readInitialTheme(): ThemeId {
  try {
    const saved = localStorage.getItem('winmaid-theme') as ThemeId | null;
    if (saved && ['dark', 'espresso', 'paper', 'matcha'].includes(saved)) return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function App() {
  const [theme, setTheme] = useState<ThemeId>(readInitialTheme);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [cleanMode, setCleanMode] = useState<CleanMode>('smart');
  const [isMaximized, setIsMaximized] = useState(false);

  const [scan, setScan] = useState<FullScanResult | null>(null);
  const [isScanning, setIsScanning] = useState(true);
  const [scanProgress, setScanProgress] = useState<ScanProgressEvent | null>(null);

  const [isCleaning, setIsCleaning] = useState(false);
  const [isEmptyingBin, setIsEmptyingBin] = useState(false);
  const [isRefreshingGiants, setIsRefreshingGiants] = useState(false);
  const [cleanProgress, setCleanProgress] = useState<CleanProgressEvent | null>(null);
  const [cleanModalResult, setCleanModalResult] = useState<CleanResult | null>(null);

  const [duplicateResult, setDuplicateResult] = useState<DuplicateScanResult | null>(null);
  const [vault, setVault] = useState<VaultState>(EMPTY_VAULT);
  const [preselectedRelocate, setPreselectedRelocate] = useState<{
    name: string;
    sourcePath: string;
    envVarName?: string;
  } | null>(null);

  const handleChangeTheme = (next: ThemeId) => {
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('winmaid-theme', next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const refreshVault = useCallback(async () => {
    try {
      const state = await window.cacheVault.vault.getState();
      setVault(state);
    } catch {
      // ignore
    }
  }, []);

  const runScan = useCallback(async (quickRefresh = false) => {
    setIsScanning(true);
    setScanProgress({
      phase: 'drives',
      message: quickRefresh ? 'Refreshing caches & drive space…' : 'Starting full daily inspection…',
      percent: 5,
    });
    try {
      const result = await window.cacheVault.scan.runFull({ quickRefresh });
      setScan(result);
    } finally {
      setIsScanning(false);
      setScanProgress(null);
    }
  }, []);

  const refreshGiantsOnly = useCallback(async () => {
    setIsRefreshingGiants(true);
    try {
      const fresh = await window.cacheVault.scan.refreshGiants();
      setScan((prev) =>
        prev
          ? {
              ...prev,
              drives: fresh.drives,
              hiddenGiants: fresh.hiddenGiants,
              macroMap: fresh.macroMap,
            }
          : prev,
      );
    } finally {
      setIsRefreshingGiants(false);
    }
  }, []);

  useEffect(() => {
    window.cacheVault.window.isMaximized().then(setIsMaximized).catch(() => {});
    const unsubMax = window.cacheVault.window.onMaximizedChange(setIsMaximized);
    const unsubScan = window.cacheVault.scan.onProgress(setScanProgress);
    const unsubClean = window.cacheVault.clean.onProgress(setCleanProgress);

    refreshVault();
    runScan();

    return () => {
      unsubMax();
      unsubScan();
      unsubClean();
    };
  }, [refreshVault, runScan]);

  const executeClean = async (targets: CleanTarget[]) => {
    if (targets.length === 0 || isCleaning) return;
    setIsCleaning(true);
    setCleanProgress({
      currentName: targets[0].name,
      completedCount: 0,
      totalCount: targets.length,
      processedFiles: 0,
      totalFiles: 0,
      reclaimedBytesSoFar: 0,
      skippedLockedSoFar: 0,
      percent: 1,
    });
    try {
      const res = await window.cacheVault.clean.execute(targets, cleanMode);
      setCleanModalResult(res);
      await Promise.all([refreshVault(), runScan(true)]);
    } finally {
      setIsCleaning(false);
      setCleanProgress(null);
    }
  };

  const handleEmptyRecycleBin = async () => {
    if (isEmptyingBin) return;
    setIsEmptyingBin(true);
    try {
      const res = await window.cacheVault.system.emptyRecycleBin();
      setCleanModalResult({
        sessionId: `rb-${Date.now()}`,
        timestamp: Date.now(),
        mode: 'permanent',
        reclaimedBytes: res.reclaimedBytes,
        deletedFiles: res.emptiedItems,
        skippedLockedFiles: res.remaining.itemCount,
        skippedLockedBytes: res.remaining.sizeBytes,
        itemResults: [
          {
            id: 'recycle-bin',
            name: 'Windows Recycle Bin',
            reclaimedBytes: res.reclaimedBytes,
            deletedFiles: res.emptiedItems,
            skippedLockedFiles: res.remaining.itemCount,
            skippedLockedBytes: res.remaining.sizeBytes,
            status: res.remaining.itemCount > 0 ? 'partial' : 'cleaned',
          },
        ],
      });
      const [freshBin] = await Promise.all([
        window.cacheVault.scan.refreshBinAndDrives(),
        refreshVault(),
      ]);
      setScan((prev) =>
        prev
          ? {
              ...prev,
              drives: freshBin.drives,
              recycleBin: freshBin.recycleBin,
              playbook: prev.playbook.filter((p) => p.id !== 'play-recycle-bin'),
            }
          : prev,
      );
    } finally {
      setIsEmptyingBin(false);
    }
  };

  const handleRunSafeClean = () => {
    if (!scan) return;
    const safeTargets: CleanTarget[] = scan.items
      .filter((i) => i.tier === 'safe' && !i.isJunction && i.sizeBytes > 0)
      .map((i) => ({
        id: i.id,
        name: i.name,
        paths: i.paths,
        tier: i.tier,
        fileExtensions: i.fileExtensions,
        minAgeDays: i.minAgeDays,
      }));
    executeClean(safeTargets);
  };

  const handleQuickRelocate = (folder: {
    name: string;
    sourcePath: string;
    envVarName?: string;
  }) => {
    setPreselectedRelocate(folder);
    setActiveTab('relocator');
  };

  const handleToggleProtectPersonal = async () => {
    const next = !vault.protection.protectPersonalFolders;
    const updated = await window.cacheVault.vault.updateProtection({
      protectPersonalFolders: next,
    });
    setVault(updated);
    runScan(true);
  };

  const handleLockSpecificPath = async (targetPath: string) => {
    if (vault.protection.protectedPaths.some((p) => p.toLowerCase() === targetPath.toLowerCase())) {
      return;
    }
    const updated = await window.cacheVault.vault.updateProtection({
      protectedPaths: [...vault.protection.protectedPaths, targetPath],
    });
    setVault(updated);
    runScan(true);
  };

  const handleAddProtectedPath = async () => {
    const picked = await window.cacheVault.system.pickFolder();
    if (!picked) return;
    await handleLockSpecificPath(picked);
  };

  const handleRemoveProtectedPath = async (targetPath: string) => {
    const updated = await window.cacheVault.vault.updateProtection({
      protectedPaths: vault.protection.protectedPaths.filter((p) => p !== targetPath),
    });
    setVault(updated);
    runScan(true);
  };

  const sysDrive = scan?.drives.find((d) => d.isSystem) || scan?.drives[0];
  const activeQuarantineCount = vault.quarantineSessions.filter((s) => !s.restored).length;
  const giantsTotalBytes =
    scan?.hiddenGiants.reduce((sum, g) => sum + (g.actionType === 'info_only' ? 0 : g.sizeBytes), 0) ?? 0;

  return (
    <div className="h-screen w-screen flex flex-col wm-well wm-ink overflow-hidden">
      <TitleBar
        sysDrive={sysDrive}
        theme={theme}
        onChangeTheme={handleChangeTheme}
        isScanning={isScanning}
        isMaximized={isMaximized}
        onRescan={() => runScan(false)}
      />

      {/* Live Sweeping Progress Banner with Stop */}
      {isCleaning && cleanProgress && (
        <div className="px-5 py-2.5 wm-panel border-b wm-border space-y-1.5 shrink-0">
          <div className="flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2 h-2 rounded-full animate-pulse shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              />
              <span className="wm-ink font-semibold truncate">{cleanProgress.currentName}</span>
              <span className="wm-muted tabular-nums shrink-0">
                (Category {Math.min(cleanProgress.completedCount + 1, cleanProgress.totalCount)}/
                {cleanProgress.totalCount}
                {cleanProgress.totalFiles > 0
                  ? ` · ${cleanProgress.processedFiles.toLocaleString()} / ${cleanProgress.totalFiles.toLocaleString()} files`
                  : ''}
                )
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="font-bold tabular-nums" style={{ color: 'var(--safe-fg)' }}>
                +{formatBytes(cleanProgress.reclaimedBytesSoFar, 2)} freed
              </span>
              <span className="wm-muted tabular-nums font-semibold">{cleanProgress.percent}%</span>
              <button
                onClick={() => window.cacheVault.clean.cancel()}
                className="px-2.5 py-0.5 rounded-md wm-pill-danger border text-[11px] font-bold transition cursor-pointer"
              >
                Stop
              </button>
            </div>
          </div>
          <div className="h-1.5 rounded-full wm-track overflow-hidden">
            <div
              className="h-full transition-all duration-150 rounded-full"
              style={{
                width: `${Math.max(2, cleanProgress.percent)}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          cleanMode={cleanMode}
          onChangeCleanMode={setCleanMode}
          safeBytes={scan?.totals.safeBytes ?? 0}
          relocatableBytes={scan?.totals.relocatableBytes ?? 0}
          giantsBytes={giantsTotalBytes}
          duplicateBytes={duplicateResult?.totalReclaimableBytes ?? 0}
          quarantineCount={activeQuarantineCount}
          lifetimeReclaimedBytes={vault.lifetimeReclaimedBytes}
          protectPersonalFolders={vault.protection.protectPersonalFolders}
          onToggleProtectPersonal={handleToggleProtectPersonal}
        />

        <main className="flex-1 min-w-0 overflow-y-auto">
          {activeTab === 'overview' && (
            <OverviewView
              scan={scan}
              isScanning={isScanning}
              scanProgress={scanProgress}
              isCleaning={isCleaning}
              isEmptyingBin={isEmptyingBin}
              cleanMode={cleanMode}
              onRunSafeClean={handleRunSafeClean}
              onExecuteClean={executeClean}
              onQuickRelocate={handleQuickRelocate}
              onEmptyRecycleBin={handleEmptyRecycleBin}
              onNavigate={setActiveTab}
              onRescan={() => runScan(false)}
            />
          )}

          {activeTab === 'appdata' && (
            <AppDataXRayView
              scan={scan}
              cleanMode={cleanMode}
              isCleaning={isCleaning}
              protectedPaths={vault.protection.protectedPaths}
              onLockPath={handleLockSpecificPath}
              onExecuteClean={executeClean}
              onQuickRelocate={handleQuickRelocate}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'relocator' && (
            <RelocatorView
              drives={scan?.drives ?? []}
              appDataFolders={scan?.appDataFolders ?? []}
              activeRelocations={vault.activeRelocations}
              preselectedTarget={preselectedRelocate}
              onClearPreselected={() => setPreselectedRelocate(null)}
              onRelocationChanged={() => {
                refreshVault();
                runScan(true);
              }}
            />
          )}

          {activeTab === 'giants' && (
            <HiddenGiantsView
              giants={scan?.hiddenGiants ?? []}
              macroMap={scan?.macroMap ?? []}
              isRefreshing={isRefreshingGiants}
              onRefreshGiants={refreshGiantsOnly}
            />
          )}

          {activeTab === 'duplicates' && (
            <DuplicatesView
              cleanMode={cleanMode}
              protectPersonalFolders={vault.protection.protectPersonalFolders}
              result={duplicateResult}
              onScanComplete={setDuplicateResult}
              onCleaned={(res) => {
                setCleanModalResult(res);
                refreshVault();
                runScan(true);
              }}
            />
          )}

          {activeTab === 'vault' && (
            <VaultView
              vault={vault}
              onRefreshVault={refreshVault}
              onToggleProtectPersonal={handleToggleProtectPersonal}
              onAddProtectedPath={handleAddProtectedPath}
              onRemoveProtectedPath={handleRemoveProtectedPath}
            />
          )}
        </main>
      </div>

      <CleanResultModal result={cleanModalResult} onClose={() => setCleanModalResult(null)} />
    </div>
  );
}

export default App;
