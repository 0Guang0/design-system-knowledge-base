import { describe, expect, it } from 'vitest';
import {
  getCatalog,
  getDependentTerms,
  getDocMetaByFile,
  getPrerequisiteTerms,
  getReferenceByAnchor,
  getTermById,
  getTermProvenance,
  parseKBIR,
  searchTerms,
  type WarzoneId,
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
        expect(usage.body.length).toBeGreaterThan(0);
      }
    }

    expect(qaTerm?.referenceAnchor).toBeDefined();
    const refAnchor = qaTerm!.referenceAnchor!;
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

  it('loads all 5 full warzone specs with boundary-clean inline term spans', () => {
    const expectedIds: WarzoneId[] = ['web', 'world', 'film', 'deck', 'game'];
    const catalog = getCatalog();
    expect(catalog.warzones.map((wz) => wz.id)).toEqual(expectedIds);

    for (const id of expectedIds) {
      const wz = catalog.warzones.find((candidate) => candidate.id === id);
      expect(wz).toBeDefined();

      let warzoneSpanCount = 0;

      const verifyNoMidIdentifierSpan = (
        body: string,
        spans: NonNullable<typeof wz>['base'][number]['spans'],
      ) => {
        for (const span of spans) {
          warzoneSpanCount += 1;
          const slice = body.slice(span.start, span.end);
          if (/^[A-Za-z0-9]+$/.test(slice)) {
            const before = span.start > 0 ? body[span.start - 1]! : '';
            const after = span.end < body.length ? body[span.end]! : '';
            expect(/^[A-Za-z0-9]$/.test(before)).toBe(false);
            expect(/^[A-Za-z0-9]$/.test(after)).toBe(false);
          }
        }
      };

      for (const row of wz!.base) {
        verifyNoMidIdentifierSpan(row.body, row.spans);
      }
      for (const group of wz!.groups) {
        for (const opt of group.options) {
          verifyNoMidIdentifierSpan(opt.body, opt.spans);
        }
      }

      expect(warzoneSpanCount).toBeGreaterThan(0);
    }

    // Domain-aware span tie-breaking checks
    const webWz = catalog.warzones.find((candidate) => candidate.id === 'web')!;
    const webSpineSpans = webWz.base.flatMap((row) =>
      row.spans
        .filter((sp) => row.body.slice(sp.start, sp.end) === 'Spine')
        .map((sp) => sp.termId),
    );
    expect(webSpineSpans.length).toBeGreaterThan(0);
    expect(webSpineSpans.every((tid) => tid === 'web-spine')).toBe(true);

    const worldWz = catalog.warzones.find((candidate) => candidate.id === 'world')!;
    const worldRippleSpans = worldWz.groups.flatMap((group) =>
      group.options.flatMap((opt) =>
        opt.spans
          .filter((sp) => opt.body.slice(sp.start, sp.end) === '涟漪')
          .map((sp) => sp.termId),
      ),
    );
    expect(worldRippleSpans.length).toBeGreaterThan(0);
    expect(worldRippleSpans.every((tid) => tid === 'world-water')).toBe(true);
  });

  it('exposes OKF v0.3 document metadata and term provenance', () => {
    const coyoteMeta = getTermProvenance('game-coyote-buffering');
    expect(coyoteMeta?.status).toBe('verified');
    expect(coyoteMeta?.verified?.length).toBeGreaterThan(0);

    const pbrMeta = getTermProvenance('pbr-roughness');
    expect(pbrMeta?.status).toBe('external-inference');
    expect(pbrMeta?.verified).toBeUndefined();

    const ref02Meta = getDocMetaByFile('reference/02-Three.js实时3D与性能规范.md');
    expect(ref02Meta?.status).toBe('external-inference');
    expect(ref02Meta?.staleAfter).toBeDefined();
    expect(ref02Meta?.sources.every((s) => s.resource.startsWith('/'))).toBe(true);
    expect(getDocMetaByFile('missing.md')).toBeUndefined();
    expect(getTermProvenance('missing-id')).toBeUndefined();
  });

  it('fails fast on malformed kb-ir.json payloads', () => {
    expect(() => parseKBIR(null)).toThrow(/schemaVersion/);
    expect(() => parseKBIR({ schemaVersion: 2 })).toThrow(/schemaVersion/);
    expect(() =>
      parseKBIR({
        schemaVersion: 1,
        contentHash: '',
        references: {},
        terms: [],
        warzones: [],
      }),
    ).toThrow(/top-level/);
    expect(() =>
      parseKBIR({
        schemaVersion: 1,
        contentHash: 'abc',
        stats: {
          totalTerms: 2,
          uniqueLearnAnchors: 0,
          withSymptom: 0,
          withHowToUse: 0,
          withDeepDive: 0,
          withReference: 0,
          withPromptUsage: 0,
        },
        domains: [],
        docMeta: {},
        references: {},
        terms: [],
        warzones: [],
      }),
    ).toThrow(/totalTerms/);
    expect(() =>
      parseKBIR({
        schemaVersion: 1,
        contentHash: 'abc',
        stats: {
          totalTerms: 0,
          uniqueLearnAnchors: 0,
          withSymptom: 0,
          withHowToUse: 0,
          withDeepDive: 0,
          withReference: 0,
          withPromptUsage: 0,
        },
        domains: [],
        docMeta: {
          'learn/01.md': { status: 'bogus', evidence: 'rule', sources: [] },
        },
        references: {},
        terms: [],
        warzones: [],
      }),
    ).toThrow(/docMeta/);
  });
});
