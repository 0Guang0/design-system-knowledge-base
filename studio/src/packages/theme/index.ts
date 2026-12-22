import {
  THEME_STORAGE_KEY,
  readStoredTheme,
  writeStoredTheme,
  type ThemeMode,
  type ThemeStorageReader,
  type ThemeStorageWriter,
} from './lib/storage';

export type { ThemeMode };
export { THEME_STORAGE_KEY };

export function loadTheme(storage?: ThemeStorageReader): ThemeMode {
  return readStoredTheme(storage);
}

export function applyTheme(mode: ThemeMode, storage?: ThemeStorageWriter): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = mode;
  }
  writeStoredTheme(mode, storage);
}
