import { resolveStorage, type StorageAdapter } from '../../mastery';
import { CRITIQUE_CASES, type CritiqueCase } from './cases';

export const CRITIQUE_STORAGE_KEY = 'dsk_studio_critique_v1';

export interface CritiqueEvaluation {
  readonly perfect: boolean;
  readonly hits: readonly string[];
  readonly missed: readonly string[];
  readonly falseAlarms: readonly string[];
  readonly score: number;
  readonly maxScore: number;
}

const VALID_CASE_IDS = new Set(CRITIQUE_CASES.map((item) => item.id));

function persistSolvedIds(solvedIds: ReadonlySet<string>, storage?: StorageAdapter): void {
  try {
    resolveStorage(storage)?.setItem(CRITIQUE_STORAGE_KEY, JSON.stringify([...solvedIds]));
  } catch {
    // Silently degrade to in-memory state in strict file:// or privacy modes.
  }
}

export function listCritiqueCases(): readonly CritiqueCase[] {
  return CRITIQUE_CASES;
}

export function evaluateCritique(
  caseItem: CritiqueCase,
  selectedOptionIds: ReadonlySet<string>,
): CritiqueEvaluation {
  const hits: string[] = [];
  const missed: string[] = [];
  const falseAlarms: string[] = [];
  let maxScore = 0;

  for (const option of caseItem.options) {
    const selected = selectedOptionIds.has(option.id);
    if (option.isDefect) {
      maxScore += 1;
      if (selected) {
        hits.push(option.id);
      } else {
        missed.push(option.id);
      }
    } else if (selected) {
      falseAlarms.push(option.id);
    }
  }

  const score = Math.max(0, hits.length - falseAlarms.length);
  const perfect = maxScore > 0 && missed.length === 0 && falseAlarms.length === 0;

  return {
    perfect,
    hits,
    missed,
    falseAlarms,
    score,
    maxScore,
  };
}

export function loadSolvedCaseIds(storage?: StorageAdapter): ReadonlySet<string> {
  try {
    const raw = resolveStorage(storage)?.getItem(CRITIQUE_STORAGE_KEY);
    if (raw === null || raw === undefined) {
      return new Set();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set();
    }
    const solved = new Set<string>();
    for (const item of parsed) {
      if (typeof item === 'string' && VALID_CASE_IDS.has(item)) {
        solved.add(item);
      }
    }
    return solved;
  } catch {
    return new Set();
  }
}

export function markCaseSolved(
  current: ReadonlySet<string>,
  caseId: string,
  storage?: StorageAdapter,
): ReadonlySet<string> {
  const next = new Set<string>();
  for (const id of current) {
    if (VALID_CASE_IDS.has(id)) {
      next.add(id);
    }
  }
  if (!VALID_CASE_IDS.has(caseId)) {
    return next;
  }
  next.add(caseId);
  persistSolvedIds(next, storage);
  return next;
}

export function resetCritiqueProgress(storage?: StorageAdapter): ReadonlySet<string> {
  const empty = new Set<string>();
  persistSolvedIds(empty, storage);
  return empty;
}
