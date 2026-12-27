import { DANGEROUS_KEYS, isRecord } from './adapter';

export const WORKBENCH_PAGE_ID = 'design-system-workbench' as const;
export const MAX_BACKUP_BYTES = 1_048_576;

export type BackupMasteryLevel = 'unseen' | 'understood' | 'practiced';
export type BackupCheckItemStatus = 'todo' | 'pass' | 'na';
export type BackupChecklistWarzone = 'all' | 'web' | 'world' | 'film' | 'deck' | 'game';

export interface BackupChecklistState {
  projectName: string;
  warzone: BackupChecklistWarzone;
  items: Record<string, BackupCheckItemStatus>;
}

export interface WorkbenchSnapshot {
  mastery: Record<string, BackupMasteryLevel>;
  critiqueSolvedIds: string[];
  checklist: BackupChecklistState;
}

export interface WorkbenchBackupV2 {
  schemaVersion: 2;
  pageId: typeof WORKBENCH_PAGE_ID;
  exportedAt: string;
  mastery: Record<string, BackupMasteryLevel>;
  critiqueSolvedIds: string[];
  checklist: BackupChecklistState;
}

export type BackupImportMode = 'merge' | 'replace';

export type BackupErrorCode =
  | 'payload-too-large'
  | 'invalid-json'
  | 'bad-shape'
  | 'bad-version'
  | 'bad-page-id'
  | 'bad-records'
  | 'bad-level'
  | 'bad-critique'
  | 'bad-checklist';

export interface BackupImportOptions {
  validTermIds: ReadonlySet<string>;
  validCritiqueIds?: ReadonlySet<string>;
  validChecklistItemIds?: ReadonlySet<string>;
  mode: BackupImportMode;
  current: WorkbenchSnapshot;
}

export type WorkbenchBackupImportResult =
  | {
      ok: true;
      sourceVersion: 1 | 2;
      snapshot: WorkbenchSnapshot;
      masteryImportedCount: number;
      critiqueImportedCount: number;
      checklistImportedCount: number;
      ignoredUnknownIds: string[];
    }
  | {
      ok: false;
      errorCode: BackupErrorCode;
      snapshot: WorkbenchSnapshot;
      masteryImportedCount: 0;
      critiqueImportedCount: 0;
      checklistImportedCount: 0;
      ignoredUnknownIds: [];
    };

const utf8Encoder = new TextEncoder();

const MASTERY_RANK: Readonly<Record<BackupMasteryLevel, number>> = {
  unseen: 0,
  understood: 1,
  practiced: 2,
};

const CHECK_STATUS_RANK: Readonly<Record<BackupCheckItemStatus, number>> = {
  todo: 0,
  na: 1,
  pass: 2,
};

const VALID_CHECKLIST_WARZONES: ReadonlySet<string> = new Set<BackupChecklistWarzone>([
  'all',
  'web',
  'world',
  'film',
  'deck',
  'game',
]);

function isMasteryLevel(value: unknown): value is BackupMasteryLevel {
  return value === 'unseen' || value === 'understood' || value === 'practiced';
}

function isCheckItemStatus(value: unknown): value is BackupCheckItemStatus {
  return value === 'todo' || value === 'pass' || value === 'na';
}

function isChecklistWarzone(value: unknown): value is BackupChecklistWarzone {
  return typeof value === 'string' && VALID_CHECKLIST_WARZONES.has(value);
}

function cloneSnapshot(snapshot: WorkbenchSnapshot): WorkbenchSnapshot {
  return {
    mastery: { ...snapshot.mastery },
    critiqueSolvedIds: [...snapshot.critiqueSolvedIds],
    checklist: {
      projectName: snapshot.checklist.projectName,
      warzone: snapshot.checklist.warzone,
      items: { ...snapshot.checklist.items },
    },
  };
}

function fail(
  errorCode: BackupErrorCode,
  current: WorkbenchSnapshot,
): WorkbenchBackupImportResult {
  return {
    ok: false,
    errorCode,
    snapshot: cloneSnapshot(current),
    masteryImportedCount: 0,
    critiqueImportedCount: 0,
    checklistImportedCount: 0,
    ignoredUnknownIds: [],
  };
}

function parseMasteryEntries(
  raw: Record<string, unknown>,
  validTermIds: ReadonlySet<string>,
  ignoredUnknownIds: string[],
): { ok: true; entries: Array<[string, BackupMasteryLevel]> } | { ok: false; errorCode: 'bad-level' } {
  const entries: Array<[string, BackupMasteryLevel]> = [];
  for (const [termId, value] of Object.entries(raw)) {
    if (!isMasteryLevel(value)) {
      return { ok: false, errorCode: 'bad-level' };
    }
    if (DANGEROUS_KEYS.has(termId) || !validTermIds.has(termId)) {
      ignoredUnknownIds.push(termId);
      continue;
    }
    entries.push([termId, value]);
  }
  return { ok: true, entries };
}

