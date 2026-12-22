import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getCatalog, getTermById } from '../../packages/kb-catalog';
import type { MasteryLevel } from '../../packages/mastery';
import {
  buildSkillGraph,
  getLearningChain,
  getRecommendedNext,
} from '../../packages/skill-graph';
import { stripMarkdown } from '../markdown';
import {
  getNodeRole,
  parseDomainFilter,
  parseWarzoneFilter,
  resolveEffectiveFocusId,
} from '../skillTreeModel';
import { SkillTreeView } from '../SkillTreeView';

function buildTermDisplayNames(
  terms: ReturnType<typeof getCatalog>['terms'],
): ReadonlyMap<string, string> {
  return new Map(terms.map((t) => [t.id, stripMarkdown(t.zhName)]));
}

function getNodeTag(html: string, termId: string): string | undefined {
  const tags = html.match(/<[^>]*\bdata-term-id="[^"]*"[^>]*>/g) ?? [];
  return tags.find((tag) => tag.includes(`data-term-id="${termId}"`));
}

function extractTextContent(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

function renderSkillTree(
  masteryRecords: Readonly<Record<string, MasteryLevel>> = {},
  demoTermIds: ReadonlySet<string> = new Set(),
): string {
  const catalog = getCatalog();
  return renderToStaticMarkup(
    createElement(SkillTreeView, {
      terms: catalog.terms,
      domains: catalog.domains,
      warzones: catalog.warzones,
      masteryRecords,
      demoTermIds,
      termDisplayNames: buildTermDisplayNames(catalog.terms),
      onSelectTerm: () => {},
    }),
  );
}

describe('SkillTreeView SSR rendering behavior', () => {
  it('renders cleanly with the real catalog and shows Recommended Next and Tier 0..4 columns', () => {
    const catalog = getCatalog();
    const graph = buildSkillGraph(catalog.terms);
    const html = renderSkillTree();

    expect(html).toContain('下一步建议学');
    expect(html).toContain('前置依赖技能树');
    expect(html).toContain(`仅看依赖脉络 (${graph.connectedCount})`);

    // Real catalog has Tier 0 through Tier 4 connected nodes
    for (let tier = 0; tier <= graph.maxTier; tier += 1) {
      expect(html).toContain(`Tier ${tier} · `);
      expect(html).toContain(`data-tier-col="${tier}"`);
    }

    // Connected terms are rendered in default connected-only mode
    const nodeTags = html.match(/\bdata-term-id="[^"]+"/g) ?? [];
    expect(nodeTags).toHaveLength(graph.connectedCount);

    // Standalone section is hidden by default
    expect(html).not.toContain('aria-label="独立词条"');
  });

  it('displays recommended term cards with foundation/ready badges and unlocks counts', () => {
    const catalog = getCatalog();
    const graph = buildSkillGraph(catalog.terms);
    const recs = getRecommendedNext(graph, new Set(), new Set(), 5);
    const termById = new Map(catalog.terms.map((t) => [t.id, t]));

    const html = renderSkillTree();
    expect(recs.length).toBeGreaterThan(0);

    for (const rec of recs) {
      const term = termById.get(rec.termId);
      expect(term).toBeDefined();
      if (term) {
        expect(html).toContain(stripMarkdown(term.zhName));
      }
      if (rec.reason === 'foundation') {
        expect(html).toContain('地基必学');
      } else {
        expect(html).toContain('前置已就绪');
      }
      if (rec.unlocksCount > 0) {
        expect(html).toContain(`解锁 ${rec.unlocksCount} 项`);
      }
    }
  });

  it('reflects mastery counts, mastery node states, and sandbox tags accurately', () => {
    const catalog = getCatalog();
    const graph = buildSkillGraph(catalog.terms);
    const connectedNodes = graph.nodes.filter((n) => !n.isStandalone);
    const practicedNode = connectedNodes[0];
    const understoodNode = connectedNodes[1];
    expect(practicedNode).toBeDefined();
    expect(understoodNode).toBeDefined();

    if (!practicedNode || !understoodNode) return;

    const masteryRecords: Record<string, MasteryLevel> = {
      [practicedNode.termId]: 'practiced',
      [understoodNode.termId]: 'understood',
    };
    const demoIds = new Set<string>([practicedNode.termId]);

    const html = renderSkillTree(masteryRecords, demoIds);
    const text = extractTextContent(html);

    expect(text).toContain('已实战 1');
    expect(text).toContain('已懂 1');
    expect(text).toContain(`未了解 ${catalog.terms.length - 2}`);

    const practicedTag = getNodeTag(html, practicedNode.termId);
    expect(practicedTag).toBeDefined();
    expect(practicedTag).toContain('data-mastery="practiced"');

    const understoodTag = getNodeTag(html, understoodNode.termId);
    expect(understoodTag).toBeDefined();
    expect(understoodTag).toContain('data-mastery="understood"');

    expect(text).toContain('沙盒');
  });

  it('shows completion state when all terms are practiced', () => {
    const catalog = getCatalog();
    const allPracticed: Record<string, MasteryLevel> = {};
    for (const term of catalog.terms) {
      allPracticed[term.id] = 'practiced';
    }

    const html = renderSkillTree(allPracticed);
    const text = extractTextContent(html);
    expect(text).toContain(`已实战 ${catalog.terms.length}`);
    expect(text).toContain('已懂 0');
    expect(text).toContain('未了解 0');
    expect(text).toContain('均已标记为「已实战用过」');
  });

  it('renders an empty board state when terms is empty', () => {
    const catalog = getCatalog();
    const html = renderToStaticMarkup(
      createElement(SkillTreeView, {
        terms: [],
        domains: catalog.domains,
        warzones: catalog.warzones,
        masteryRecords: {},
        demoTermIds: new Set<string>(),
        termDisplayNames: new Map(),
        onSelectTerm: () => {},
      }),
    );

    expect(html).toContain('暂无依赖脉络节点数据');
  });

  it('renders svg-canvas-preloader display name without literal backticks', () => {
    const target = getTermById('svg-canvas-preloader');
    expect(target).toBeDefined();
    if (!target) return;

    const html = renderSkillTree();
    expect(html).toContain('SVG vs Canvas 2D、autoReset 剖析陷阱与预加载');
    expect(html).not.toContain('`autoReset`');
  });

  it('exposes aria-pressed on recommended focus buttons and scopes aria-live off the full inspector', () => {
    const html = renderSkillTree();
    const recButtons =
      html.match(/<button[^>]*class="skill-rec-focus"[^>]*>/g) ?? [];
    expect(recButtons.length).toBeGreaterThan(0);
    for (const tag of recButtons) {
      expect(tag).toContain('aria-pressed="false"');
    }

    const inspectorSection = html.match(
      /<section[^>]*aria-label="当前聚焦节点检查器"[^>]*>/,
    );
    expect(inspectorSection).toBeTruthy();
    expect(inspectorSection?.[0]).not.toContain('aria-live');
  });
});

describe('skillTreeModel pure helpers', () => {
  it('clears effective focus when filters hide the focused node', () => {
    const connected = new Set(['a', 'b']);
    const standalone = new Set(['s1']);

    expect(resolveEffectiveFocusId(null, connected, standalone)).toBeNull();
    expect(resolveEffectiveFocusId('a', connected, standalone)).toBe('a');
    expect(resolveEffectiveFocusId('s1', connected, standalone)).toBe('s1');
    expect(resolveEffectiveFocusId('hidden', connected, standalone)).toBeNull();
    expect(resolveEffectiveFocusId('s1', connected, new Set())).toBeNull();
  });

  it('assigns node roles accurately relative to the active focused learning chain', () => {
    const catalog = getCatalog();
    const graph = buildSkillGraph(catalog.terms);
    const edge = graph.edges[0];
    expect(edge).toBeDefined();
    if (!edge) return;

    const chain = getLearningChain(graph, edge.to);
    expect(getNodeRole(edge.to, null, chain)).toBe('none');
    expect(getNodeRole(edge.to, edge.to, null)).toBe('none');
    expect(getNodeRole(edge.to, edge.to, chain)).toBe('focused');
    expect(getNodeRole(edge.from, edge.to, chain)).toBe('ancestor');

    const chainFromParent = getLearningChain(graph, edge.from);
    expect(getNodeRole(edge.to, edge.from, chainFromParent)).toBe('descendant');

    const unrelated = graph.nodes.find(
      (n) =>
        n.termId !== edge.to &&
        !chain.ancestors.has(n.termId) &&
        !chain.descendants.has(n.termId),
    );
    if (unrelated) {
      expect(getNodeRole(unrelated.termId, edge.to, chain)).toBe('dimmed');
    }
  });

  it('validates domain and warzone filter values without unchecked casts', () => {
    const catalog = getCatalog();
    expect(parseDomainFilter('all', catalog.domains)).toBe('all');
    expect(parseDomainFilter('motion', catalog.domains)).toBe('motion');
    expect(parseDomainFilter('not-a-domain', catalog.domains)).toBe('all');

    expect(parseWarzoneFilter('all', catalog.warzones)).toBe('all');
    expect(parseWarzoneFilter('web', catalog.warzones)).toBe('web');
    expect(parseWarzoneFilter('not-a-warzone', catalog.warzones)).toBe('all');
  });
});
