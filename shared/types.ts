export type ThemeId = 'dark' | 'espresso' | 'paper' | 'matcha';

export type SafetyTier = 'safe' | 'ai_dev' | 'review' | 'protected';

export type KnowledgeVerdict =
  | 'sweep_daily'
  | 'sweep_subcache'
  | 'relocate_d'
  | 'keep_core'
  | 'review_ghost';

export interface AppKnowledgeInfo {
  creator: string;
  useCase: string;
  growthHabit: string;
  verdict: KnowledgeVerdict;
  verdictLabel: string;
  safeAdvice: string;
}

export interface DailyGrowingFolder {
  name: string;
  scope: 'Local' | 'LocalLow' | 'Roaming';
  path: string;
  deltaBytes: number;
  currentBytes: number;
  creator: string;
}

export interface DailyDeltaSummary {
  hasPrevious: boolean;
  previousScanAt?: number;
  cDriveFreeDeltaBytes: number;
  appDataDeltaBytes: number;
  avgDailyGrowthBytes: number | null;
  runwayDaysToLow: number | null;
  snapshotHistory: Array<{
    timestamp: number;
    cDriveFreeBytes: number;
    appDataTotalBytes: number;
  }>;
  topGrowingFolders: DailyGrowingFolder[];
}

export interface MacroSegment {
  id: 'appdata' | 'windows' | 'programs' | 'personal' | 'system_files' | 'wsl_docker' | 'other';
  label: string;
  sizeBytes: number;
  percentOfUsed: number;
  colorVar: string;
  description: string;
}

export interface HiddenGiantItem {
  id: string;
  kind: 'hiberfil' | 'winsxs' | 'vhdx' | 'pagefile';
  name: string;
  path: string;
  sizeBytes: number;
  reclaimableHint: string;
  explanation: string;
  tradeoff: string;
  actionType: 'disable_hibernate' | 'enable_hibernate' | 'dism_cleanup' | 'compact_vhdx' | 'info_only';
  actionLabel: string;
  requiresAdmin: boolean;
}

export interface PlaybookStep {
  id: string;
  priority: number;
  title: string;
  detail: string;
  potentialBytes: number;
  riskLabel: 'Zero Risk' | 'Zero Data Loss' | 'Official OS Tool';
  actionKind: 'safe_sweep' | 'empty_bin' | 'nav_relocator' | 'nav_giants' | 'nav_appdata';
  actionLabel: string;
}

export interface ScanSnapshot {
  timestamp: number;
  cDriveFreeBytes: number;
  appDataTotalBytes: number;
  folderSizes: Record<string, number>;
}

export type CategoryId =
  | 'windows_temp'
  | 'browser_cache'
  | 'electron_cache'
  | 'gpu_shader'
  | 'ai_ml'
  | 'dev_toolchain'
  | 'creative_cache'
  | 'ghost_appdata'
  | 'downloads_installers'
  | 'system_cache';

export type CleanMode = 'smart' | 'quarantine' | 'recycle' | 'permanent';

export type NavTab = 'overview' | 'appdata' | 'relocator' | 'giants' | 'duplicates' | 'vault';

export interface DriveInfo {
  letter: string;
  mountPath: string;
  label: string;
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  percentUsed: number;
  isSystem: boolean;
}

export interface ScanItem {
  id: string;
  name: string;
  category: CategoryId;
  tier: SafetyTier;
  path: string;
  paths: string[];
  sizeBytes: number;
  fileCount: number;
  lastModifiedMs: number;
  description: string;
  impact: string;
  owningProcesses: string[];
  isRunning: boolean;
  requiresAdmin: boolean;
  isJunction: boolean;
  junctionTarget?: string;
  relocatable: boolean;
  recommendedAction: 'clean' | 'relocate' | 'review' | 'keep';
  envVarName?: string;
  defaultSelected: boolean;
  /** If true, deletes files matching pattern inside path rather than entire dir */
  fileExtensions?: string[];
  minAgeDays?: number;
  knowledge: AppKnowledgeInfo;
}

export interface AppDataFolderEntry {
  id: string;
  name: string;
  scope: 'Local' | 'LocalLow' | 'Roaming';
  path: string;
  sizeBytes: number;
  fileCount: number;
  lastModifiedMs: number;
  daysSinceModified: number;
  isJunction: boolean;
  junctionTarget?: string;
  status: 'safe_cache' | 'ai_dev' | 'ghost' | 'active_app' | 'system';
  matchedInstalledApp?: string;
  isRunning: boolean;
  relocatable: boolean;
  safeSubCacheBytes: number;
  safeSubCachePaths: string[];
  knowledge: AppKnowledgeInfo;
}

export interface SmartRecommendation {
  id: string;
  severity: 'critical' | 'high' | 'info';
  title: string;
  detail: string;
  potentialBytes: number;
  actionTab: NavTab;
  actionLabel: string;
}

