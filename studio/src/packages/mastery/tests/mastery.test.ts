import { describe, expect, it } from 'vitest';
import type { StorageAdapter } from '../../storage';
import {
  MAX_IMPORT_BYTES,
  STORAGE_KEY,
  exportMasteryJson,
  importMasteryJson,
  loadMastery,
  setTermMastery,
  summarizeMastery,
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
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt', 'bento']);
    expect(loadMastery(validIds, adapter)).toEqual({});

    let state = setTermMastery({}, 'gestalt', 'understood', adapter);
    state = setTermMastery(state, 'bento', 'practiced', adapter);

    expect(loadMastery(validIds, adapter)).toEqual({
      gestalt: 'understood',
      bento: 'practiced',
    });
    expect(summarizeMastery(state, 82, validIds)).toEqual({
      unseen: 80,
      understood: 1,
      practiced: 1,
    });
  });

  it('silently degrades to in-memory state when storage throws', () => {
    const validIds = new Set(['gestalt']);
    const throwingStorage: StorageAdapter = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(loadMastery(validIds, throwingStorage)).toEqual({});
    const next = setTermMastery({}, 'gestalt', 'practiced', throwingStorage);
    expect(next).toEqual({ gestalt: 'practiced' });
  });

  it('exports valid v1 JSON with ISO timestamp', () => {
    const exported = exportMasteryJson({ gestalt: 'practiced' });
    const parsed = JSON.parse(exported) as {
      schemaVersion: unknown;
      exportedAt: unknown;
      records: unknown;
    };

    expect(parsed.schemaVersion).toBe(1);
    expect(typeof parsed.exportedAt).toBe('string');
    const iso = parsed.exportedAt as string;
    expect(Number.isNaN(Date.parse(iso))).toBe(false);
    expect(new Date(iso).toISOString()).toBe(iso);
    expect(parsed.records).toEqual({ gestalt: 'practiced' });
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
    expect(loadMastery(validIds, adapter)).toEqual(result.records);
  });

  it('replaces records completely and reports ignoredUnknownIds in replace mode', () => {
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt', 'bento', 'zero-cls']);
    const payload = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-22T00:00:00.000Z',
      records: { bento: 'understood', 'unknown-id': 'practiced' },
    });

    const current = { gestalt: 'practiced' as const };
    const result = importMasteryJson(payload, validIds, 'replace', current, adapter);
    expect(result.ok).toBe(true);
    expect(result.importedCount).toBe(1);
    expect(result.ignoredUnknownIds).toEqual(['unknown-id']);
    expect(result.records).toEqual({ bento: 'understood' });
    expect(loadMastery(validIds, adapter)).toEqual({ bento: 'understood' });
  });

  it('rejects oversized payload before parsing', () => {
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt']);
    const initial = setTermMastery({}, 'gestalt', 'practiced', adapter);

    const oversized = 'x'.repeat(MAX_IMPORT_BYTES + 1);
    const result = importMasteryJson(oversized, validIds, 'merge', initial, adapter);
    expect(result).toEqual({
      ok: false,
      errorCode: 'payload-too-large',
      records: initial,
      importedCount: 0,
      ignoredUnknownIds: [],
    });
    expect(loadMastery(validIds, adapter)).toEqual(initial);
  });

  it('rejects multi-byte UTF-8 JSON exceeding 1 MB even when string length is under the limit', () => {
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt']);
    const initial = setTermMastery({}, 'gestalt', 'practiced', adapter);

    // Each CJK char is 1 UTF-16 code unit (length) but 3 UTF-8 bytes.
    const cjkPayload = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '中'.repeat(400_000),
      records: { gestalt: 'understood' },
    });
    expect(cjkPayload.length).toBeLessThanOrEqual(MAX_IMPORT_BYTES);
    expect(new TextEncoder().encode(cjkPayload).byteLength).toBeGreaterThan(MAX_IMPORT_BYTES);

    const result = importMasteryJson(cjkPayload, validIds, 'merge', initial, adapter);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorCode).toBe('payload-too-large');
    }
    expect(result.records).toEqual(initial);
    expect(loadMastery(validIds, adapter)).toEqual(initial);
  });

  it('rejects invalid JSON, schemaVersion, or enum without mutating storage', () => {
    const { adapter } = createMemoryStorage();
    const validIds = new Set(['gestalt']);
    const initial = setTermMastery({}, 'gestalt', 'practiced', adapter);

    const badJson = importMasteryJson('{not json', validIds, 'merge', initial, adapter);
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) {
      expect(badJson.errorCode).toBe('invalid-json');
    }
    expect(badJson.records).toEqual(initial);
    expect(loadMastery(validIds, adapter)).toEqual(initial);

    const badVersion = importMasteryJson(
      JSON.stringify({ schemaVersion: 2, exportedAt: '', records: { gestalt: 'understood' } }),
      validIds,
      'replace',
      initial,
      adapter,
    );
    expect(badVersion.ok).toBe(false);
    if (!badVersion.ok) {
      expect(badVersion.errorCode).toBe('bad-version');
    }
    expect(loadMastery(validIds, adapter)).toEqual(initial);

    const badEnum = importMasteryJson(
      JSON.stringify({ schemaVersion: 1, exportedAt: '', records: { gestalt: 'mastered' } }),
      validIds,
      'replace',
      initial,
      adapter,
    );
    expect(badEnum.ok).toBe(false);
    if (!badEnum.ok) {
      expect(badEnum.errorCode).toBe('bad-level');
    }
    expect(loadMastery(validIds, adapter)).toEqual(initial);
  });

  it('ignores prototype-pollution keys in load, set, and import', () => {
    const { adapter, data } = createMemoryStorage();
    const validIds = new Set(['gestalt']);

    data.set(
      STORAGE_KEY,
      '{"__proto__":"practiced","constructor":"understood","prototype":"practiced","gestalt":"understood"}',
    );
    const loaded = loadMastery(validIds, adapter);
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
      if (!res.ok) {
        expect(res.errorCode).toBe('bad-shape');
      }
      expect(res.records).toEqual(initial);
    }

    for (const raw of [
      '{"schemaVersion":1,"exportedAt":""}',
      '{"schemaVersion":1,"exportedAt":"","records":null}',
      '{"schemaVersion":1,"exportedAt":"","records":[]}',
    ]) {
      const res = importMasteryJson(raw, validIds, 'replace', initial, adapter);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errorCode).toBe('bad-records');
      }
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

  it('drops invalid levels and non-object JSON on load', () => {
    const { adapter, data } = createMemoryStorage();
    const validIds = new Set(['gestalt', 'bento']);

    data.set(STORAGE_KEY, JSON.stringify({ gestalt: 'invalid-level', bento: 'practiced' }));
    expect(loadMastery(validIds, adapter)).toEqual({ bento: 'practiced' });

    for (const raw of ['null', '[]', '"text"', '42']) {
      data.set(STORAGE_KEY, raw);
      expect(loadMastery(validIds, adapter)).toEqual({});
    }
  });

  it('filters stale IDs on load/summarize and clamps unseen at zero', () => {
    const { adapter, data } = createMemoryStorage();
    const validIds = new Set(['gestalt', 'bento']);
    data.set(
      STORAGE_KEY,
      JSON.stringify({ gestalt: 'practiced', 'stale-id': 'understood', bento: 'understood' }),
    );

    expect(loadMastery(validIds, adapter)).toEqual({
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
        validIds,
      ),
    ).toEqual({ unseen: 0, understood: 1, practiced: 1 });
  });
});
