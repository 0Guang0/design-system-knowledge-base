import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  exportMasteryJson,
  importMasteryJson,
  loadMastery,
  setTermMastery,
  summarizeMastery,
  type StorageAdapter,
} from '../index';

function createMemoryStorage(): { adapter: StorageAdapter; data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    adapter: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        data.set(key, value);
      },
    },
  };
}

describe('mastery package entrypoint', () => {
  it('loads, sets, persists, and summarizes mastery records', () => {
    const { adapter, data } = createMemoryStorage();
    expect(loadMastery(adapter)).toEqual({});

    let state = setTermMastery({}, 'gestalt', 'understood', adapter);
    state = setTermMastery(state, 'bento', 'practiced', adapter);

    expect(data.has(STORAGE_KEY)).toBe(true);
    expect(loadMastery(adapter)).toEqual({
      gestalt: 'understood',
      bento: 'practiced',
    });
    expect(summarizeMastery(state, 82)).toEqual({
      unseen: 80,
      understood: 1,
      practiced: 1,
    });
  });

  it('silently degrades to in-memory state when storage throws', () => {
    const throwingStorage: StorageAdapter = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(loadMastery(throwingStorage)).toEqual({});
    const next = setTermMastery({}, 'gestalt', 'practiced', throwingStorage);
    expect(next).toEqual({ gestalt: 'practiced' });
  });

  it('roundtrips export -> import and uses highest-rank-wins in merge mode', () => {
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt', 'bento', 'zero-cls']);

    const exported = exportMasteryJson({
      gestalt: 'understood',
      bento: 'practiced',
      'ghost-id': 'understood',
    });

    const current = {
      gestalt: 'practiced' as const,
      'zero-cls': 'understood' as const,
    };

    const result = importMasteryJson(exported, validIds, 'merge', current, adapter);
    expect(result.ok).toBe(true);
    expect(result.importedCount).toBe(2);
    expect(result.ignoredUnknownIds).toEqual(['ghost-id']);
    // gestalt must NOT be downgraded from practiced to understood
    expect(result.records).toEqual({
      gestalt: 'practiced',
      'zero-cls': 'understood',
      bento: 'practiced',
    });
    expect(loadMastery(adapter)).toEqual(result.records);
  });

  it('replaces records completely in replace mode', () => {
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt', 'bento', 'zero-cls']);
    const payload = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-22T00:00:00.000Z',
      records: { bento: 'understood' },
    });

    const current = { gestalt: 'practiced' as const };
    const result = importMasteryJson(payload, validIds, 'replace', current, adapter);
    expect(result.ok).toBe(true);
    expect(result.importedCount).toBe(1);
    expect(result.ignoredUnknownIds).toEqual([]);
    expect(result.records).toEqual({ bento: 'understood' });
    expect(loadMastery(adapter)).toEqual({ bento: 'understood' });
  });

  it('rejects invalid JSON, schemaVersion, or enum without mutating storage', () => {
    const { adapter, data } = createMemoryStorage();
    const validIds = new Set(['gestalt']);
    const initial = setTermMastery({}, 'gestalt', 'practiced', adapter);
    const beforeRaw = data.get(STORAGE_KEY);

    const badJson = importMasteryJson('{not json', validIds, 'merge', initial, adapter);
    expect(badJson.ok).toBe(false);
    expect(badJson.error).toBeDefined();
    expect(badJson.records).toEqual(initial);
    expect(data.get(STORAGE_KEY)).toBe(beforeRaw);

    const badVersion = importMasteryJson(
      JSON.stringify({ schemaVersion: 2, exportedAt: '', records: { gestalt: 'understood' } }),
      validIds,
      'replace',
      initial,
      adapter,
    );
    expect(badVersion.ok).toBe(false);
    expect(badVersion.error).toBeDefined();
    expect(data.get(STORAGE_KEY)).toBe(beforeRaw);

    const badEnum = importMasteryJson(
      JSON.stringify({ schemaVersion: 1, exportedAt: '', records: { gestalt: 'mastered' } }),
      validIds,
      'replace',
      initial,
      adapter,
    );
    expect(badEnum.ok).toBe(false);
    expect(badEnum.error).toBeDefined();
    expect(data.get(STORAGE_KEY)).toBe(beforeRaw);
  });
});
