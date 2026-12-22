import {
  THEME_STORAGE_KEY,
  readStoredTheme,
  writeStoredTheme,
  type ThemeMode,
  type ThemeStorage,
} from './lib/storage';

export type { ThemeMode, ThemeStorage };
export { THEME_STORAGE_KEY };

export function loadTheme(storage?: ThemeStorage): ThemeMode {
  return readStoredTheme(storage);
}

export function applyTheme(mode: ThemeMode, storage?: ThemeStorage): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = mode;
  }
  writeStoredTheme(mode, storage);
}
