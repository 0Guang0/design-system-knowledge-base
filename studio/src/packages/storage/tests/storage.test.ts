import { describe, expect, it } from 'vitest';
import {
  MAX_BACKUP_BYTES,
  WORKBENCH_PAGE_ID,
  exportWorkbenchBackupJson,
  importWorkbenchBackupJson,
  readStorageRaw,
  resolveStorage,
  writeStorageRaw,
  type StorageAdapter,
  type WorkbenchSnapshot,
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

const VALID_TERMS = new Set(['gestalt', 'bento', 'zero-cls']);
const VALID_CRITIQUE = new Set(['case-1', 'case-2', 'case-3']);
const VALID_CHECKLIST = new Set(['s1-i1', 's1-i2', 's2-i1']);

function makeSnapshot(overrides?: Partial<WorkbenchSnapshot>): WorkbenchSnapshot {
  return {
    mastery: overrides?.mastery ?? {},
    critiqueSolvedIds: overrides?.critiqueSolvedIds ?? [],
    checklist: overrides?.checklist ?? {
      projectName: '',
      warzone: 'all',
      items: {},
    },
  };
}

describe('storage package adapter', () => {
  it('resolves injected adapter and safely reads/writes strings', () => {
    const { adapter } = createMemoryStorage();
    expect(resolveStorage(adapter)).toBe(adapter);
    expect(readStorageRaw('k', adapter)).toBeNull();
    expect(writeStorageRaw('k', 'hello', adapter)).toBe(true);
    expect(readStorageRaw('k', adapter)).toBe('hello');
  });

  it('degrades gracefully when storage throws', () => {
    const throwing: StorageAdapter = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(readStorageRaw('k', throwing)).toBeNull();
    expect(writeStorageRaw('k', 'val', throwing)).toBe(false);
  });
});

describe('storage package WorkbenchBackupV2', () => {
  it('exports v2 JSON with pageId, ISO timestamp, and all 3 state slices', () => {
    const raw = exportWorkbenchBackupJson(
      makeSnapshot({
        mastery: { gestalt: 'practiced' },
        critiqueSolvedIds: ['case-1'],
        checklist: {
          projectName: '演示项目',
          warzone: 'web',
          items: { 's1-i1': 'pass' },
        },
      }),
    );
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.pageId).toBe(WORKBENCH_PAGE_ID);
    expect(typeof parsed.exportedAt).toBe('string');
    expect(Number.isNaN(Date.parse(parsed.exportedAt as string))).toBe(false);
    expect(parsed.mastery).toEqual({ gestalt: 'practiced' });
    expect(parsed.critiqueSolvedIds).toEqual(['case-1']);
    expect(parsed.checklist).toEqual({
      projectName: '演示项目',
      warzone: 'web',
      items: { 's1-i1': 'pass' },
    });
  });

  it('roundtrips v2 export -> import in merge mode (highest-rank-wins)', () => {
    const exported = exportWorkbenchBackupJson(
      makeSnapshot({
        mastery: { gestalt: 'understood', bento: 'practiced', 'ghost-term': 'practiced' },
        critiqueSolvedIds: ['case-2', 'case-2', 'ghost-case'],
        checklist: {
          projectName: '导入项目名',
          warzone: 'game',
          items: { 's1-i1': 'na', 's1-i2': 'pass', 'ghost-item': 'pass' },
        },
      }),
    );

    const current = makeSnapshot({
      mastery: { gestalt: 'practiced', 'zero-cls': 'understood' },
      critiqueSolvedIds: ['case-1'],
      checklist: {
        projectName: '',
        warzone: 'all',
        items: { 's1-i1': 'pass', 's2-i1': 'na' },
      },
    });

    const result = importWorkbenchBackupJson(exported, {
      validTermIds: VALID_TERMS,
      validCritiqueIds: VALID_CRITIQUE,
      validChecklistItemIds: VALID_CHECKLIST,
      mode: 'merge',
      current,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sourceVersion).toBe(2);
    expect(result.masteryImportedCount).toBe(2);
    expect(result.critiqueImportedCount).toBe(1);
    expect(result.checklistImportedCount).toBe(2);
    expect(result.ignoredUnknownIds).toEqual(['ghost-term', 'ghost-case', 'ghost-item']);
    expect(result.snapshot).toEqual({
      mastery: {
        gestalt: 'practiced',
        'zero-cls': 'understood',
        bento: 'practiced',
      },
      critiqueSolvedIds: ['case-1', 'case-2'],
      checklist: {
        projectName: '导入项目名',
        warzone: 'game',
        items: { 's1-i1': 'pass', 's2-i1': 'na', 's1-i2': 'pass' },
      },
    });
  });

  it('replaces all 3 slices cleanly in v2 replace mode', () => {
    const exported = exportWorkbenchBackupJson(
      makeSnapshot({
        mastery: { bento: 'understood' },
        critiqueSolvedIds: ['case-3'],
        checklist: {
          projectName: '新项目',
          warzone: 'deck',
          items: { 's2-i1': 'pass' },
        },
      }),
    );
    const current = makeSnapshot({
      mastery: { gestalt: 'practiced' },
      critiqueSolvedIds: ['case-1'],
      checklist: {
        projectName: '旧项目',
        warzone: 'web',
        items: { 's1-i1': 'pass' },
      },
    });

    const result = importWorkbenchBackupJson(exported, {
      validTermIds: VALID_TERMS,
      validCritiqueIds: VALID_CRITIQUE,
      validChecklistItemIds: VALID_CHECKLIST,
      mode: 'replace',
      current,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.snapshot).toEqual({
      mastery: { bento: 'understood' },
      critiqueSolvedIds: ['case-3'],
      checklist: {
        projectName: '新项目',
        warzone: 'deck',
        items: { 's2-i1': 'pass' },
      },
    });
  });

  it('migrates legacy v1 backup without clobbering existing critique or checklist', () => {
    const legacyV1 = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-22T00:00:00.000Z',
      records: {
        gestalt: 'understood',
        bento: 'practiced',
        'unknown-legacy': 'practiced',
      },
    });

    const current = makeSnapshot({
      mastery: { gestalt: 'practiced', 'zero-cls': 'understood' },
      critiqueSolvedIds: ['case-1', 'case-2'],
      checklist: {
        projectName: '保留项目',
        warzone: 'film',
        items: { 's1-i1': 'pass' },
      },
    });

    const mergeResult = importWorkbenchBackupJson(legacyV1, {
      validTermIds: VALID_TERMS,
      validCritiqueIds: VALID_CRITIQUE,
      validChecklistItemIds: VALID_CHECKLIST,
      mode: 'merge',
      current,
    });
    expect(mergeResult.ok).toBe(true);
    if (!mergeResult.ok) return;
    expect(mergeResult.sourceVersion).toBe(1);
    expect(mergeResult.masteryImportedCount).toBe(2);
    expect(mergeResult.critiqueImportedCount).toBe(0);
    expect(mergeResult.checklistImportedCount).toBe(0);
    expect(mergeResult.ignoredUnknownIds).toEqual(['unknown-legacy']);
    expect(mergeResult.snapshot).toEqual({
      mastery: {
        gestalt: 'practiced',
        'zero-cls': 'understood',
        bento: 'practiced',
      },
      critiqueSolvedIds: ['case-1', 'case-2'],
      checklist: {
        projectName: '保留项目',
        warzone: 'film',
        items: { 's1-i1': 'pass' },
      },
    });

    const replaceResult = importWorkbenchBackupJson(legacyV1, {
      validTermIds: VALID_TERMS,
      validCritiqueIds: VALID_CRITIQUE,
      validChecklistItemIds: VALID_CHECKLIST,
      mode: 'replace',
      current,
    });
    expect(replaceResult.ok).toBe(true);
    if (!replaceResult.ok) return;
    expect(replaceResult.snapshot.mastery).toEqual({
      gestalt: 'understood',
      bento: 'practiced',
    });
    expect(replaceResult.snapshot.critiqueSolvedIds).toEqual(['case-1', 'case-2']);
    expect(replaceResult.snapshot.checklist).toEqual(current.checklist);
  });

  it('rejects malformed, oversized, wrong-pageId, wrong-version, and invalid slice payloads', () => {
    const current = makeSnapshot({
      mastery: { gestalt: 'practiced' },
      critiqueSolvedIds: ['case-1'],
      checklist: { projectName: 'keep', warzone: 'web', items: { 's1-i1': 'pass' } },
    });
    const baseOpts = {
      validTermIds: VALID_TERMS,
      validCritiqueIds: VALID_CRITIQUE,
      validChecklistItemIds: VALID_CHECKLIST,
      mode: 'replace' as const,
      current,
    };

    const cases: Array<[string, string]> = [
      ['x'.repeat(MAX_BACKUP_BYTES + 1), 'payload-too-large'],
      ['{broken', 'invalid-json'],
      ['[]', 'bad-shape'],
      ['{"schemaVersion":3}', 'bad-version'],
      [
        JSON.stringify({
          schemaVersion: 2,
          pageId: 'other-app',
          mastery: {},
          critiqueSolvedIds: [],
          checklist: { projectName: '', warzone: 'all', items: {} },
        }),
        'bad-page-id',
      ],
      [
        JSON.stringify({
          schemaVersion: 2,
          pageId: WORKBENCH_PAGE_ID,
          mastery: null,
          critiqueSolvedIds: [],
          checklist: { projectName: '', warzone: 'all', items: {} },
        }),
        'bad-records',
      ],
      [
        JSON.stringify({
          schemaVersion: 2,
          pageId: WORKBENCH_PAGE_ID,
          mastery: { gestalt: 'legendary' },
          critiqueSolvedIds: [],
          checklist: { projectName: '', warzone: 'all', items: {} },
        }),
        'bad-level',
      ],
      [
        JSON.stringify({
          schemaVersion: 2,
          pageId: WORKBENCH_PAGE_ID,
          mastery: {},
          critiqueSolvedIds: [123],
          checklist: { projectName: '', warzone: 'all', items: {} },
        }),
        'bad-critique',
      ],
      [
        JSON.stringify({
          schemaVersion: 2,
          pageId: WORKBENCH_PAGE_ID,
          mastery: {},
          critiqueSolvedIds: [],
          checklist: { projectName: '', warzone: 'invalid-zone', items: {} },
        }),
        'bad-checklist',
      ],
      [
        JSON.stringify({
          schemaVersion: 2,
          pageId: WORKBENCH_PAGE_ID,
          mastery: {},
          critiqueSolvedIds: [],
          checklist: { projectName: '', warzone: 'all', items: { 's1-i1': 'done' } },
        }),
        'bad-checklist',
      ],
    ];

    for (const [raw, expectedCode] of cases) {
      const res = importWorkbenchBackupJson(raw, baseOpts);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errorCode).toBe(expectedCode);
      }
      expect(res.snapshot).toEqual(current);
    }
  });

  it('ignores prototype-pollution keys across mastery, critique, and checklist', () => {
    const raw =
      '{"schemaVersion":2,"pageId":"design-system-workbench","exportedAt":"","mastery":{"__proto__":"practiced","constructor":"understood","gestalt":"understood"},"critiqueSolvedIds":["__proto__","case-1"],"checklist":{"projectName":"safe","warzone":"all","items":{"__proto__":"pass","prototype":"na","s1-i1":"pass"}}}';

    const res = importWorkbenchBackupJson(raw, {
      validTermIds: VALID_TERMS,
      validCritiqueIds: VALID_CRITIQUE,
      validChecklistItemIds: VALID_CHECKLIST,
      mode: 'merge',
      current: makeSnapshot(),
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(Object.keys(res.snapshot.mastery)).toEqual(['gestalt']);
    expect(res.snapshot.critiqueSolvedIds).toEqual(['case-1']);
    expect(Object.keys(res.snapshot.checklist.items)).toEqual(['s1-i1']);
  });
});
