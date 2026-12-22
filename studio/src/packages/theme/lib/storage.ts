export type ThemeMode = 'editorial' | 'precision-dark';

export interface ThemeStorageReader {
  getItem(key: string): string | null;
}

export interface ThemeStorageWriter {
  setItem(key: string, value: string): void;
}

export const THEME_STORAGE_KEY = 'dsk_studio_theme_v1';
export const DEFAULT_THEME: ThemeMode = 'editorial';

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'editorial' || value === 'precision-dark';
}

export function readStoredTheme(storage?: ThemeStorageReader): ThemeMode {
  try {
    const adapter = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    const raw = adapter?.getItem(THEME_STORAGE_KEY);
    return isThemeMode(raw) ? raw : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function writeStoredTheme(mode: ThemeMode, storage?: ThemeStorageWriter): void {
  try {
    const adapter = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    adapter?.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage failures in strict file:// or privacy modes.
  }
}
