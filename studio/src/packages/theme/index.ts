import type { StorageAdapter } from '../storage';
import {
  THEME_STORAGE_KEY,
  readStoredTheme,
  writeStoredTheme,
  type ThemeMode,
} from './lib/storage';

export type { StorageAdapter, ThemeMode };
export { THEME_STORAGE_KEY };

export function loadTheme(storage?: StorageAdapter): ThemeMode {
  return readStoredTheme(storage);
}

export function applyTheme(mode: ThemeMode, storage?: StorageAdapter): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = mode;
  }
  writeStoredTheme(mode, storage);
}
