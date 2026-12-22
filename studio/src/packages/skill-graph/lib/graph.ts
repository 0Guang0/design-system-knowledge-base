import type { TermRecord } from '../../kb-catalog';

export interface SkillNode {
  termId: string;
  tier: number; // 0 = no valid prerequisites; otherwise max(prereq.tier) + 1
  inDegree: number;
  outDegree: number;
  isStandalone: boolean; // inDegree === 0 && outDegree === 0
}

export interface SkillEdge {
  from: string; // prerequisite termId
  to: string; // dependent termId
}

export interface SkillGraph {
  nodes: readonly SkillNode[];
  nodeMap: ReadonlyMap<string, SkillNode>;
  edges: readonly SkillEdge[];
  tiers: readonly (readonly string[])[]; // tier index -> termIds sorted by outDegree desc, termId asc
  maxTier: number;
  connectedCount: number;
  standaloneCount: number;
  brokenCycleEdges: readonly SkillEdge[];
}

export interface LearningChain {
  focusTermId: string;
  directPrereqs: ReadonlySet<string>;
  directDependents: ReadonlySet<string>;
  ancestors: ReadonlySet<string>;
  descendants: ReadonlySet<string>;
}

export interface RecommendedTerm {
  termId: string;
  tier: number;
  unlocksCount: number;
  reason: 'foundation' | 'prereqs-met';
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareEdges(a: SkillEdge, b: SkillEdge): number {
  return compareIds(a.from, b.from) || compareIds(a.to, b.to);
}

function getOrCreateSet(map: Map<string, Set<string>>, key: string): Set<string> {
  let set = map.get(key);
  if (!set) {
    set = new Set<string>();
    map.set(key, set);
  }
  return set;
}

function findDeterministicCycleEdge(
  remaining: ReadonlySet<string>,
  outgoing: ReadonlyMap<string, ReadonlySet<string>>,
): SkillEdge | undefined {
  const sortedRemaining = Array.from(remaining).sort(compareIds);
  // 0 = unvisited, 1 = visiting (on stack), 2 = visited
  const state = new Map<string, number>();

  for (const start of sortedRemaining) {
    if ((state.get(start) ?? 0) !== 0) {
      continue;
    }

    const stack: Array<{ node: string; neighbors: string[]; nextIdx: number }> = [
      {
        node: start,
        neighbors: Array.from(outgoing.get(start) ?? [])
          .filter((n) => remaining.has(n))
          .sort(compareIds),
        nextIdx: 0,
      },
    ];
    state.set(start, 1);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      if (!frame) {
        break;
      }

      if (frame.nextIdx >= frame.neighbors.length) {
        state.set(frame.node, 2);
        stack.pop();
        continue;
      }

      const next = frame.neighbors[frame.nextIdx];
      frame.nextIdx += 1;
      if (next === undefined) {
        continue;
      }

      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        return { from: frame.node, to: next };
      }

      if (nextState === 0) {
        state.set(next, 1);
        stack.push({
          node: next,
          neighbors: Array.from(outgoing.get(next) ?? [])
            .filter((n) => remaining.has(n))
            .sort(compareIds),
          nextIdx: 0,
        });
      }
    }
  }

  return undefined;
}

interface Adjacency {
  incoming: Map<string, Set<string>>;
  outgoing: Map<string, Set<string>>;
}

const adjacencyCache = new WeakMap<SkillGraph, Adjacency>();

function buildAdjacency(edges: readonly SkillEdge[]): Adjacency {
  const incoming = new Map<string, Set<string>>();
  const outgoing = new Map<string, Set<string>>();

  for (const edge of edges) {
    getOrCreateSet(outgoing, edge.from).add(edge.to);
    getOrCreateSet(incoming, edge.to).add(edge.from);
  }

  return { incoming, outgoing };
}

function getAdjacency(graph: SkillGraph): Adjacency {
  let cached = adjacencyCache.get(graph);
  if (!cached) {
    cached = buildAdjacency(graph.edges);
    adjacencyCache.set(graph, cached);
  }
  return cached;
}

