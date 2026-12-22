import type {
  DomainId,
  TermRecord,
  WarzoneId,
} from '../packages/kb-catalog';
import type {
  LearningChain,
  SkillGraph,
  SkillNode,
} from '../packages/skill-graph';

export type NodeRole = 'none' | 'focused' | 'ancestor' | 'descendant' | 'dimmed';

export const TIER_TITLES: readonly string[] = [
  '地基',
  '核心',
  '进阶',
  '深化',
  '高阶',
];

export const ROLE_BADGE_LABELS: Partial<Record<NodeRole, string>> = {
  focused: '当前聚焦',
  ancestor: '前置脉络',
  descendant: '解锁脉络',
};

export function getTierTitle(tier: number): string {
  const label = TIER_TITLES[tier] ?? '扩展';
  return `Tier ${tier} · ${label}`;
}

export function buildTermWarzonesMap(
  terms: readonly TermRecord[],
): Map<string, Set<WarzoneId>> {
  const map = new Map<string, Set<WarzoneId>>();
  for (const term of terms) {
    const set = new Set<WarzoneId>(term.guideWarzones);
    for (const usage of term.promptUsages) {
      set.add(usage.warzoneId);
    }
    map.set(term.id, set);
  }
  return map;
}

export interface FilteredSkillNodes {
  connectedTierColumns: Array<{
    tier: number;
    totalInTier: number;
    nodes: SkillNode[];
  }>;
  visibleConnectedIds: Set<string>;
  standaloneNodes: SkillNode[];
  visibleStandaloneIds: Set<string>;
}

export function filterSkillNodes(
  graph: SkillGraph,
  termById: ReadonlyMap<string, TermRecord>,
  warzonesByTermId: ReadonlyMap<string, ReadonlySet<WarzoneId>>,
  termDisplayNames: ReadonlyMap<string, string>,
  selectedDomain: DomainId | 'all',
  selectedWarzone: WarzoneId | 'all',
): FilteredSkillNodes {
  const matchesFilter = (term: TermRecord): boolean => {
    if (selectedDomain !== 'all' && term.domain !== selectedDomain) {
      return false;
    }
    if (selectedWarzone !== 'all') {
      const ws = warzonesByTermId.get(term.id);
      if (!ws || !ws.has(selectedWarzone)) {
        return false;
      }
    }
    return true;
  };

  const columns: Array<{
    tier: number;
    totalInTier: number;
    nodes: SkillNode[];
  }> = [];
  const visibleConnectedIds = new Set<string>();
  const standaloneNodes: SkillNode[] = [];
  const visibleStandaloneIds = new Set<string>();

  for (let tier = 0; tier < graph.tiers.length; tier += 1) {
    const tierIds = graph.tiers[tier] ?? [];
    let totalConnectedInTier = 0;
    const filteredNodes: SkillNode[] = [];

    for (const id of tierIds) {
      const node = graph.nodeMap.get(id);
      const term = termById.get(id);
      if (!node || !term) continue;

      if (node.isStandalone) {
        if (matchesFilter(term)) {
          standaloneNodes.push(node);
          visibleStandaloneIds.add(id);
        }
        continue;
      }

      totalConnectedInTier += 1;
      if (matchesFilter(term)) {
        filteredNodes.push(node);
        visibleConnectedIds.add(id);
      }
    }

    if (totalConnectedInTier > 0) {
      columns.push({
        tier,
        totalInTier: totalConnectedInTier,
        nodes: filteredNodes,
      });
    }
  }

  standaloneNodes.sort((a, b) => {
    const nameA = termDisplayNames.get(a.termId) ?? a.termId;
    const nameB = termDisplayNames.get(b.termId) ?? b.termId;
    return nameA.localeCompare(nameB, 'zh-Hans-CN');
  });

  return {
    connectedTierColumns: columns,
    visibleConnectedIds,
    standaloneNodes,
    visibleStandaloneIds,
  };
}

/**
 * Only keep focus active when the focused node is currently visible;
 * prevents filters from dimming every visible node or pinning an invisible inspector.
 */
export function resolveEffectiveFocusId(
  focusedTermId: string | null,
  visibleConnectedIds: ReadonlySet<string>,
  visibleStandaloneIds: ReadonlySet<string>,
): string | null {
  if (!focusedTermId) return null;
  if (
    visibleConnectedIds.has(focusedTermId) ||
    visibleStandaloneIds.has(focusedTermId)
  ) {
    return focusedTermId;
  }
  return null;
}

export function getNodeRole(
  termId: string,
  activeFocusedId: string | null,
  learningChain: LearningChain | null,
): NodeRole {
  if (!learningChain || !activeFocusedId) return 'none';
  if (termId === activeFocusedId) return 'focused';
  if (learningChain.ancestors.has(termId)) return 'ancestor';
  if (learningChain.descendants.has(termId)) return 'descendant';
  return 'dimmed';
}

export function computeBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string {
  if (x2 > x1 + 4) {
    const dx = Math.max(32, (x2 - x1) * 0.5);
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  const offset = Math.max(28, Math.abs(y2 - y1) * 0.25);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + offset).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - offset).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function parseDomainFilter(
  value: string,
  domains: readonly { id: DomainId }[],
): DomainId | 'all' {
  if (value === 'all') return 'all';
  const match = domains.find((d) => d.id === value);
  return match ? match.id : 'all';
}

export function parseWarzoneFilter(
  value: string,
  warzones: readonly { id: WarzoneId }[],
): WarzoneId | 'all' {
  if (value === 'all') return 'all';
  const match = warzones.find((w) => w.id === value);
  return match ? match.id : 'all';
}