export interface RecycleBinStats {
  sizeBytes: number;
  itemCount: number;
}

export interface FullScanResult {
  scannedAt: number;
  durationMs: number;
  drives: DriveInfo[];
  recycleBin: RecycleBinStats;
  dailyDelta: DailyDeltaSummary;
  macroMap: MacroSegment[];
  hiddenGiants: HiddenGiantItem[];
  playbook: PlaybookStep[];
  items: ScanItem[];
  appDataFolders: AppDataFolderEntry[];
  totals: {
    safeBytes: number;
    aiDevBytes: number;
    reviewBytes: number;
    totalReclaimableBytes: number;
    appDataTotalBytes: number;
    relocatableBytes: number;
    runningAppsCount: number;
  };
  recommendations: SmartRecommendation[];
}

export interface ScanProgressEvent {
  phase: 'drives' | 'rules' | 'electron' | 'appdata' | 'ghosts' | 'done';
  message: string;
  percent: number;
}

export interface CleanTarget {
  id: string;
  name: string;
  paths: string[];
  tier: SafetyTier;
  fileExtensions?: string[];
  minAgeDays?: number;
}

export interface CleanItemResult {
  id: string;
  name: string;
  reclaimedBytes: number;
  deletedFiles: number;
  skippedLockedFiles: number;
  skippedLockedBytes: number;
  status: 'cleaned' | 'partial' | 'skipped' | 'error';
  error?: string;
}

export interface CleanResult {
  sessionId: string;
  timestamp: number;
  mode: CleanMode;
  reclaimedBytes: number;
  deletedFiles: number;
  skippedLockedFiles: number;
  skippedLockedBytes: number;
  quarantinePath?: string;
  cancelled?: boolean;
  itemResults: CleanItemResult[];
}

export interface CleanProgressEvent {
  currentName: string;
  completedCount: number;
  totalCount: number;
  processedFiles: number;
  totalFiles: number;
  reclaimedBytesSoFar: number;
  skippedLockedSoFar: number;
  percent: number;
}

export interface RelocationCandidate {
  id: string;
  name: string;
  sourcePath: string;
  sizeBytes: number;
  fileCount: number;
  category: 'ai_ml' | 'dev_toolchain' | 'creative_cache' | 'appdata_heavy';
  description: string;
  envVarName?: string;
  owningProcesses: string[];
  isRunning: boolean;
  isJunction: boolean;
  junctionTarget?: string;
}

export interface ActiveRelocation {
  id: string;
  name: string;
  sourcePath: string;
  targetPath: string;
  movedBytes: number;
  movedFiles: number;
  relocatedAt: number;
  method: 'junction' | 'junction_and_env';
  envVarName?: string;
  healthy: boolean;
}

export interface RelocateProgressEvent {
  stage: 'preflight' | 'copying' | 'verifying' | 'linking' | 'cleanup' | 'done';
  message: string;
  copiedBytes: number;
  totalBytes: number;
  percent: number;
}

export interface DuplicateScanOptions {
  folders: string[];
  minSizeBytes: number;
}

export interface DuplicateFileEntry {
  path: string;
  name: string;
  dir: string;
  sizeBytes: number;
  modifiedMs: number;
}

export interface DuplicateGroup {
  hash: string;
  sizeBytes: number;
  reclaimableBytes: number;
  extension: string;
  files: DuplicateFileEntry[];
}

export interface DuplicateScanResult {
  scannedAt: number;
  durationMs: number;
  scannedFiles: number;
  skippedSystemPaths: number;
  groups: DuplicateGroup[];
  totalDuplicateFiles: number;
  totalReclaimableBytes: number;
}

export interface DuplicateProgressEvent {
  stage: 'walking' | 'sizing' | 'partial_hash' | 'full_hash' | 'done';
  message: string;
  scannedFiles: number;
  percent: number;
}

export interface QuarantineEntryRecord {
  originalPath: string;
  quarantinedPath: string;
  sizeBytes: number;
}

export interface QuarantineSession {
  sessionId: string;
  timestamp: number;
  label: string;
  totalBytes: number;
  fileCount: number;
  quarantineDir: string;
  restored: boolean;
  entries: QuarantineEntryRecord[];
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  type: 'clean' | 'duplicates' | 'relocate' | 'restore';
  title: string;
  mode?: CleanMode;
  reclaimedBytes: number;
  filesAffected: number;
  skippedLockedFiles: number;
}

export interface ProtectionSettings {
  protectPersonalFolders: boolean;
  protectedPaths: string[];
}

export interface VaultState {
  lifetimeReclaimedBytes: number;
  quarantineSessions: QuarantineSession[];
  history: HistoryEntry[];
  activeRelocations: ActiveRelocation[];
  protection: ProtectionSettings;
  snapshots: ScanSnapshot[];
}

export interface UserFolderPreset {
  id: string;
  label: string;
  path: string;
  exists: boolean;
}
