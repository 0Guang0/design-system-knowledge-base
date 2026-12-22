import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  DomainId,
  TermRecord,
  WarzoneId,
  WarzoneSpec,
} from '../packages/kb-catalog';
import type { MasteryLevel } from '../packages/mastery';
import {
  buildSkillGraph,
  getLearningChain,
  getRecommendedNext,
  type SkillEdge,
  type SkillNode,
} from '../packages/skill-graph';
import { stripMarkdown } from './markdown';
import { MASTERY_LABELS, MASTERY_SHORT_LABELS } from './masteryLabels';
import './skill-tree.css';

export interface SkillTreeViewProps {
  terms: readonly TermRecord[];
  domains: readonly { id: DomainId; label: string; count: number }[];
  warzones: readonly WarzoneSpec[];
  masteryRecords: Readonly<Record<string, MasteryLevel>>;
  demoTermIds: ReadonlySet<string>;
  onSelectTerm: (termId: string) => void;
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const TIER_TITLES: readonly string[] = [
  '地基',
  '核心',
  '进阶',
  '深化',
  '高阶',
];

function getTierTitle(tier: number): string {
  const label = TIER_TITLES[tier] ?? '扩展';
  return `Tier ${tier} · ${label}`;
}

interface MeasuredEdge {
  key: string;
  d: string;
  role: 'default' | 'ancestor' | 'descendant' | 'dimmed';
}

interface CanvasSize {
  width: number;
  height: number;
}

function getMasteryLevel(
  masteryRecords: Readonly<Record<string, MasteryLevel>>,
  termId: string,
): MasteryLevel {
  return masteryRecords[termId] ?? 'unseen';
}

function sortIdsByTierThenName(
  ids: Iterable<string>,
  nodeMap: ReadonlyMap<string, SkillNode>,
  termNameById: ReadonlyMap<string, string>,
): string[] {
  return Array.from(ids).sort((a, b) => {
    const tierA = nodeMap.get(a)?.tier ?? 0;
    const tierB = nodeMap.get(b)?.tier ?? 0;
    if (tierA !== tierB) return tierA - tierB;
    const nameA = termNameById.get(a) ?? a;
    const nameB = termNameById.get(b) ?? b;
    return nameA.localeCompare(nameB, 'zh-Hans-CN');
  });
}

export function SkillTreeView({
  terms,
  domains,
  warzones,
  masteryRecords,
  demoTermIds,
  onSelectTerm,
}: SkillTreeViewProps) {
  const [selectedDomain, setSelectedDomain] = useState<DomainId | 'all'>('all');
  const [selectedWarzone, setSelectedWarzone] = useState<WarzoneId | 'all'>('all');
  const [connectedOnly, setConnectedOnly] = useState(true);
  const [focusedTermId, setFocusedTermId] = useState<string | null>(null);
  const [measuredEdges, setMeasuredEdges] = useState<MeasuredEdge[]>([]);
  const [canvasSize, setCanvasSize] = useState<CanvasSize>({ width: 0, height: 0 });

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Map<string, HTMLElement>>(new Map());
  const nodeRefCallbacks = useRef<Map<string, (el: HTMLElement | null) => void>>(
    new Map(),
  );
  const pendingScrollIdRef = useRef<string | null>(null);

  const graph = useMemo(() => buildSkillGraph(terms), [terms]);

  const { termById, termNameById } = useMemo(() => {
    const byId = new Map<string, TermRecord>();
    const nameById = new Map<string, string>();
    for (const term of terms) {
      byId.set(term.id, term);
      nameById.set(term.id, stripMarkdown(term.zhName));
    }
    return { termById: byId, termNameById: nameById };
  }, [terms]);

  const warzonesByTermId = useMemo(() => {
    const map = new Map<string, Set<WarzoneId>>();
    for (const term of terms) {
      const set = new Set<WarzoneId>(term.guideWarzones);
      for (const usage of term.promptUsages) {
        set.add(usage.warzoneId);
      }
      map.set(term.id, set);
    }
    return map;
  }, [terms]);

  const { masteredIds, understoodIds, unseenCount } = useMemo(() => {
    const mastered = new Set<string>();
    const understood = new Set<string>();
    let unseen = 0;

    for (const term of terms) {
      const level = getMasteryLevel(masteryRecords, term.id);
      if (level === 'practiced') {
        mastered.add(term.id);
      } else if (level === 'understood') {
        understood.add(term.id);
      } else {
        unseen += 1;
      }
    }

    return {
      masteredIds: mastered,
      understoodIds: understood,
      unseenCount: unseen,
    };
  }, [terms, masteryRecords]);

  const recommendations = useMemo(
    () => getRecommendedNext(graph, masteredIds, understoodIds, 5),
    [graph, masteredIds, understoodIds],
  );

  const matchesFilter = useCallback(
    (term: TermRecord): boolean => {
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
    },
    [selectedDomain, selectedWarzone, warzonesByTermId],
  );

  const { connectedTierColumns, visibleConnectedIds, standaloneNodes } = useMemo(() => {
    const tierCount = graph.tiers.length;
    const columns: Array<{ tier: number; totalInTier: number; nodes: SkillNode[] }> = [];
    const visibleIds = new Set<string>();
    const standalone: SkillNode[] = [];

    for (let tier = 0; tier < tierCount; tier += 1) {
      const tierIds = graph.tiers[tier] ?? [];
      let totalConnectedInTier = 0;
      const filteredNodes: SkillNode[] = [];

      for (const id of tierIds) {
        const node = graph.nodeMap.get(id);
        const term = termById.get(id);
        if (!node || !term) continue;

        if (node.isStandalone) {
          if (matchesFilter(term)) {
            standalone.push(node);
          }
          continue;
        }

        totalConnectedInTier += 1;
        if (matchesFilter(term)) {
          filteredNodes.push(node);
          visibleIds.add(id);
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

    standalone.sort((a, b) => {
      const nameA = termNameById.get(a.termId) ?? a.termId;
      const nameB = termNameById.get(b.termId) ?? b.termId;
      return nameA.localeCompare(nameB, 'zh-Hans-CN');
    });

    return {
      connectedTierColumns: columns,
      visibleConnectedIds: visibleIds,
      standaloneNodes: standalone,
    };
  }, [graph, termById, termNameById, matchesFilter]);

  const visibleEdges = useMemo<SkillEdge[]>(
    () =>
      graph.edges.filter(
        (edge) =>
          visibleConnectedIds.has(edge.from) && visibleConnectedIds.has(edge.to),
      ),
    [graph.edges, visibleConnectedIds],
  );

  const activeFocusedId =
    focusedTermId && termById.has(focusedTermId) ? focusedTermId : null;

  const learningChain = useMemo(
    () => (activeFocusedId ? getLearningChain(graph, activeFocusedId) : null),
    [graph, activeFocusedId],
  );

  const focusedTerm = activeFocusedId ? termById.get(activeFocusedId) ?? null : null;
  const focusedNode = activeFocusedId ? graph.nodeMap.get(activeFocusedId) ?? null : null;

  const directPrereqList = useMemo(
    () =>
      learningChain
        ? sortIdsByTierThenName(learningChain.directPrereqs, graph.nodeMap, termNameById)
        : [],
    [learningChain, graph.nodeMap, termNameById],
  );

  const directDependentList = useMemo(
    () =>
      learningChain
        ? sortIdsByTierThenName(learningChain.directDependents, graph.nodeMap, termNameById)
        : [],
    [learningChain, graph.nodeMap, termNameById],
  );

  const hasActiveFilter = selectedDomain !== 'all' || selectedWarzone !== 'all';

  const getNodeRefCallback = useCallback((termId: string) => {
    let cb = nodeRefCallbacks.current.get(termId);
    if (!cb) {
      cb = (el: HTMLElement | null) => {
        if (el) {
          nodeRefs.current.set(termId, el);
        } else {
          nodeRefs.current.delete(termId);
          nodeRefCallbacks.current.delete(termId);
        }
      };
      nodeRefCallbacks.current.set(termId, cb);
    }
    return cb;
  }, []);

  const scrollNodeIntoView = useCallback((targetId: string) => {
    if (typeof window === 'undefined') return;
    const el = nodeRefs.current.get(targetId);
    if (!el || typeof el.scrollIntoView !== 'function') return;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, []);

  const revealAndFocusTerm = useCallback(
    (termId: string, shouldScroll = false) => {
      const targetTerm = termById.get(termId);
      const targetNode = graph.nodeMap.get(termId);
      if (!targetTerm || !targetNode) return;

      const domainWillChange =
        selectedDomain !== 'all' && targetTerm.domain !== selectedDomain;
      const warzoneWillChange = (() => {
        if (selectedWarzone === 'all') return false;
        const ws = warzonesByTermId.get(termId);
        return !ws || !ws.has(selectedWarzone);
      })();
      const scopeWillChange = targetNode.isStandalone && connectedOnly;
      const filterChanged =
        domainWillChange || warzoneWillChange || scopeWillChange;

      if (domainWillChange) {
        setSelectedDomain('all');
      }
      if (warzoneWillChange) {
        setSelectedWarzone('all');
      }
      if (scopeWillChange) {
        setConnectedOnly(false);
      }

      if (shouldScroll) {
        if (termId === activeFocusedId && !filterChanged) {
          pendingScrollIdRef.current = null;
          scrollNodeIntoView(termId);
        } else {
          pendingScrollIdRef.current = termId;
        }
      }
      setFocusedTermId(termId);
    },
    [
      termById,
      graph.nodeMap,
      selectedDomain,
      selectedWarzone,
      warzonesByTermId,
      connectedOnly,
      activeFocusedId,
      scrollNodeIntoView,
    ],
  );

  const handleNodePrimaryClick = useCallback(
    (termId: string) => {
      if (activeFocusedId === termId) {
        onSelectTerm(termId);
        return;
      }
      setFocusedTermId(termId);
    },
    [activeFocusedId, onSelectTerm],
  );

  const handleResetFilters = useCallback(() => {
    setSelectedDomain('all');
    setSelectedWarzone('all');
  }, []);

  const measureConnectors = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setMeasuredEdges([]);
      return;
    }

    const canvasRect = canvas.getBoundingClientRect();
    const width = Math.max(Math.ceil(canvas.scrollWidth), Math.ceil(canvasRect.width));
    const height = Math.max(Math.ceil(canvas.scrollHeight), Math.ceil(canvasRect.height));

    const nextSize = { width, height };
    setCanvasSize((prev) =>
      prev.width === nextSize.width && prev.height === nextSize.height ? prev : nextSize,
    );

    if (typeof window !== 'undefined' && window.innerWidth <= 760) {
      setMeasuredEdges([]);
      return;
    }

    const nextEdges: MeasuredEdge[] = [];
    for (const edge of visibleEdges) {
      const fromEl = nodeRefs.current.get(edge.from);
      const toEl = nodeRefs.current.get(edge.to);
      if (!fromEl || !toEl) continue;

      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();

      const x1 = fromRect.right - canvasRect.left;
      const y1 = fromRect.top + fromRect.height / 2 - canvasRect.top;
      const x2 = toRect.left - canvasRect.left;
      const y2 = toRect.top + toRect.height / 2 - canvasRect.top;

      let d: string;
      if (x2 > x1 + 4) {
        const dx = Math.max(32, (x2 - x1) * 0.5);
        d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      } else {
        const offset = Math.max(28, Math.abs(y2 - y1) * 0.25);
        d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + offset).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - offset).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      }

      let role: MeasuredEdge['role'] = 'default';
      if (learningChain && activeFocusedId) {
        const isAncestorEdge =
          learningChain.ancestors.has(edge.from) &&
          (edge.to === activeFocusedId || learningChain.ancestors.has(edge.to));
        const isDescendantEdge =
          (edge.from === activeFocusedId || learningChain.descendants.has(edge.from)) &&
          learningChain.descendants.has(edge.to);

        if (isAncestorEdge) {
          role = 'ancestor';
        } else if (isDescendantEdge) {
          role = 'descendant';
        } else {
          role = 'dimmed';
        }
      }

      nextEdges.push({
        key: `${edge.from}->${edge.to}`,
        d,
        role,
      });
    }

    // Paint dimmed edges underneath default and highlighted edges on top.
    const roleOrder: Record<MeasuredEdge['role'], number> = {
      dimmed: 0,
      default: 1,
      descendant: 2,
      ancestor: 3,
    };
    nextEdges.sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);
    setMeasuredEdges(nextEdges);
  }, [visibleEdges, learningChain, activeFocusedId]);

  useIsomorphicLayoutEffect(() => {
    measureConnectors();

    if (typeof window === 'undefined') return;

    const canvas = canvasRef.current;
    let rafId: number | null = null;
    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measureConnectors();
      });
    };

    window.addEventListener('resize', scheduleMeasure);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvas) {
      observer = new ResizeObserver(scheduleMeasure);
      observer.observe(canvas);
    }

    return () => {
      window.removeEventListener('resize', scheduleMeasure);
      if (observer) observer.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [measureConnectors, connectedOnly, selectedDomain, selectedWarzone, activeFocusedId]);

  useEffect(() => {
    const targetId = pendingScrollIdRef.current;
    if (!targetId) return;
    pendingScrollIdRef.current = null;
    scrollNodeIntoView(targetId);
  }, [activeFocusedId, connectedOnly, selectedDomain, selectedWarzone, scrollNodeIntoView]);

  const getNodeRole = (
    termId: string,
  ): 'none' | 'focused' | 'ancestor' | 'descendant' | 'dimmed' => {
    if (!learningChain || !activeFocusedId) return 'none';
    if (termId === activeFocusedId) return 'focused';
    if (learningChain.ancestors.has(termId)) return 'ancestor';
    if (learningChain.descendants.has(termId)) return 'descendant';
    return 'dimmed';
  };

  const renderNodeRoleLabel = (
    role: 'none' | 'focused' | 'ancestor' | 'descendant' | 'dimmed',
  ) => {
    if (role === 'focused') {
      return <span className="skill-role-badge is-focused">当前聚焦</span>;
    }
    if (role === 'ancestor') {
      return <span className="skill-role-badge is-ancestor">前置脉络</span>;
    }
    if (role === 'descendant') {
      return <span className="skill-role-badge is-descendant">解锁脉络</span>;
    }
    return null;
  };

  const renderNodeCard = (node: SkillNode) => {
    const term = termById.get(node.termId);
    if (!term) return null;

    const level = getMasteryLevel(masteryRecords, term.id);
    const hasDemo = demoTermIds.has(term.id);
    const role = getNodeRole(term.id);
    const isFocused = role === 'focused';
    const roleClass = role === 'none' ? '' : ` is-${role}`;
    const displayName = termNameById.get(term.id) ?? stripMarkdown(term.zhName);

    return (
      <div
        key={term.id}
        ref={getNodeRefCallback(term.id)}
        className={`skill-node${roleClass}`}
        data-term-id={term.id}
        data-tier={node.tier}
        data-mastery={level}
      >
        <button
          type="button"
          className="skill-node-main"
          aria-pressed={isFocused}
          onClick={() => handleNodePrimaryClick(term.id)}
        >
          <span className="skill-node-meta">
            <span className={`skill-mastery-pill is-${level}`}>
              <span className={`mastery-dot is-${level}`} aria-hidden="true" />
              {MASTERY_SHORT_LABELS[level]}
            </span>
            {hasDemo ? <span className="skill-sandbox-tag">沙盒</span> : null}
          </span>
          {renderNodeRoleLabel(role)}
          <span className="skill-node-title">{displayName}</span>
          <span className="skill-node-nickname">{term.nickname}</span>
          <span className="skill-node-counts">
            前置 {node.inDegree} · 解锁 {node.outDegree}
          </span>
        </button>

        <button
          type="button"
          className="skill-node-detail-btn"
          aria-label={`打开「${displayName}」四层抽屉详解`}
          onClick={() => onSelectTerm(term.id)}
        >
          详解 →
        </button>
      </div>
    );
  };

  const totalConnectedVisible = visibleConnectedIds.size;

  return (
    <section className="skill-tree-view" aria-label="前置依赖技能树">
      <div className="container">
        <header className="skill-tree-header">
          <div className="skill-tree-heading-block">
            <p className="skill-tree-eyebrow">LEARNING TOPOLOGY · 技能依赖图谱</p>
            <h2 className="skill-tree-title">前置依赖技能树</h2>
            <p className="skill-tree-subtitle">
              从 Tier 0 地基一路向右解锁高阶概念。点击任意节点聚焦它的前后依赖脉络，再次点击或点「详解」打开四层抽屉。
            </p>
          </div>
          <div className="skill-tree-stats" aria-label="掌握进度与图谱统计">
            <span className="skill-stat-chip is-practiced">
              已实战 <strong>{masteredIds.size}</strong>
            </span>
            <span className="skill-stat-chip is-understood">
              已懂 <strong>{understoodIds.size}</strong>
            </span>
            <span className="skill-stat-chip is-unseen">
              未了解 <strong>{unseenCount}</strong>
            </span>
            <span className="skill-stat-chip">
              依赖脉络 <strong>{graph.connectedCount}</strong> / {terms.length}
            </span>
          </div>
        </header>

        {/* 1. Recommended Next Strip */}
        <section className="skill-rec-section" aria-label="下一步建议学">
          <div className="skill-section-head">
            <h3 className="skill-section-title">下一步建议学</h3>
            <span className="skill-section-meta">
              按「未懂优先 · 解锁最多 · 前置已就绪」实时排序
            </span>
          </div>

          {recommendations.length === 0 ? (
            <div className="skill-rec-empty">
              全部 {terms.length} 条术语均已标记为「已实战用过」，可以自由回顾任意链路。
            </div>
          ) : (
            <div className="skill-rec-grid">
              {recommendations.map((rec) => {
                const term = termById.get(rec.termId);
                if (!term) return null;
                const level = getMasteryLevel(masteryRecords, term.id);
                const isFocused = activeFocusedId === rec.termId;
                const displayName =
                  termNameById.get(term.id) ?? stripMarkdown(term.zhName);
                return (
                  <article
                    key={rec.termId}
                    className={`skill-rec-card${isFocused ? ' is-focused' : ''}`}
                  >
                    <button
                      type="button"
                      className="skill-rec-focus"
                      onClick={() => revealAndFocusTerm(rec.termId, true)}
                    >
                      <span className="skill-rec-badges">
                        <span
                          className={`skill-rec-badge ${
                            rec.reason === 'foundation'
                              ? 'is-foundation'
                              : 'is-ready'
                          }`}
                        >
                          {rec.reason === 'foundation' ? '地基必学' : '前置已就绪'}
                        </span>
                        {rec.unlocksCount > 0 ? (
                          <span className="skill-rec-unlock">
                            解锁 {rec.unlocksCount} 项
                          </span>
                        ) : null}
                      </span>
                      <span className="skill-rec-title">{displayName}</span>
                      <span className="skill-rec-nickname">{term.nickname}</span>
                      <span className={`skill-mastery-pill is-${level}`}>
                        <span className={`mastery-dot is-${level}`} aria-hidden="true" />
                        {MASTERY_SHORT_LABELS[level]}
                      </span>
                    </button>
                    <div className="skill-rec-actions">
                      <button
                        type="button"
                        className="skill-rec-drawer-btn"
                        aria-label={`打开「${displayName}」四层抽屉`}
                        onClick={() => onSelectTerm(rec.termId)}
                      >
                        打开四层抽屉 →
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. Filter & Scope Bar */}
        <div className="skill-toolbar" role="region" aria-label="技能树筛选与范围控制">
          <div className="skill-filter-group">
            <label className="skill-select-field">
              <span className="skill-select-label">领域</span>
              <select
                className="skill-select"
                value={selectedDomain}
                onChange={(e) => setSelectedDomain(e.target.value as DomainId | 'all')}
              >
                <option value="all">全部领域</option>
                {domains.map((domain) => (
                  <option key={domain.id} value={domain.id}>
                    {domain.label} ({domain.count})
                  </option>
                ))}
              </select>
            </label>

            <label className="skill-select-field">
              <span className="skill-select-label">战区</span>
              <select
                className="skill-select"
                value={selectedWarzone}
                onChange={(e) => setSelectedWarzone(e.target.value as WarzoneId | 'all')}
              >
                <option value="all">全部战区</option>
                {warzones.map((warzone) => (
                  <option key={warzone.id} value={warzone.id}>
                    {warzone.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="skill-scope-group">
            <button
              type="button"
              className={`skill-scope-toggle${connectedOnly ? ' is-active' : ''}`}
              aria-pressed={connectedOnly}
              onClick={() => setConnectedOnly((prev) => !prev)}
            >
              {connectedOnly
                ? `仅看依赖脉络 (${graph.connectedCount})`
                : `显示全部含独立词条 (${terms.length})`}
            </button>

            {hasActiveFilter ? (
              <button
                type="button"
                className="skill-reset-btn"
                onClick={handleResetFilters}
              >
                重置筛选
              </button>
            ) : null}
          </div>
        </div>

        {/* 3. Focused Term Inspector Strip */}
        <section
          className={`skill-inspector${focusedTerm ? ' is-active' : ''}`}
          aria-label="当前聚焦节点检查器"
          aria-live="polite"
        >
          {focusedTerm && focusedNode && learningChain ? (
            <>
              <div className="skill-inspector-top">
                <div className="skill-inspector-info">
                  <div className="skill-inspector-badges">
                    <span className="skill-inspector-tier">
                      {getTierTitle(focusedNode.tier)}
                    </span>
                    <span className="skill-inspector-domain">
                      {focusedTerm.domainLabel}
                    </span>
                    <span
                      className={`skill-mastery-pill is-${getMasteryLevel(
                        masteryRecords,
                        focusedTerm.id,
                      )}`}
                    >
                      <span
                        className={`mastery-dot is-${getMasteryLevel(
                          masteryRecords,
                          focusedTerm.id,
                        )}`}
                        aria-hidden="true"
                      />
                      {MASTERY_LABELS[getMasteryLevel(masteryRecords, focusedTerm.id)]}
                    </span>
                    {demoTermIds.has(focusedTerm.id) ? (
                      <span className="skill-sandbox-tag">沙盒</span>
                    ) : null}
                  </div>
                  <h3 className="skill-inspector-title">
                    {termNameById.get(focusedTerm.id) ??
                      stripMarkdown(focusedTerm.zhName)}
                    <span className="skill-inspector-en">{focusedTerm.enName}</span>
                  </h3>
                  <p className="skill-inspector-sub">
                    绰号「{focusedTerm.nickname}」 · 完整前置链{' '}
                    <strong>{learningChain.ancestors.size}</strong> · 后续可解锁{' '}
                    <strong>{learningChain.descendants.size}</strong>
                  </p>
                </div>

                <div className="skill-inspector-actions">
                  <button
                    type="button"
                    className="skill-btn-accent"
                    onClick={() => onSelectTerm(focusedTerm.id)}
                  >
                    打开四层抽屉
                  </button>
                  <button
                    type="button"
                    className="skill-btn-ghost"
                    onClick={() => setFocusedTermId(null)}
                  >
                    清除聚焦
                  </button>
                </div>
              </div>

              <div className="skill-inspector-chains">
                <div className="skill-chain-row">
                  <span className="skill-chain-label">需要先懂</span>
                  {directPrereqList.length > 0 ? (
                    <div className="skill-chain-pills">
                      {directPrereqList.map((id) => {
                        const prereqTerm = termById.get(id);
                        if (!prereqTerm) return null;
                        const level = getMasteryLevel(masteryRecords, id);
                        return (
                          <button
                            key={id}
                            type="button"
                            className="skill-chain-pill is-prereq"
                            onClick={() => revealAndFocusTerm(id, true)}
                          >
                            <span
                              className={`mastery-dot is-${level}`}
                              aria-hidden="true"
                            />
                            <span>
                              {termNameById.get(id) ??
                                stripMarkdown(prereqTerm.zhName)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="skill-chain-empty">
                      {focusedNode.isStandalone
                        ? '独立概念（无前置依赖）'
                        : '无前置依赖（地基概念）'}
                    </span>
                  )}
                </div>

                <div className="skill-chain-row">
                  <span className="skill-chain-label">学完解锁</span>
                  {directDependentList.length > 0 ? (
                    <div className="skill-chain-pills">
                      {directDependentList.map((id) => {
                        const depTerm = termById.get(id);
                        if (!depTerm) return null;
                        const level = getMasteryLevel(masteryRecords, id);
                        return (
                          <button
                            key={id}
                            type="button"
                            className="skill-chain-pill is-dependent"
                            onClick={() => revealAndFocusTerm(id, true)}
                          >
                            <span
                              className={`mastery-dot is-${level}`}
                              aria-hidden="true"
                            />
                            <span>
                              {termNameById.get(id) ??
                                stripMarkdown(depTerm.zhName)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="skill-chain-empty">当前为链路终点</span>
                  )}
                </div>
              </div>
            </>
          ) : (
            <p className="skill-inspector-hint">
              点击任意节点卡片聚焦它的前置依赖与解锁脉络；再次点击同一节点或点击「详解 →」打开四层抽屉。
            </p>
          )}
        </section>

        {/* Legend */}
        <div className="skill-legend" aria-label="图例说明">
          <span className="skill-legend-item">
            <span className="mastery-dot is-practiced" aria-hidden="true" />
            已实战
          </span>
          <span className="skill-legend-item">
            <span className="mastery-dot is-understood" aria-hidden="true" />
            已懂
          </span>
          <span className="skill-legend-item">
            <span className="mastery-dot is-unseen" aria-hidden="true" />
            未了解
          </span>
          <span className="skill-legend-sep" aria-hidden="true" />
          <span className="skill-legend-item">
            <span className="skill-legend-line is-ancestor" aria-hidden="true" />
            前置脉络
          </span>
          <span className="skill-legend-item">
            <span className="skill-legend-line is-descendant" aria-hidden="true" />
            解锁脉络
          </span>
          <span className="skill-legend-item skill-legend-count">
            当前显示 {totalConnectedVisible} 个依赖节点 · {visibleEdges.length} 条连线
          </span>
        </div>

        {/* 4. Layered Interactive Skill-Tree Board */}
        {totalConnectedVisible === 0 ? (
          <div className="skill-empty-board">
            <h3>
              {hasActiveFilter
                ? '当前筛选下没有匹配的依赖脉络节点'
                : '暂无依赖脉络节点数据'}
            </h3>
            <p>
              {hasActiveFilter
                ? '可以切换领域/战区，或开启「显示全部含独立词条」查看独立词条。'
                : '当前术语目录为空或尚无依赖关系连线。'}
            </p>
            {hasActiveFilter ? (
              <button
                type="button"
                className="skill-btn-accent"
                onClick={handleResetFilters}
              >
                重置筛选
              </button>
            ) : null}
          </div>
        ) : (
          <div
            className="skill-tree-stage"
            role="region"
            aria-label="分层技能树画布"
          >
            <div ref={canvasRef} className="skill-tree-canvas">
              {measuredEdges.length > 0 && canvasSize.width > 0 && canvasSize.height > 0 ? (
                <svg
                  className="skill-tree-edges"
                  width={canvasSize.width}
                  height={canvasSize.height}
                  viewBox={`0 0 ${canvasSize.width} ${canvasSize.height}`}
                  aria-hidden="true"
                >
                  <defs>
                    <marker
                      id="skill-arrow-default"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto"
                    >
                      <path d="M 0 1 L 7 4 L 0 7 z" className="skill-marker-default" />
                    </marker>
                    <marker
                      id="skill-arrow-ancestor"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto"
                    >
                      <path d="M 0 1 L 7 4 L 0 7 z" className="skill-marker-ancestor" />
                    </marker>
                    <marker
                      id="skill-arrow-descendant"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto"
                    >
                      <path d="M 0 1 L 7 4 L 0 7 z" className="skill-marker-descendant" />
                    </marker>
                    <marker
                      id="skill-arrow-dimmed"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto"
                    >
                      <path d="M 0 1 L 7 4 L 0 7 z" className="skill-marker-dimmed" />
                    </marker>
                  </defs>
                  {measuredEdges.map((edge) => (
                    <path
                      key={edge.key}
                      d={edge.d}
                      className={`skill-edge is-${edge.role}`}
                      markerEnd={`url(#skill-arrow-${edge.role})`}
                    />
                  ))}
                </svg>
              ) : null}

              {connectedTierColumns.map((col) => (
                <section
                  key={col.tier}
                  className={`skill-tier-col${col.nodes.length === 0 ? ' is-empty' : ''}`}
                  data-tier-col={col.tier}
                  aria-label={getTierTitle(col.tier)}
                >
                  <header className="skill-tier-header">
                    <h3 className="skill-tier-title">{getTierTitle(col.tier)}</h3>
                    <span className="skill-tier-count">
                      {hasActiveFilter
                        ? `${col.nodes.length}/${col.totalInTier}`
                        : col.nodes.length}
                    </span>
                  </header>
                  <div className="skill-tier-list">
                    {col.nodes.length > 0 ? (
                      col.nodes.map(renderNodeCard)
                    ) : (
                      <div className="skill-tier-empty">本层无筛选匹配</div>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}

        {/* 5. Standalone Terms Grid (when toggled on) */}
        {!connectedOnly ? (
          <section
            className="skill-standalone-section"
            aria-label="独立词条"
          >
            <div className="skill-section-head">
              <h3 className="skill-section-title">
                独立词条（{standaloneNodes.length}）
              </h3>
              <span className="skill-section-meta">
                无前置与解锁连线，可按项目场景独立查阅
              </span>
            </div>

            {standaloneNodes.length === 0 ? (
              <p className="skill-tier-empty">当前筛选下没有匹配的独立词条。</p>
            ) : (
              <div className="skill-standalone-grid">
                {standaloneNodes.map(renderNodeCard)}
              </div>
            )}
          </section>
        ) : null}
      </div>
    </section>
  );
}
