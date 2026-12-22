import { describe, expect, it } from 'vitest';
import { getCatalog, type TermRecord } from '../../kb-catalog';
import {
  buildSkillGraph,
  getLearningChain,
  getRecommendedNext,
} from '../index';

function makeTerm(id: string, prerequisites: string[] = []): TermRecord {
  return {
    id,
    domain: 'visual',
    domainLabel: 'Visual',
    nickname: id,
    zhName: id,
    enName: id,
    oneLiner: `Summary for ${id}`,
    learnSource: {
      file: 'README.md',
      anchor: id,
      heading: id,
    },
    symptom: '',
    metaphor: '',
    prerequisites,
    guideWarzones: ['web'],
    promptUsages: [],
  };
}

describe('skill-graph package entrypoint', () => {
  it('builds a clean layered DAG from the real catalog', () => {
    const terms = getCatalog().terms;
    const graph = buildSkillGraph(terms);

    expect(graph.nodes.length).toBe(terms.length);
    expect(graph.nodeMap.size).toBe(terms.length);
    expect(graph.brokenCycleEdges).toHaveLength(0);
    expect(graph.connectedCount + graph.standaloneCount).toBe(terms.length);
    expect(graph.tiers.length).toBe(graph.maxTier + 1);

    const flatTierIds = graph.tiers.flat();
    expect(flatTierIds.length).toBe(terms.length);
    expect(new Set(flatTierIds).size).toBe(terms.length);

    for (const edge of graph.edges) {
      const fromNode = graph.nodeMap.get(edge.from);
      const toNode = graph.nodeMap.get(edge.to);
      expect(fromNode).toBeDefined();
      expect(toNode).toBeDefined();
      expect(toNode!.tier).toBeGreaterThan(fromNode!.tier);
    }

    for (const tierIds of graph.tiers) {
      for (let i = 1; i < tierIds.length; i += 1) {
        const prev = graph.nodeMap.get(tierIds[i - 1]!)!;
        const curr = graph.nodeMap.get(tierIds[i]!)!;
        expect(prev.outDegree).toBeGreaterThanOrEqual(curr.outDegree);
        if (prev.outDegree === curr.outDegree) {
          expect(prev.termId < curr.termId).toBe(true);
        }
      }
    }

    // Determinism check
    const rebuilt = buildSkillGraph([...terms].reverse());
    expect(rebuilt.tiers).toEqual(graph.tiers);
    expect(rebuilt.edges).toEqual(graph.edges);
    expect(rebuilt.maxTier).toBe(graph.maxTier);
  });

  it('computes direct and transitive learning chains on real multi-hop terms and handles unknown IDs', () => {
    const graph = buildSkillGraph(getCatalog().terms);

    const unknownChain = getLearningChain(graph, 'non-existent-term-id');
    expect(unknownChain.focusTermId).toBe('non-existent-term-id');
    expect(unknownChain.directPrereqs.size).toBe(0);
    expect(unknownChain.directDependents.size).toBe(0);
    expect(unknownChain.ancestors.size).toBe(0);
    expect(unknownChain.descendants.size).toBe(0);

    // Find a term that sits inside a multi-hop chain (tier >= 2, or with transitive ancestors/descendants)
    const multiHopTerm = graph.nodes.find((node) => node.tier >= 2);
    expect(multiHopTerm).toBeDefined();

    const chain = getLearningChain(graph, multiHopTerm!.termId);
    expect(chain.directPrereqs.size).toBeGreaterThan(0);
    expect(chain.ancestors.size).toBeGreaterThan(chain.directPrereqs.size);
    expect(chain.ancestors.has(multiHopTerm!.termId)).toBe(false);
    expect(chain.descendants.has(multiHopTerm!.termId)).toBe(false);
    for (const p of chain.directPrereqs) {
      expect(chain.ancestors.has(p)).toBe(true);
    }

    // Also verify transitive descendants from a root of that chain
    const rootId = Array.from(chain.ancestors).find(
      (id) => graph.nodeMap.get(id)?.tier === 0,
    );
    expect(rootId).toBeDefined();
    const rootChain = getLearningChain(graph, rootId!);
    expect(rootChain.directPrereqs.size).toBe(0);
    expect(rootChain.ancestors.size).toBe(0);
    expect(rootChain.directDependents.size).toBeGreaterThan(0);
    expect(rootChain.descendants.has(multiHopTerm!.termId)).toBe(true);
    expect(rootChain.descendants.size).toBeGreaterThan(rootChain.directDependents.size);
  });

  it('recommends tier-0 foundations first, unlocks dependents when prereqs are understood, and excludes mastered terms', () => {
    const terms = getCatalog().terms;
    const graph = buildSkillGraph(terms);

    const initial = getRecommendedNext(graph, new Set(), new Set());
    expect(initial.length).toBe(5);
    for (const rec of initial) {
      expect(rec.tier).toBe(0);
      expect(rec.reason).toBe('foundation');
      expect(rec.unlocksCount).toBeGreaterThan(0);
    }

    // Understand all prerequisites of a tier-1+ term
    const dependentNode = graph.nodes.find((node) => node.tier === 1 && !node.isStandalone);
    expect(dependentNode).toBeDefined();
    const depChain = getLearningChain(graph, dependentNode!.termId);

    const understood = new Set<string>(depChain.directPrereqs);
    // Also mark all other tier-0 terms as understood so unlocked tier-1 terms surface as un-understood
    for (const id of graph.tiers[0] ?? []) {
      understood.add(id);
    }

    const afterUnderstood = getRecommendedNext(graph, new Set(), understood, terms.length);
    const unlockedRec = afterUnderstood.find((r) => r.termId === dependentNode!.termId);
    expect(unlockedRec).toBeDefined();
    expect(unlockedRec!.reason).toBe('prereqs-met');
    expect(unlockedRec!.tier).toBe(1);

    // Every un-understood recommendation comes before any understood recommendation
    const firstUnderstoodIdx = afterUnderstood.findIndex((r) => understood.has(r.termId));
    expect(firstUnderstoodIdx).toBeGreaterThan(-1);
    for (let i = firstUnderstoodIdx; i < afterUnderstood.length; i += 1) {
      expect(understood.has(afterUnderstood[i]!.termId)).toBe(true);
    }

    // Mastered terms are always excluded
    const mastered = new Set<string>([dependentNode!.termId, ...initial.map((r) => r.termId)]);
    const afterMastered = getRecommendedNext(graph, mastered, understood, terms.length);
    for (const rec of afterMastered) {
      expect(mastered.has(rec.termId)).toBe(false);
    }
  });

  it('breaks synthetic cycles deterministically and ignores self-loops, unknown prereqs, and duplicates', () => {
    const cyclicTerms: TermRecord[] = [
      makeTerm('a', ['c', 'a', 'ghost']),
      makeTerm('b', ['a', 'a']),
      makeTerm('c', ['b']),
      makeTerm('solo'),
    ];

    const graph = buildSkillGraph(cyclicTerms);

    expect(graph.nodes.length).toBe(4);
    expect(graph.brokenCycleEdges).toHaveLength(1);
    expect(graph.connectedCount).toBe(3);
    expect(graph.standaloneCount).toBe(1);
    expect(graph.edges.length).toBe(2);

    for (const edge of graph.edges) {
      expect(edge.from).not.toBe(edge.to);
      expect(graph.nodeMap.get(edge.to)!.tier).toBeGreaterThan(
        graph.nodeMap.get(edge.from)!.tier,
      );
    }

    // Rebuilding in different input order produces identical broken edges and tiers
    const rebuilt = buildSkillGraph([...cyclicTerms].reverse());
    expect(rebuilt.brokenCycleEdges).toEqual(graph.brokenCycleEdges);
    expect(rebuilt.tiers).toEqual(graph.tiers);
  });

  it('handles empty input and computes longest-path tiers on a diamond DAG', () => {
    const empty = buildSkillGraph([]);
    expect(empty.nodes).toEqual([]);
    expect(empty.edges).toEqual([]);
    expect(empty.tiers).toEqual([]);
    expect(empty.maxTier).toBe(0);
    expect(empty.connectedCount).toBe(0);
    expect(empty.standaloneCount).toBe(0);
    expect(empty.brokenCycleEdges).toEqual([]);
    expect(getRecommendedNext(empty, new Set(), new Set())).toEqual([]);

    // Diamond: A -> B -> C and A -> C => tier(C) must be 2
    const diamond = buildSkillGraph([
      makeTerm('A'),
      makeTerm('B', ['A']),
      makeTerm('C', ['A', 'B']),
    ]);
    expect(diamond.nodeMap.get('A')?.tier).toBe(0);
    expect(diamond.nodeMap.get('B')?.tier).toBe(1);
    expect(diamond.nodeMap.get('C')?.tier).toBe(2);
    expect(diamond.maxTier).toBe(2);
    expect(diamond.tiers).toEqual([['A'], ['B'], ['C']]);

    const chainB = getLearningChain(diamond, 'B');
    expect([...chainB.directPrereqs]).toEqual(['A']);
    expect([...chainB.ancestors]).toEqual(['A']);
    expect([...chainB.directDependents]).toEqual(['C']);
    expect([...chainB.descendants]).toEqual(['C']);

    const chainC = getLearningChain(diamond, 'C');
    expect(new Set(chainC.directPrereqs)).toEqual(new Set(['A', 'B']));
    expect(new Set(chainC.ancestors)).toEqual(new Set(['A', 'B']));
    expect(chainC.directDependents.size).toBe(0);
    expect(chainC.descendants.size).toBe(0);
  });

  it('respects limit <= 0, partial prereqs, and standalone deprioritization in recommendations', () => {
    const terms: TermRecord[] = [
      makeTerm('p1'),
      makeTerm('p2'),
      makeTerm('target', ['p1', 'p2']),
      makeTerm('solo'),
    ];
    const graph = buildSkillGraph(terms);

    expect(getRecommendedNext(graph, new Set(), new Set(), 0)).toEqual([]);
    expect(getRecommendedNext(graph, new Set(), new Set(), -3)).toEqual([]);

    // Initial order: connected tier-0 foundations (p1, p2) before standalone (solo)
    const initial = getRecommendedNext(graph, new Set(), new Set(), 10);
    expect(initial.map((r) => r.termId)).toEqual(['p1', 'p2', 'solo']);

    // Partial prereqs (1 of 2 met) must NOT unlock 'target'
    const partial = getRecommendedNext(graph, new Set(['p1']), new Set(), 10);
    expect(partial.map((r) => r.termId)).toEqual(['p2', 'solo']);

    // Once both p1 and p2 are met, 'target' unlocks and ranks ahead of 'solo'
    const unlocked = getRecommendedNext(graph, new Set(['p1']), new Set(['p2']), 10);
    expect(unlocked.map((r) => r.termId)).toEqual(['target', 'solo', 'p2']);
  });
});