function collectTransitive(
  direct: ReadonlySet<string>,
  adjacency: ReadonlyMap<string, ReadonlySet<string>>,
  excludeId: string,
): Set<string> {
  const visited = new Set<string>();
  const queue: string[] = Array.from(direct).sort(compareIds);
  let head = 0;

  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current === undefined || current === excludeId || visited.has(current)) {
      continue;
    }

    visited.add(current);
    const neighbors = adjacency.get(current);
    if (!neighbors) {
      continue;
    }

    for (const next of neighbors) {
      if (next !== excludeId && !visited.has(next)) {
        queue.push(next);
      }
    }
  }

  return visited;
}

export function buildSkillGraph(terms: readonly TermRecord[]): SkillGraph {
  const termIds = new Set<string>();
  for (const term of terms) {
    termIds.add(term.id);
  }

  const sortedIds = Array.from(termIds).sort(compareIds);
  const incoming = new Map<string, Set<string>>();
  const outgoing = new Map<string, Set<string>>();

  for (const id of sortedIds) {
    incoming.set(id, new Set<string>());
    outgoing.set(id, new Set<string>());
  }

  for (const term of terms) {
    for (const prereqId of term.prerequisites) {
      if (prereqId === term.id || !termIds.has(prereqId)) {
        continue;
      }

      getOrCreateSet(outgoing, prereqId).add(term.id);
      getOrCreateSet(incoming, term.id).add(prereqId);
    }
  }

  // Kahn's algorithm with deterministic cycle-breaking
  const remaining = new Set<string>(sortedIds);
  const activeInDegree = new Map<string, number>();
  const ready: string[] = [];

  for (const id of sortedIds) {
    const deg = incoming.get(id)?.size ?? 0;
    activeInDegree.set(id, deg);
    if (deg === 0) {
      ready.push(id);
    }
  }

  const topoOrder: string[] = [];
  const brokenCycleEdges: SkillEdge[] = [];

  while (remaining.size > 0) {
    if (ready.length === 0) {
      const cycleEdge = findDeterministicCycleEdge(remaining, outgoing);
      if (!cycleEdge) {
        // Unreachable for a valid finite graph; guard against infinite loop.
        break;
      }

      outgoing.get(cycleEdge.from)?.delete(cycleEdge.to);
      incoming.get(cycleEdge.to)?.delete(cycleEdge.from);
      const nextDeg = (activeInDegree.get(cycleEdge.to) ?? 1) - 1;
      activeInDegree.set(cycleEdge.to, nextDeg);
      brokenCycleEdges.push(cycleEdge);

      if (nextDeg === 0 && remaining.has(cycleEdge.to)) {
        ready.push(cycleEdge.to);
      }
      continue;
    }

    ready.sort(compareIds);
    const current = ready.shift();
    if (current === undefined || !remaining.has(current)) {
      continue;
    }

    remaining.delete(current);
    topoOrder.push(current);

    for (const dependent of outgoing.get(current) ?? []) {
      if (!remaining.has(dependent)) {
        continue;
      }

      const nextDeg = (activeInDegree.get(dependent) ?? 1) - 1;
      activeInDegree.set(dependent, nextDeg);
      if (nextDeg === 0) {
        ready.push(dependent);
      }
    }
  }

  // Compute longest-path tiers from tier-0 roots over the resulting DAG
  const tierMap = new Map<string, number>();
  let maxTier = 0;

  for (const id of topoOrder) {
    const prereqs = incoming.get(id);
    let tier = 0;
    if (prereqs && prereqs.size > 0) {
      for (const prereqId of prereqs) {
        const prereqTier = tierMap.get(prereqId) ?? 0;
        if (prereqTier + 1 > tier) {
          tier = prereqTier + 1;
        }
      }
    }

    tierMap.set(id, tier);
    if (tier > maxTier) {
      maxTier = tier;
    }
  }

  const edges: SkillEdge[] = [];
  for (const from of sortedIds) {
    for (const to of outgoing.get(from) ?? []) {
      edges.push({ from, to });
    }
  }
  edges.sort(compareEdges);
  brokenCycleEdges.sort(compareEdges);

  const nodeMap = new Map<string, SkillNode>();
  const nodes: SkillNode[] = [];
  let connectedCount = 0;
  let standaloneCount = 0;

  for (const id of sortedIds) {
    const inDegree = incoming.get(id)?.size ?? 0;
    const outDegree = outgoing.get(id)?.size ?? 0;
    const isStandalone = inDegree === 0 && outDegree === 0;
    const node: SkillNode = {
      termId: id,
      tier: tierMap.get(id) ?? 0,
      inDegree,
      outDegree,
      isStandalone,
    };

    nodeMap.set(id, node);
    nodes.push(node);
    if (isStandalone) {
      standaloneCount += 1;
    } else {
      connectedCount += 1;
    }
  }

  nodes.sort(
    (a, b) =>
      a.tier - b.tier ||
      b.outDegree - a.outDegree ||
      compareIds(a.termId, b.termId),
  );

  const tiers: string[][] =
    nodes.length === 0
      ? []
      : Array.from({ length: maxTier + 1 }, () => []);

  for (const node of nodes) {
    tiers[node.tier]?.push(node.termId);
  }

  const graph: SkillGraph = {
    nodes,
    nodeMap,
    edges,
    tiers,
    maxTier,
    connectedCount,
    standaloneCount,
    brokenCycleEdges,
  };
  adjacencyCache.set(graph, { incoming, outgoing });
  return graph;
}

