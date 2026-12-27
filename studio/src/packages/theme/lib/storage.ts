import {
  readStorageRaw,
  writeStorageRaw,
  type StorageAdapter,
} from '../../storage';

export type ThemeMode = 'editorial' | 'precision-dark';

export const THEME_STORAGE_KEY = 'dsk_studio_theme_v1';
const DEFAULT_THEME: ThemeMode = 'editorial';

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'editorial' || value === 'precision-dark';
}

export function readStoredTheme(storage?: StorageAdapter): ThemeMode {
  const raw = readStorageRaw(THEME_STORAGE_KEY, storage);
  return isThemeMode(raw) ? raw : DEFAULT_THEME;
}

export function writeStoredTheme(mode: ThemeMode, storage?: StorageAdapter): void {
  writeStorageRaw(THEME_STORAGE_KEY, mode, storage);
}
