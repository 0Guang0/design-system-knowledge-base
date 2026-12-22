import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getCatalog, getTermById } from '../../packages/kb-catalog';
import type { MasteryLevel } from '../../packages/mastery';
import { buildSkillGraph, getRecommendedNext } from '../../packages/skill-graph';
import { stripMarkdown } from '../markdown';
import { SkillTreeView } from '../SkillTreeView';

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
    const nodeMatches = html.match(/class="skill-node"/g) ?? [];
    expect(nodeMatches).toHaveLength(graph.connectedCount);

    // Standalone section is hidden by default
    expect(html).not.toContain('class="skill-standalone-section"');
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

    expect(html).toContain('已实战 <strong>1</strong>');
    expect(html).toContain('已懂 <strong>1</strong>');
    expect(html).toContain(
      `未了解 <strong>${catalog.terms.length - 2}</strong>`,
    );
    expect(html).toContain(
      `data-term-id="${practicedNode.termId}" data-tier="${practicedNode.tier}" data-mastery="practiced"`,
    );
    expect(html).toContain(
      `data-term-id="${understoodNode.termId}" data-tier="${understoodNode.tier}" data-mastery="understood"`,
    );
    expect(html).toContain('<span class="skill-sandbox-tag">沙盒</span>');
  });

  it('shows completion state when all terms are practiced', () => {
    const catalog = getCatalog();
    const allPracticed: Record<string, MasteryLevel> = {};
    for (const term of catalog.terms) {
      allPracticed[term.id] = 'practiced';
    }

    const html = renderSkillTree(allPracticed);
    expect(html).toContain(`已实战 <strong>${catalog.terms.length}</strong>`);
    expect(html).toContain('已懂 <strong>0</strong>');
    expect(html).toContain('未了解 <strong>0</strong>');
    expect(html).toContain('均已标记为「已实战用过」');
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
        onSelectTerm: () => {},
      }),
    );

    expect(html).toContain('class="skill-empty-board"');
    expect(html).toContain('暂无依赖脉络节点数据');
  });

  it('strips raw markdown backticks from svg-canvas-preloader zhName in SSR output', () => {
    const target = getTermById('svg-canvas-preloader');
    expect(target).toBeDefined();
    if (!target) return;

    const html = renderSkillTree();
    expect(html).not.toContain('`');
    expect(html).toContain('class="mastery-dot is-');
    expect(html).toContain(stripMarkdown(target.zhName));
  });
});
