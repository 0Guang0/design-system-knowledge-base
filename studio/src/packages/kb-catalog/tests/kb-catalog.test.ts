import { describe, expect, it } from 'vitest';
import {
  getCatalog,
  getDependentTerms,
  getPrerequisiteTerms,
  getReferenceByAnchor,
  getTermById,
  searchTerms,
} from '../index';

describe('kb-catalog package entrypoint', () => {
  it('loads compiled IR stats, deduplicated qa term, and references', () => {
    const catalog = getCatalog();
    expect(catalog.schemaVersion).toBe(1);
    expect(catalog.stats.totalTerms).toBe(catalog.terms.length);
    expect(catalog.terms.length).toBeGreaterThan(0);
    expect(catalog.stats.uniqueLearnAnchors).toBeLessThanOrEqual(catalog.stats.totalTerms);
    expect(catalog.stats.uniqueLearnAnchors).toBeGreaterThan(0);

    const qaTerm = getTermById('qa-state-feedback');
    expect(qaTerm).toBeDefined();
    expect(qaTerm?.domain).toBe('qa');

    // Every resolved prompt usage must expose complete, valid fields across the boundary.
    for (const term of catalog.terms) {
      expect(term.promptUsages.length).toBeGreaterThan(0);
      for (const usage of term.promptUsages) {
        expect(usage.warzoneLabel.length).toBeGreaterThan(0);
        expect(usage.kind === 'base' || usage.kind === 'option').toBe(true);
        expect(usage.body.length).toBeGreaterThan(0);
      }
    }

    const refAnchor = qaTerm?.referenceAnchor ?? 'ref-tokens';
    const ref = getReferenceByAnchor(refAnchor);
    expect(ref).toBeDefined();
    expect(ref?.anchor).toBe(refAnchor);
    expect(getReferenceByAnchor('ref-does-not-exist')).toBeUndefined();
    expect(getTermById('term-does-not-exist')).toBeUndefined();
  });

  it('ranks all 3 blind-test colloquial queries into top 3', () => {
    const cardHits = searchTerms({ query: '卡片粘连' });
    const cardTop3 = cardHits.slice(0, 3).map((hit) => hit.term.id);
    expect(cardTop3).toContain('gestalt');

    const plasticHits = searchTerms({ query: '死黑塑料盒' });
    const plasticTop3 = plasticHits.slice(0, 3).map((hit) => hit.term.id);
    expect(plasticTop3).toContain('pbr-roughness');
    expect(plasticTop3).toContain('ibl-three-point');

    const coyoteHits = searchTerms({ query: '跳过头冤死' });
    const coyoteTop3 = coyoteHits.slice(0, 3).map((hit) => hit.term.id);
    expect(coyoteTop3).toContain('game-coyote-buffering');
  });

  it('ranks ratio and paired single-letter queries accurately', () => {
    const ratioHits = searchTerms({ query: '4.5:1' });
    expect(ratioHits[0]?.term.id).toBe('tokens-wcag-states');

    const zFightingHits = searchTerms({ query: 'z fighting' });
    expect(zFightingHits[0]?.term.id).toBe('z-fighting');
  });

  it('supports domain, warzone, onlyWithDemo, and allowedIds filters', () => {
    const visualOnly = searchTerms({ query: '', domain: 'visual' });
    expect(visualOnly.length).toBeGreaterThan(0);
    expect(visualOnly.every((hit) => hit.term.domain === 'visual')).toBe(true);

    const gameWarzone = searchTerms({ query: '', warzone: 'game' });
    expect(gameWarzone.length).toBeGreaterThan(0);
    expect(
      gameWarzone.every(
        (hit) =>
          hit.term.guideWarzones.includes('game') ||
          hit.term.promptUsages.some((usage) => usage.warzoneId === 'game'),
      ),
    ).toBe(true);

    const demoTermIds = new Set(['gestalt', 'zero-cls']);
    const demoOnly = searchTerms({ query: '', onlyWithDemo: true, demoTermIds });
    expect(demoOnly.map((hit) => hit.term.id).sort()).toEqual(['gestalt', 'zero-cls']);

    const allowedIds = new Set(['gestalt', 'pbr-roughness']);
    const restricted = searchTerms({ query: '', allowedIds });
    expect(restricted.map((hit) => hit.term.id).sort()).toEqual(['gestalt', 'pbr-roughness']);

    const emptyAllowed = searchTerms({ query: '卡片粘连', allowedIds: new Set() });
    expect(emptyAllowed).toEqual([]);
  });

  it('resolves prerequisites and reverse dependents', () => {
    const prereqs = getPrerequisiteTerms('gestalt');
    expect(prereqs.map((term) => term.id)).toContain('bento');

    const deps = getDependentTerms('bento');
    expect(deps.map((term) => term.id)).toContain('gestalt');

    expect(getPrerequisiteTerms('missing-id')).toEqual([]);
    expect(getDependentTerms('missing-id')).toEqual([]);
  });
});
