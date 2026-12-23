export type MasteryLevel = 'unseen' | 'understood' | 'practiced';

interface MasteryExportV1 {
  schemaVersion: 1;
  exportedAt: string;
  records: Record<string, MasteryLevel>;
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface MasterySummary {
  unseen: number;
  understood: number;
  practiced: number;
}

export type ImportErrorCode =
  | 'payload-too-large'
  | 'invalid-json'
  | 'bad-shape'
  | 'bad-version'
  | 'bad-records'
  | 'bad-level';

export type ImportResult =
  | {
      ok: true;
      records: Record<string, MasteryLevel>;
      importedCount: number;
      ignoredUnknownIds: string[];
    }
  | {
      ok: false;
      records: Record<string, MasteryLevel>;
      importedCount: 0;
      ignoredUnknownIds: [];
      errorCode: ImportErrorCode;
    };

export const STORAGE_KEY = 'dsk_studio_mastery_v1';

export const MAX_IMPORT_BYTES = 1_048_576;

const utf8Encoder = new TextEncoder();

const MASTERY_RANK: Record<MasteryLevel, number> = {
  unseen: 0,
  understood: 1,
  practiced: 2,
};

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMasteryLevel(value: unknown): value is MasteryLevel {
  return value === 'unseen' || value === 'understood' || value === 'practiced';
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

function persistRecords(records: Record<string, MasteryLevel>, storage?: StorageAdapter): void {
  try {
    resolveStorage(storage)?.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Silently degrade to in-memory state in strict file:// or privacy modes.
  }
}

export function loadMastery(
  validTermIds: ReadonlySet<string>,
  storage?: StorageAdapter,
): Record<string, MasteryLevel> {
  try {
    const raw = resolveStorage(storage)?.getItem(STORAGE_KEY);
    if (raw === null || raw === undefined) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return {};
    }
    const result: Record<string, MasteryLevel> = {};
    for (const [termId, value] of Object.entries(parsed)) {
      if (DANGEROUS_KEYS.has(termId) || !validTermIds.has(termId)) {
        continue;
      }
      if (isMasteryLevel(value)) {
        result[termId] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function setTermMastery(
  current: Record<string, MasteryLevel>,
  termId: string,
  level: MasteryLevel,
  storage?: StorageAdapter,
): Record<string, MasteryLevel> {
  if (DANGEROUS_KEYS.has(termId)) {
    return { ...current };
  }
  const next: Record<string, MasteryLevel> = {
    ...current,
    [termId]: level,
  };
  persistRecords(next, storage);
  return next;
}

export function exportMasteryJson(records: Record<string, MasteryLevel>): string {
  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    records: { ...records },
  } satisfies MasteryExportV1;
  return JSON.stringify(payload, null, 2);
}

export function importMasteryJson(
  rawJson: string,
  validTermIds: ReadonlySet<string>,
  mode: 'merge' | 'replace',
  current: Record<string, MasteryLevel>,
  storage?: StorageAdapter,
): ImportResult {
  if (
    rawJson.length > MAX_IMPORT_BYTES ||
    utf8Encoder.encode(rawJson).byteLength > MAX_IMPORT_BYTES
  ) {
    return {
      ok: false,
      records: { ...current },
      importedCount: 0,
      ignoredUnknownIds: [],
      errorCode: 'payload-too-large',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      records: { ...current },
      importedCount: 0,
      ignoredUnknownIds: [],
      errorCode: 'invalid-json',
    };
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      records: { ...current },
      importedCount: 0,
      ignoredUnknownIds: [],
      errorCode: 'bad-shape',
    };
  }

  if (parsed.schemaVersion !== 1) {
    return {
      ok: false,
      records: { ...current },
      importedCount: 0,
      ignoredUnknownIds: [],
      errorCode: 'bad-version',
    };
  }

  if (!isRecord(parsed.records)) {
    return {
      ok: false,
      records: { ...current },
      importedCount: 0,
      ignoredUnknownIds: [],
      errorCode: 'bad-records',
    };
  }

  const ignoredUnknownIds: string[] = [];
  const validEntries: Array<[string, MasteryLevel]> = [];

  for (const [termId, value] of Object.entries(parsed.records)) {
    if (!isMasteryLevel(value)) {
      return {
        ok: false,
        records: { ...current },
        importedCount: 0,
        ignoredUnknownIds: [],
        errorCode: 'bad-level',
      };
    }
    if (DANGEROUS_KEYS.has(termId) || !validTermIds.has(termId)) {
      ignoredUnknownIds.push(termId);
      continue;
    }
    validEntries.push([termId, value]);
  }

  const nextRecords: Record<string, MasteryLevel> = {};
  if (mode === 'merge') {
    for (const [termId, level] of Object.entries(current)) {
      if (validTermIds.has(termId)) {
        nextRecords[termId] = level;
      }
    }
  }

  for (const [termId, incomingLevel] of validEntries) {
    if (mode === 'replace') {
      nextRecords[termId] = incomingLevel;
      continue;
    }
    const existing = nextRecords[termId];
    if (existing === undefined || MASTERY_RANK[incomingLevel] > MASTERY_RANK[existing]) {
      nextRecords[termId] = incomingLevel;
    }
  }

  persistRecords(nextRecords, storage);

  return {
    ok: true,
    records: nextRecords,
    importedCount: validEntries.length,
    ignoredUnknownIds,
  };
}

export function summarizeMastery(
  records: Record<string, MasteryLevel>,
  totalTerms: number,
  validTermIds: ReadonlySet<string>,
): MasterySummary {
  let understood = 0;
  let practiced = 0;

  for (const [termId, level] of Object.entries(records)) {
    if (!validTermIds.has(termId)) {
      continue;
    }
    switch (level) {
      case 'practiced':
        practiced += 1;
        break;
      case 'understood':
        understood += 1;
        break;
      case 'unseen':
        break;
      default: {
        const _exhaustive: never = level;
        return _exhaustive;
      }
    }
  }

  return {
    unseen: Math.max(0, totalTerms - understood - practiced),
    understood,
    practiced,
  };
}
