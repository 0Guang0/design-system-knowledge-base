export type { StorageAdapter } from './lib/adapter';
export {
  DANGEROUS_KEYS,
  isRecord,
  readStorageRaw,
  resolveStorage,
  writeStorageRaw,
} from './lib/adapter';
export type {
  BackupCheckItemStatus,
  BackupChecklistState,
  BackupChecklistWarzone,
  BackupErrorCode,
  BackupImportMode,
  BackupImportOptions,
  BackupMasteryLevel,
  WorkbenchBackupImportResult,
  WorkbenchBackupV2,
  WorkbenchSnapshot,
} from './lib/backup';
export {
  MAX_BACKUP_BYTES,
  WORKBENCH_PAGE_ID,
  exportWorkbenchBackupJson,
  importWorkbenchBackupJson,
} from './lib/backup';
