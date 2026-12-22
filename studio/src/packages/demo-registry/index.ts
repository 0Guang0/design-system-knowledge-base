import { DEMO_REGISTRATIONS } from './lib/registrations';
import type { DemoRegistration } from './types';

export type { DemoProps, DemoRegistration } from './types';

export interface ResolvedDemo {
  registration: DemoRegistration;
  focusAspect?: string;
  isPrimary: boolean;
}

const primaryMap = new Map<string, DemoRegistration>();
const relatedMap = new Map<string, { registration: DemoRegistration; focusAspect: string }>();
const coveredTermIds = new Set<string>();

for (const reg of DEMO_REGISTRATIONS) {
  if (primaryMap.has(reg.primaryTermId)) {
    throw new Error(`Duplicate primaryTermId "${reg.primaryTermId}" in DEMO_REGISTRATIONS.`);
  }
  if (relatedMap.has(reg.primaryTermId)) {
    throw new Error(
      `Term "${reg.primaryTermId}" cannot be both primary and related in DEMO_REGISTRATIONS.`,
    );
  }
  primaryMap.set(reg.primaryTermId, reg);
  coveredTermIds.add(reg.primaryTermId);
  if (reg.relatedAspects) {
    for (const [termId, focusAspect] of Object.entries(reg.relatedAspects)) {
      if (relatedMap.has(termId)) {
        throw new Error(`Duplicate relatedAspects termId "${termId}" in DEMO_REGISTRATIONS.`);
      }
      if (primaryMap.has(termId)) {
        throw new Error(
          `Term "${termId}" cannot be both primary and related in DEMO_REGISTRATIONS.`,
        );
      }
      relatedMap.set(termId, { registration: reg, focusAspect });
      coveredTermIds.add(termId);
    }
  }
}

export function resolveDemoForTerm(termId: string): ResolvedDemo | undefined {
  const primary = primaryMap.get(termId);
  if (primary) {
    return {
      registration: primary,
      isPrimary: true,
    };
  }
  const related = relatedMap.get(termId);
  if (related) {
    return {
      registration: related.registration,
      focusAspect: related.focusAspect,
      isPrimary: false,
    };
  }
  return undefined;
}

export function getDemoCoveredTermIds(): ReadonlySet<string> {
  return coveredTermIds;
}

export function listRegisteredDemos(): readonly DemoRegistration[] {
  return DEMO_REGISTRATIONS;
}