function applyMasteryEntries(
  entries: readonly (readonly [string, BackupMasteryLevel])[],
  current: Record<string, BackupMasteryLevel>,
  validTermIds: ReadonlySet<string>,
  mode: BackupImportMode,
): Record<string, BackupMasteryLevel> {
  const next: Record<string, BackupMasteryLevel> = {};
  switch (mode) {
    case 'merge':
      for (const [termId, level] of Object.entries(current)) {
        if (!DANGEROUS_KEYS.has(termId) && validTermIds.has(termId)) {
          next[termId] = level;
        }
      }
      for (const [termId, incomingLevel] of entries) {
        const existing = next[termId];
        if (existing === undefined || MASTERY_RANK[incomingLevel] > MASTERY_RANK[existing]) {
          next[termId] = incomingLevel;
        }
      }
      return next;
    case 'replace':
      for (const [termId, incomingLevel] of entries) {
        next[termId] = incomingLevel;
      }
      return next;
    default: {
      const _exhaustive: never = mode;
      return _exhaustive;
    }
  }
}

function parseCritiqueIds(
  raw: unknown,
  validCritiqueIds: ReadonlySet<string> | undefined,
  ignoredUnknownIds: string[],
): string[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const seen = new Set<string>();
  const validIds: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') {
      return null;
    }
    if (DANGEROUS_KEYS.has(item) || (validCritiqueIds !== undefined && !validCritiqueIds.has(item))) {
      ignoredUnknownIds.push(item);
      continue;
    }
    if (!seen.has(item)) {
      seen.add(item);
      validIds.push(item);
    }
  }
  return validIds;
}

function applyCritiqueIds(
  incomingIds: readonly string[],
  currentIds: readonly string[],
  validCritiqueIds: ReadonlySet<string> | undefined,
  mode: BackupImportMode,
): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];

  const pushUnique = (id: string) => {
    if (DANGEROUS_KEYS.has(id) || seen.has(id)) {
      return;
    }
    if (validCritiqueIds !== undefined && !validCritiqueIds.has(id)) {
      return;
    }
    seen.add(id);
    merged.push(id);
  };

  switch (mode) {
    case 'merge':
      for (const id of currentIds) {
        pushUnique(id);
      }
      for (const id of incomingIds) {
        pushUnique(id);
      }
      return merged;
    case 'replace':
      for (const id of incomingIds) {
        pushUnique(id);
      }
      return merged;
    default: {
      const _exhaustive: never = mode;
      return _exhaustive;
    }
  }
}

function parseChecklist(
  raw: unknown,
  validChecklistItemIds: ReadonlySet<string> | undefined,
  ignoredUnknownIds: string[],
): { state: BackupChecklistState; validEntryCount: number } | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (typeof raw.projectName !== 'string') {
    return null;
  }
  if (!isChecklistWarzone(raw.warzone)) {
    return null;
  }
  if (!isRecord(raw.items)) {
    return null;
  }

  const items: Record<string, BackupCheckItemStatus> = {};
  let validEntryCount = 0;
  for (const [itemId, status] of Object.entries(raw.items)) {
    if (!isCheckItemStatus(status)) {
      return null;
    }
    if (
      DANGEROUS_KEYS.has(itemId) ||
      (validChecklistItemIds !== undefined && !validChecklistItemIds.has(itemId))
    ) {
      ignoredUnknownIds.push(itemId);
      continue;
    }
    items[itemId] = status;
    validEntryCount += 1;
  }

  return {
    state: {
      projectName: raw.projectName,
      warzone: raw.warzone,
      items,
    },
    validEntryCount,
  };
}

function applyChecklist(
  incoming: BackupChecklistState,
  current: BackupChecklistState,
  validChecklistItemIds: ReadonlySet<string> | undefined,
  mode: BackupImportMode,
): BackupChecklistState {
  switch (mode) {
    case 'merge': {
      const items: Record<string, BackupCheckItemStatus> = {};
      for (const [itemId, status] of Object.entries(current.items)) {
        if (DANGEROUS_KEYS.has(itemId)) {
          continue;
        }
        if (validChecklistItemIds !== undefined && !validChecklistItemIds.has(itemId)) {
          continue;
        }
        items[itemId] = status;
      }
      for (const [itemId, incomingStatus] of Object.entries(incoming.items)) {
        const existing = items[itemId];
        if (existing === undefined || CHECK_STATUS_RANK[incomingStatus] > CHECK_STATUS_RANK[existing]) {
          items[itemId] = incomingStatus;
        }
      }
      const projectName =
        current.projectName.trim().length > 0 ? current.projectName : incoming.projectName;
      const warzone = current.warzone === 'all' ? incoming.warzone : current.warzone;
      return { projectName, warzone, items };
    }
    case 'replace':
      return {
        projectName: incoming.projectName,
        warzone: incoming.warzone,
        items: { ...incoming.items },
      };
    default: {
      const _exhaustive: never = mode;
      return _exhaustive;
    }
  }
}

