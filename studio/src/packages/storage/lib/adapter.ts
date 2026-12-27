export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DANGEROUS_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function resolveStorage(storage?: StorageAdapter): StorageAdapter | undefined {
  if (storage) {
    return storage;
  }
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}

export function readStorageRaw(key: string, storage?: StorageAdapter): string | null {
  try {
    const raw = resolveStorage(storage)?.getItem(key);
    return typeof raw === 'string' ? raw : null;
  } catch {
    return null;
  }
}

export function writeStorageRaw(key: string, value: string, storage?: StorageAdapter): boolean {
  try {
    const adapter = resolveStorage(storage);
    if (!adapter) {
      return false;
    }
    adapter.setItem(key, value);
    return true;
  } catch {
    // Silently degrade to in-memory state in strict file:// or privacy modes.
    return false;
  }
}
