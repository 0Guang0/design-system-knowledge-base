import { describe, expect, it } from 'vitest';
import { getCatalog } from '../../kb-catalog';
import {
  getDemoCoveredTermIds,
  listRegisteredDemos,
  resolveDemoForTerm,
} from '../index';

describe('demo-registry public contract', () => {
  it('registers unique sandboxes covering at least one term per demo', () => {
    const demos = listRegisteredDemos();
    expect(demos.length).toBe(11);
    expect(new Set(demos.map((demo) => demo.demoId)).size).toBe(demos.length);

    const covered = getDemoCoveredTermIds();
    expect(covered.size).toBeGreaterThanOrEqual(demos.length);
  });

  it('ensures every covered term ID exists in kb-catalog', () => {
    const catalogIds = new Set(getCatalog().terms.map((term) => term.id));
    for (const termId of getDemoCoveredTermIds()) {
      expect(catalogIds.has(termId), `missing termId in kb-catalog: ${termId}`).toBe(true);
    }
  });

  it('resolves primary terms with isPrimary=true and no focusAspect', () => {
    const resolved = resolveDemoForTerm('gestalt');
    expect(resolved).toBeDefined();
    expect(resolved?.isPrimary).toBe(true);
    expect(resolved?.registration.demoId).toBe('gestalt-lab');
    expect(resolved?.focusAspect).toBeUndefined();
  });

  it('resolves related terms with isPrimary=false and matching focusAspect', () => {
    const bento = resolveDemoForTerm('bento');
    expect(bento?.isPrimary).toBe(false);
    expect(bento?.registration.demoId).toBe('gestalt-lab');
    expect(bento?.focusAspect).toBe('bento');

    const bevel = resolveDemoForTerm('bevel');
    expect(bevel?.isPrimary).toBe(false);
    expect(bevel?.registration.demoId).toBe('surface-light-lab');
    expect(bevel?.focusAspect).toBe('bevel');

    const hitTarget = resolveDemoForTerm('mobile-a11y');
    expect(hitTarget?.isPrimary).toBe(false);
    expect(hitTarget?.registration.demoId).toBe('wcag-glass-lab');
    expect(hitTarget?.focusAspect).toBe('hit-target');
  });

  it('resolves the three P0 interactive labs and all related aspects', () => {
    const aePrimary = resolveDemoForTerm('auto-exposure-hdr');
    expect(aePrimary?.isPrimary).toBe(true);
    expect(aePrimary?.registration.demoId).toBe('auto-exposure-hdr-lab');
    expect(aePrimary?.focusAspect).toBeUndefined();
    expect(resolveDemoForTerm('light-reflection-probes')?.focusAspect).toBe('probes');
    expect(resolveDemoForTerm('hybrid-bounce-gi')?.focusAspect).toBe('bounce');
    expect(resolveDemoForTerm('delit-weathering')?.focusAspect).toBe('delit');

    const tdPrimary = resolveDemoForTerm('game-time-dilation');
    expect(tdPrimary?.isPrimary).toBe(true);
    expect(tdPrimary?.registration.demoId).toBe('time-dilation-viewmodel-lab');
    expect(tdPrimary?.focusAspect).toBeUndefined();
    expect(resolveDemoForTerm('game-viewmodel-layer')?.focusAspect).toBe('viewmodel');
    expect(resolveDemoForTerm('game-bvh-capsule')?.focusAspect).toBe('bvh');
    expect(resolveDemoForTerm('bodycam-optics')?.focusAspect).toBe('bodycam');

    const deckPrimary = resolveDemoForTerm('deck-spatial-metaphor-scrubber');
    expect(deckPrimary?.isPrimary).toBe(true);
    expect(deckPrimary?.registration.demoId).toBe('split-world-deck-lab');
    expect(deckPrimary?.focusAspect).toBeUndefined();
    expect(resolveDemoForTerm('deck-cinema-branching')?.focusAspect).toBe('cinema');
    expect(resolveDemoForTerm('web-native-scroll-vt')?.focusAspect).toBe('scroll-vt');
  });

  it('returns undefined for uncovered terms', () => {
    expect(resolveDemoForTerm('non-existent-term')).toBeUndefined();
  });
});
