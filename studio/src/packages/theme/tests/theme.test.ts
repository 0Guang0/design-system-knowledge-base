import { describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, applyTheme, loadTheme } from '../index';

describe('theme package entrypoint', () => {
  it('defaults to editorial when storage is empty or unavailable', () => {
    expect(loadTheme({ getItem: () => null })).toBe('editorial');
    expect(
      loadTheme({
        getItem: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe('editorial');
  });

  it('persists and loads precision-dark via storage adapter', () => {
    const store = new Map<string, string>();
    const adapter = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };

    applyTheme('precision-dark', adapter);
    expect(store.get(THEME_STORAGE_KEY)).toBe('precision-dark');
    expect(loadTheme(adapter)).toBe('precision-dark');
  });
});
