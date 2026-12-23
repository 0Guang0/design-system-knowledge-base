import { describe, expect, it } from 'vitest';
import { getTermById } from '../../kb-catalog';
import {
  CRITIQUE_STORAGE_KEY,
  evaluateCritique,
  listCritiqueCases,
  loadSolvedCaseIds,
  markCaseSolved,
  resetCritiqueProgress,
  type CritiqueSceneType,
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

const EXPECTED_SCENE_TYPES: readonly CritiqueSceneType[] = [
  'ui-gestalt-overflow',
  'ui-genre-contrast',
  'ui-hit-cls',
  'prompt-3d-pbr',
  'prompt-post-budget',
  'prompt-offline-cors',
  'prompt-webgpu-zfight',
  'prompt-game-feel',
];

describe('critique-lab package entrypoint', () => {
  it('provides 8 unique cases covering every scene type with valid KB terms', () => {
    const cases = listCritiqueCases();
    expect(cases).toHaveLength(8);

    const ids = new Set(cases.map((c) => c.id));
    expect(ids.size).toBe(8);

    const sceneTypes = new Set(cases.map((c) => c.sceneType));
    expect(sceneTypes).toEqual(new Set(EXPECTED_SCENE_TYPES));

    for (const item of cases) {
      if (item.category === 'bad-ui') {
        expect('badPrompt' in item).toBe(false);
      } else {
        expect(item.badPrompt.length).toBeGreaterThan(0);
      }
      expect(item.metrics.length).toBeGreaterThanOrEqual(2);
      expect(item.metrics.length).toBeLessThanOrEqual(3);
      expect(item.options.length).toBeGreaterThanOrEqual(4);
      expect(item.options.length).toBeLessThanOrEqual(5);

      const optionIds = new Set(item.options.map((o) => o.id));
      expect(optionIds.size).toBe(item.options.length);

      const defects = item.options.filter((o) => o.isDefect);
      const distractors = item.options.filter((o) => !o.isDefect);
      expect(defects.length).toBeGreaterThanOrEqual(2);
      expect(defects.length).toBeLessThanOrEqual(3);
      expect(distractors.length).toBeGreaterThanOrEqual(1);
      expect(distractors.length).toBeLessThanOrEqual(2);

      expect(item.relatedTermIds.length).toBeGreaterThanOrEqual(1);
      for (const termId of item.relatedTermIds) {
        expect(getTermById(termId), `invalid termId "${termId}" in case "${item.id}"`).toBeDefined();
      }
    }
  });

  it('interleaves defects and distractors rather than putting all defects first in every case', () => {
    const cases = listCritiqueCases();
    const allDefectsFirst = (options: readonly { isDefect: boolean }[]): boolean => {
      let seenDistractor = false;
      for (const option of options) {
        if (!option.isDefect) {
          seenDistractor = true;
        } else if (seenDistractor) {
          return false;
        }
      }
      return true;
    };

    expect(cases.every((item) => allDefectsFirst(item.options))).toBe(false);
    expect(cases.some((item) => item.options[0]?.isDefect === false)).toBe(true);
    expect(cases.some((item) => item.options[0]?.isDefect === true)).toBe(true);
  });

  it('scores perfect, partial, false-alarm, and empty selections accurately', () => {
    const item = listCritiqueCases().find((c) => c.id === 'genre-contrast');
    expect(item).toBeDefined();
    if (!item) return;

    const defectIds = item.options.filter((o) => o.isDefect).map((o) => o.id);
    const distractorIds = item.options.filter((o) => !o.isDefect).map((o) => o.id);
    const firstDefect = defectIds[0];
    const firstDistractor = distractorIds[0];
    expect(firstDefect).toBeDefined();
    expect(firstDistractor).toBeDefined();
    if (!firstDefect || !firstDistractor) return;

    // Perfect match
    const perfect = evaluateCritique(item, new Set(defectIds));
    expect(perfect).toEqual({
      perfect: true,
      hits: defectIds,
      missed: [],
      falseAlarms: [],
      score: defectIds.length,
      maxScore: defectIds.length,
    });

    // Missing one defect
    const partial = evaluateCritique(item, new Set([firstDefect]));
    expect(partial.perfect).toBe(false);
    expect(partial.hits).toEqual([firstDefect]);
    expect(partial.missed).toEqual(defectIds.slice(1));
    expect(partial.falseAlarms).toEqual([]);
    expect(partial.score).toBe(1);
    expect(partial.maxScore).toBe(defectIds.length);

    // All defects plus a distractor -> false alarm prevents perfect and deducts 1
    const withFalseAlarm = evaluateCritique(item, new Set([...defectIds, firstDistractor]));
    expect(withFalseAlarm.perfect).toBe(false);
    expect(withFalseAlarm.hits).toEqual(defectIds);
    expect(withFalseAlarm.missed).toEqual([]);
    expect(withFalseAlarm.falseAlarms).toEqual([firstDistractor]);
    expect(withFalseAlarm.score).toBe(defectIds.length - 1);

    // More false alarms than hits -> score clamped to 0
    const moreWrongThanRight = evaluateCritique(
      item,
      new Set([firstDefect, ...distractorIds]),
    );
    expect(distractorIds.length).toBeGreaterThan(1);
    expect(moreWrongThanRight.perfect).toBe(false);
    expect(moreWrongThanRight.hits).toEqual([firstDefect]);
    expect(moreWrongThanRight.falseAlarms).toEqual(distractorIds);
    expect(moreWrongThanRight.score).toBe(0);

    // Only distractors -> score clamped to 0
    const allWrong = evaluateCritique(item, new Set(distractorIds));
    expect(allWrong.perfect).toBe(false);
    expect(allWrong.hits).toEqual([]);
    expect(allWrong.missed).toEqual(defectIds);
    expect(allWrong.falseAlarms).toEqual(distractorIds);
    expect(allWrong.score).toBe(0);

    // Empty + unknown option IDs are ignored safely
    const empty = evaluateCritique(item, new Set(['ghost-option']));
    expect(empty.perfect).toBe(false);
    expect(empty.hits).toEqual([]);
    expect(empty.missed).toEqual(defectIds);
    expect(empty.falseAlarms).toEqual([]);
    expect(empty.score).toBe(0);
  });

  it('persists, filters stale IDs, resets, and degrades gracefully on storage errors', () => {
    const { adapter, data } = createMemoryStorage();
    expect(loadSolvedCaseIds(adapter).size).toBe(0);

    const afterOne = markCaseSolved(new Set(), 'gestalt-overflow', adapter);
    expect([...afterOne]).toEqual(['gestalt-overflow']);

    const afterTwo = markCaseSolved(afterOne, 'game-timestep-feel', adapter);
    expect(loadSolvedCaseIds(adapter)).toEqual(new Set(['gestalt-overflow', 'game-timestep-feel']));

    // Unknown IDs are ignored and return the current set unchanged
    const afterInvalid = markCaseSolved(afterTwo, 'bogus-id', adapter);
    expect(afterInvalid).toBe(afterTwo);
    expect(afterInvalid).toEqual(new Set(['gestalt-overflow', 'game-timestep-feel']));

    // Re-marking an already solved case is idempotent
    const afterIdempotent = markCaseSolved(afterTwo, 'gestalt-overflow', adapter);
    expect(afterIdempotent).toEqual(new Set(['gestalt-overflow', 'game-timestep-feel']));
    expect(loadSolvedCaseIds(adapter)).toEqual(new Set(['gestalt-overflow', 'game-timestep-feel']));

    // Stale IDs, duplicates, dangerous keys, and non-string items in storage are dropped/deduped at the load boundary
    data.set(
      CRITIQUE_STORAGE_KEY,
      JSON.stringify([
        'gestalt-overflow',
        'hit-cls',
        'hit-cls',
        '__proto__',
        'constructor',
        'prototype',
        'stale-id',
        42,
        null,
      ]),
    );
    const loadedClean = loadSolvedCaseIds(adapter);
    expect([...loadedClean]).toEqual(['gestalt-overflow', 'hit-cls']);
    const afterRoundTrip = markCaseSolved(loadedClean, '3d-pbr-api', adapter);
    expect(loadSolvedCaseIds(adapter)).toEqual(
      new Set(['gestalt-overflow', 'hit-cls', '3d-pbr-api']),
    );
    expect(afterRoundTrip).toEqual(new Set(['gestalt-overflow', 'hit-cls', '3d-pbr-api']));

    // Corrupt / non-array JSON returns empty set
    for (const bad of ['{invalid', 'null', '{}', '"str"']) {
      data.set(CRITIQUE_STORAGE_KEY, bad);
      expect(loadSolvedCaseIds(adapter).size).toBe(0);
    }

    // Reset clears persisted state
    const reset = resetCritiqueProgress(adapter);
    expect(reset.size).toBe(0);
    expect(loadSolvedCaseIds(adapter).size).toBe(0);

    // Throwing storage degrades cleanly to in-memory result
    const throwing: StorageAdapter = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(loadSolvedCaseIds(throwing).size).toBe(0);
    expect(markCaseSolved(new Set(), 'hit-cls', throwing)).toEqual(new Set(['hit-cls']));
    expect(resetCritiqueProgress(throwing).size).toBe(0);
  });
});
