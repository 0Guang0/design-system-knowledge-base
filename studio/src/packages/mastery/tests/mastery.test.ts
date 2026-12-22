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

  it('guards against DANGEROUS_KEYS in load, set, and import', () => {
    const { adapter, data } = createMemoryStorage();
    const validIds = new Set(['gestalt']);

    data.set(
      STORAGE_KEY,
      '{"__proto__":"practiced","constructor":"understood","prototype":"practiced","gestalt":"understood"}',
    );
    const loaded = loadMastery(adapter);
    expect(Object.keys(loaded)).toEqual(['gestalt']);
    expect(Object.prototype.hasOwnProperty.call(loaded, '__proto__')).toBe(false);

    const afterSetProto = setTermMastery(loaded, '__proto__', 'practiced', adapter);
    const afterSetCtor = setTermMastery(afterSetProto, 'constructor', 'practiced', adapter);
    const afterSetPrototype = setTermMastery(afterSetCtor, 'prototype', 'practiced', adapter);
    expect(Object.keys(afterSetPrototype)).toEqual(['gestalt']);

    const importRes = importMasteryJson(
      '{"schemaVersion":1,"exportedAt":"","records":{"__proto__":"practiced","constructor":"understood","prototype":"practiced","gestalt":"practiced"}}',
      validIds,
      'merge',
      loaded,
      adapter,
    );
    expect(importRes.ok).toBe(true);
    expect(importRes.importedCount).toBe(1);
    expect(importRes.ignoredUnknownIds).toEqual(['__proto__', 'constructor', 'prototype']);
    expect(Object.keys(importRes.records)).toEqual(['gestalt']);
  });

  it('rejects non-object payloads and missing or non-object records', () => {
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt']);
    const initial = { gestalt: 'understood' as const };

    for (const raw of ['null', '[]', '"str"']) {
      const res = importMasteryJson(raw, validIds, 'merge', initial, adapter);
      expect(res.ok).toBe(false);
      expect(res.records).toEqual(initial);
    }

    for (const raw of [
      '{"schemaVersion":1,"exportedAt":""}',
      '{"schemaVersion":1,"exportedAt":"","records":null}',
      '{"schemaVersion":1,"exportedAt":"","records":[]}',
    ]) {
      const res = importMasteryJson(raw, validIds, 'replace', initial, adapter);
      expect(res.ok).toBe(false);
      expect(res.records).toEqual(initial);
    }
  });

  it('preserves existing levels for unseen/absent keys and drops stale current IDs in merge', () => {
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt', 'bento', 'zero-cls']);
    const current = {
      gestalt: 'practiced' as const,
      bento: 'understood' as const,
      'removed-term': 'practiced' as const,
    };
    const payload = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-22T00:00:00.000Z',
      records: { gestalt: 'unseen', 'zero-cls': 'unseen' },
    });

    const res = importMasteryJson(payload, validIds, 'merge', current, adapter);
    expect(res.ok).toBe(true);
    expect(res.importedCount).toBe(2);
    expect(res.records).toEqual({
      gestalt: 'practiced',
      bento: 'understood',
      'zero-cls': 'unseen',
    });
  });

  it('filters stale IDs on load/summarize and clamps unseen at zero', () => {
    const { adapter, data } = createMemoryStorage();
    const validIds = new Set(['gestalt', 'bento']);
    data.set(
      STORAGE_KEY,
      JSON.stringify({ gestalt: 'practiced', 'stale-id': 'understood', bento: 'understood' }),
    );

    expect(loadMastery(adapter, validIds)).toEqual({
      gestalt: 'practiced',
      bento: 'understood',
    });

    expect(
      summarizeMastery(
        { gestalt: 'practiced', 'stale-id': 'understood', bento: 'understood' },
        5,
        validIds,
      ),
    ).toEqual({ unseen: 3, understood: 1, practiced: 1 });

    expect(
      summarizeMastery(
        { gestalt: 'practiced', bento: 'understood', 'extra-id': 'practiced' },
        2,
      ),
    ).toEqual({ unseen: 0, understood: 1, practiced: 2 });
  });
});