export function getLearningChain(
  graph: SkillGraph,
  focusTermId: string,
): LearningChain {
  if (!graph.nodeMap.has(focusTermId)) {
    return {
      focusTermId,
      directPrereqs: new Set<string>(),
      directDependents: new Set<string>(),
      ancestors: new Set<string>(),
      descendants: new Set<string>(),
    };
  }

  const { incoming, outgoing } = getAdjacency(graph);
  const directPrereqs = new Set<string>(incoming.get(focusTermId) ?? []);
  const directDependents = new Set<string>(outgoing.get(focusTermId) ?? []);
  const ancestors = collectTransitive(directPrereqs, incoming, focusTermId);
  const descendants = collectTransitive(directDependents, outgoing, focusTermId);

  return {
    focusTermId,
    directPrereqs,
    directDependents,
    ancestors,
    descendants,
  };
}

export function getRecommendedNext(
  graph: SkillGraph,
  masteredIds: ReadonlySet<string>,
  understoodIds: ReadonlySet<string>,
  limit = 5,
): RecommendedTerm[] {
  if (limit <= 0) {
    return [];
  }

  const { incoming } = getAdjacency(graph);
  const candidates: Array<{ rec: RecommendedTerm; understood: boolean; isStandalone: boolean }> = [];

  for (const node of graph.nodes) {
    if (masteredIds.has(node.termId)) {
      continue;
    }

    const prereqs = incoming.get(node.termId);
    let prereqsMet = true;
    if (prereqs) {
      for (const prereqId of prereqs) {
        if (!masteredIds.has(prereqId) && !understoodIds.has(prereqId)) {
          prereqsMet = false;
          break;
        }
      }
    }

    if (!prereqsMet) {
      continue;
    }

    candidates.push({
      rec: {
        termId: node.termId,
        tier: node.tier,
        unlocksCount: node.outDegree,
        reason: node.tier === 0 ? 'foundation' : 'prereqs-met',
      },
      understood: understoodIds.has(node.termId),
      isStandalone: node.isStandalone,
    });
  }

  candidates.sort(
    (a, b) =>
      Number(a.understood) - Number(b.understood) ||
      Number(a.isStandalone) - Number(b.isStandalone) ||
      b.rec.unlocksCount - a.rec.unlocksCount ||
      a.rec.tier - b.rec.tier ||
      compareIds(a.rec.termId, b.rec.termId),
  );

  return candidates.slice(0, limit).map((item) => item.rec);
}
