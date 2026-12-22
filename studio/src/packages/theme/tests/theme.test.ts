import { describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, applyTheme, loadTheme, type ThemeStorage } from '../index';

describe('theme package entrypoint', () => {
  it('defaults to editorial when storage is empty, invalid, or unavailable', () => {
    const emptyStorage: ThemeStorage = {
      getItem: () => null,
      setItem: () => {},
    };
    const invalidStorage: ThemeStorage = {
      getItem: () => 'midnight',
      setItem: () => {},
    };
    const throwingStorage: ThemeStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };

    expect(loadTheme(emptyStorage)).toBe('editorial');
    expect(loadTheme(invalidStorage)).toBe('editorial');
    expect(loadTheme(throwingStorage)).toBe('editorial');
  });

  it('persists, applies to document root, and loads precision-dark via storage adapter', () => {
    const store = new Map<string, string>();
    const adapter: ThemeStorage = {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => {
        store.set(key, value);
      },
    };

    const previousDocument = globalThis.document;
    const stubDocument = {
      documentElement: {
        dataset: {} as Record<string, string | undefined>,
      },
    };
    Object.defineProperty(globalThis, 'document', {
      value: stubDocument,
      configurable: true,
      writable: true,
    });

    try {
      applyTheme('precision-dark', adapter);
      expect(stubDocument.documentElement.dataset.theme).toBe('precision-dark');
      expect(store.get(THEME_STORAGE_KEY)).toBe('precision-dark');
      expect(loadTheme(adapter)).toBe('precision-dark');
    } finally {
      Object.defineProperty(globalThis, 'document', {
        value: previousDocument,
        configurable: true,
        writable: true,
      });
    }
  });

  it('swallows setItem errors without throwing', () => {
    const throwingStorage: ThemeStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(() => applyTheme('precision-dark', throwingStorage)).not.toThrow();
  });
});