export function exportWorkbenchBackupJson(snapshot: WorkbenchSnapshot): string {
  const payload = {
    schemaVersion: 2,
    pageId: WORKBENCH_PAGE_ID,
    exportedAt: new Date().toISOString(),
    mastery: { ...snapshot.mastery },
    critiqueSolvedIds: [...snapshot.critiqueSolvedIds],
    checklist: {
      projectName: snapshot.checklist.projectName,
      warzone: snapshot.checklist.warzone,
      items: { ...snapshot.checklist.items },
    },
  } satisfies WorkbenchBackupV2;
  return JSON.stringify(payload, null, 2);
}

export function importWorkbenchBackupJson(
  rawJson: string,
  options: BackupImportOptions,
): WorkbenchBackupImportResult {
  const { validTermIds, validCritiqueIds, validChecklistItemIds, mode, current } = options;

  if (
    rawJson.length > MAX_BACKUP_BYTES ||
    utf8Encoder.encode(rawJson).byteLength > MAX_BACKUP_BYTES
  ) {
    return fail('payload-too-large', current);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return fail('invalid-json', current);
  }

  if (!isRecord(parsed)) {
    return fail('bad-shape', current);
  }

  if (parsed.schemaVersion === 1) {
    if (!isRecord(parsed.records)) {
      return fail('bad-records', current);
    }
    const ignoredUnknownIds: string[] = [];
    const masteryParsed = parseMasteryEntries(parsed.records, validTermIds, ignoredUnknownIds);
    if (!masteryParsed.ok) {
      return fail(masteryParsed.errorCode, current);
    }

    const nextMastery = applyMasteryEntries(
      masteryParsed.entries,
      current.mastery,
      validTermIds,
      mode,
    );

    // Legacy v1 backups only carry mastery records; preserve existing critique and checklist state.
    const preserved = cloneSnapshot(current);
    return {
      ok: true,
      sourceVersion: 1,
      snapshot: {
        mastery: nextMastery,
        critiqueSolvedIds: preserved.critiqueSolvedIds,
        checklist: preserved.checklist,
      },
      masteryImportedCount: masteryParsed.entries.length,
      critiqueImportedCount: 0,
      checklistImportedCount: 0,
      ignoredUnknownIds,
    };
  }

  if (parsed.schemaVersion !== 2) {
    return fail('bad-version', current);
  }

  if (parsed.pageId !== WORKBENCH_PAGE_ID) {
    return fail('bad-page-id', current);
  }

  if (!isRecord(parsed.mastery)) {
    return fail('bad-records', current);
  }

  const ignoredUnknownIds: string[] = [];

  const masteryParsed = parseMasteryEntries(parsed.mastery, validTermIds, ignoredUnknownIds);
  if (!masteryParsed.ok) {
    return fail(masteryParsed.errorCode, current);
  }

  const critiqueIds = parseCritiqueIds(
    parsed.critiqueSolvedIds,
    validCritiqueIds,
    ignoredUnknownIds,
  );
  if (critiqueIds === null) {
    return fail('bad-critique', current);
  }

  const checklistParsed = parseChecklist(
    parsed.checklist,
    validChecklistItemIds,
    ignoredUnknownIds,
  );
  if (checklistParsed === null) {
    return fail('bad-checklist', current);
  }

  const nextMastery = applyMasteryEntries(
    masteryParsed.entries,
    current.mastery,
    validTermIds,
    mode,
  );
  const nextCritiqueIds = applyCritiqueIds(
    critiqueIds,
    current.critiqueSolvedIds,
    validCritiqueIds,
    mode,
  );
  const nextChecklist = applyChecklist(
    checklistParsed.state,
    current.checklist,
    validChecklistItemIds,
    mode,
  );

  return {
    ok: true,
    sourceVersion: 2,
    snapshot: {
      mastery: nextMastery,
      critiqueSolvedIds: nextCritiqueIds,
      checklist: nextChecklist,
    },
    masteryImportedCount: masteryParsed.entries.length,
    critiqueImportedCount: critiqueIds.length,
    checklistImportedCount: checklistParsed.validEntryCount,
    ignoredUnknownIds,
  };
}
