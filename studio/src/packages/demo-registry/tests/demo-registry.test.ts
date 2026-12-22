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
    expect(demos.length).toBeGreaterThan(0);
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

  it('returns undefined for uncovered terms', () => {
    expect(resolveDemoForTerm('non-existent-term')).toBeUndefined();
  });
});
