import { describe, expect, it } from 'vitest';
import { getCatalog } from '../../kb-catalog';
import {
  CHECKLIST_STORAGE_KEY,
  WARZONE_LABELS,
  createDefaultChecklistState,
  formatChecklistMarkdown,
  isItemRequiredForWarzone,
  listChecklistStages,
  loadChecklistState,
  resetChecklistState,
  setChecklistItemStatus,
  setChecklistProjectName,
  setChecklistWarzone,
  summarizeChecklist,
  type ChecklistItem,
  type ChecklistWarzone,
  type StorageAdapter,
} from '../index';

function activeItemsForWarzone(warzone: ChecklistWarzone): ChecklistItem[] {
  return listChecklistStages().flatMap((stage) =>
    stage.items.filter((item) => isItemRequiredForWarzone(item, warzone)),
  );
}

function createMemoryStorage(): { adapter: StorageAdapter; data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    adapter: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => {
        data.set(key, value);
      },
    },
  };
}

describe('acceptance-checklist package entrypoint', () => {
  it('defines 5 ordered stages with 5 unique Chinese items each (25 total)', () => {
    const stages = listChecklistStages();
    expect(stages.map((s) => s.id)).toEqual(['define', 'skeleton', 'assets', 'motion', 'qa']);
    expect(stages.map((s) => s.order)).toEqual([1, 2, 3, 4, 5]);

    const seenIds = new Set<string>();
    for (const stage of stages) {
      expect(stage.items).toHaveLength(5);
      expect(stage.title.length).toBeGreaterThan(0);
      expect(stage.subtitle.length).toBeGreaterThan(0);
      expect(stage.gateSummary.length).toBeGreaterThan(0);
      for (const item of stage.items) {
        expect(seenIds.has(item.id)).toBe(false);
        seenIds.add(item.id);
        expect(item.title.length).toBeGreaterThan(0);
        expect(item.metric.length).toBeGreaterThan(0);
        expect(item.requiredFor.length).toBeGreaterThan(0);
        expect(item.relatedTermIds.length).toBeGreaterThan(0);
        expect(item.referenceSource.length).toBeGreaterThan(0);
      }
    }
    expect(seenIds.size).toBe(25);
  });

  it('derives WARZONE_LABELS from kb-catalog as the single source of truth', () => {
    const catalogLabels = new Map(getCatalog().warzones.map((wz) => [wz.id, wz.label]));
    expect(WARZONE_LABELS.all).toBe('全部战区');
    expect(WARZONE_LABELS.world).toBe('3D 数字场景');
    expect(WARZONE_LABELS.deck).toBe('交互演示文稿');
    expect(WARZONE_LABELS.game).toBe('浏览器小游戏');
    for (const [id, label] of catalogLabels) {
      expect(WARZONE_LABELS[id]).toBe(label);
    }
  });

  it('cross-checks every relatedTermId against kb-catalog', () => {
    const validTermIds = new Set(getCatalog().terms.map((term) => term.id));
    const missing: string[] = [];

    for (const stage of listChecklistStages()) {
      for (const item of stage.items) {
        for (const termId of item.relatedTermIds) {
          if (!validTermIds.has(termId)) {
            missing.push(`${item.id}:${termId}`);
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });

  it('filters active items by warzone and activates all 25 items for all', () => {
    const allItems = activeItemsForWarzone('all');
    expect(allItems).toHaveLength(25);

    const warzones: ChecklistWarzone[] = ['web', 'world', 'film', 'deck', 'game'];
    for (const warzone of warzones) {
      const active = activeItemsForWarzone(warzone);
      expect(active.length).toBeGreaterThan(0);
      expect(active.length).toBeLessThan(25);
      expect(active.every((item) => isItemRequiredForWarzone(item, warzone))).toBe(true);
    }

    const animatic = allItems.find((item) => item.id === 'skeleton-film-animatic');
    expect(animatic).toBeDefined();
    if (animatic) {
      expect(isItemRequiredForWarzone(animatic, 'all')).toBe(true);
      expect(isItemRequiredForWarzone(animatic, 'film')).toBe(true);
      expect(isItemRequiredForWarzone(animatic, 'web')).toBe(false);
    }
  });

  it('persists, updates immutably, and resets statuses while keeping project metadata', () => {
    const { adapter, data } = createMemoryStorage();
    expect(loadChecklistState(adapter)).toEqual(createDefaultChecklistState());

    const s0 = createDefaultChecklistState();
    const s1 = setChecklistProjectName(s0, '设计系统工作台', adapter);
    const s2 = setChecklistWarzone(s1, 'film', adapter);
    expect(s1.items).toBe(s0.items);
    expect(s2.items).toBe(s1.items);
    const s3 = setChecklistItemStatus(s2, 'define-spine', 'pass', adapter);
    const s4 = setChecklistItemStatus(s3, 'skeleton-film-animatic', 'na', adapter);

    expect(s0).toEqual({ projectName: '', warzone: 'all', items: {} });
    expect(data.has(CHECKLIST_STORAGE_KEY)).toBe(true);

    expect(loadChecklistState(adapter)).toEqual({
      projectName: '设计系统工作台',
      warzone: 'film',
      items: {
        'define-spine': 'pass',
        'skeleton-film-animatic': 'na',
      },
    });

    const reset = resetChecklistState(s4, adapter);
    expect(reset).toEqual({
      projectName: '设计系统工作台',
      warzone: 'film',
      items: {},
    });
    expect(loadChecklistState(adapter)).toEqual(reset);

    // Reset clears checked items belonging to a different warzone too
    const crossWarzone = setChecklistItemStatus(
      setChecklistWarzone(reset, 'world', adapter),
      'skeleton-game-graybox',
      'pass',
      adapter,
    );
    expect(crossWarzone.items).toEqual({ 'skeleton-game-graybox': 'pass' });
    const crossReset = resetChecklistState(crossWarzone, adapter);
    expect(crossReset).toEqual({
      projectName: '设计系统工作台',
      warzone: 'world',
      items: {},
    });
    expect(loadChecklistState(adapter)).toEqual(crossReset);
  });

  it('degrades safely when storage throws or contains corrupted/prototype-pollution data', () => {
    const throwingStorage: StorageAdapter = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(loadChecklistState(throwingStorage)).toEqual(createDefaultChecklistState());
    const afterSet = setChecklistItemStatus(
      createDefaultChecklistState(),
      'define-spine',
      'pass',
      throwingStorage,
    );
    expect(afterSet.items['define-spine']).toBe('pass');
    expect(resetChecklistState(afterSet, throwingStorage)).toEqual({
      projectName: '',
      warzone: 'all',
      items: {},
    });

    const { adapter, data } = createMemoryStorage();
    data.set(CHECKLIST_STORAGE_KEY, '{not-json');
    expect(loadChecklistState(adapter)).toEqual(createDefaultChecklistState());

    for (const raw of ['null', '[]', '"text"', '42']) {
      data.set(CHECKLIST_STORAGE_KEY, raw);
      expect(loadChecklistState(adapter)).toEqual(createDefaultChecklistState());
    }

    for (const corruptItems of [[], null, 'x']) {
      data.set(
        CHECKLIST_STORAGE_KEY,
        JSON.stringify({
          projectName: '坏数据',
          warzone: 'web',
          items: corruptItems,
        }),
      );
      expect(loadChecklistState(adapter)).toEqual({
        projectName: '坏数据',
        warzone: 'web',
        items: {},
      });
    }

    data.set(
      CHECKLIST_STORAGE_KEY,
      JSON.stringify({
        projectName: 123,
        warzone: 'invalid-warzone',
        items: {
          __proto__: 'pass',
          constructor: 'pass',
          prototype: 'na',
          'unknown-id': 'pass',
          'define-spine': 'bad-status',
          'qa-smoke': 'pass',
        },
      }),
    );

    const loaded = loadChecklistState(adapter);
    expect(loaded).toEqual({
      projectName: '',
      warzone: 'all',
      items: { 'qa-smoke': 'pass' },
    });
    expect(Object.prototype.hasOwnProperty.call(loaded.items, '__proto__')).toBe(false);

    const afterIgnored = setChecklistItemStatus(loaded, 'non-existent', 'pass', adapter);
    expect(afterIgnored.items).toEqual({ 'qa-smoke': 'pass' });

    let setItemCalls = 0;
    const spyStorage: StorageAdapter = {
      getItem: () => null,
      setItem: () => {
        setItemCalls += 1;
      },
    };
    expect(setChecklistItemStatus(loaded, '__proto__', 'pass', spyStorage).items).toEqual({
      'qa-smoke': 'pass',
    });
    expect(setChecklistItemStatus(loaded, 'non-existent', 'pass', spyStorage).items).toEqual({
      'qa-smoke': 'pass',
    });
    expect(setItemCalls).toBe(0);
  });

  it('summarizes active progress per stage and overall', () => {
    const { adapter } = createMemoryStorage();
    let state = setChecklistWarzone(createDefaultChecklistState(), 'film', adapter);
    const filmItems = activeItemsForWarzone('film');
    const filmCount = filmItems.length;

    state = setChecklistItemStatus(state, 'define-spine', 'pass', adapter);
    state = setChecklistItemStatus(state, 'skeleton-film-animatic', 'na', adapter);
    // Item NOT required for film must not skew film totals
    state = setChecklistItemStatus(state, 'skeleton-gestalt-spacing', 'pass', adapter);

    const summary = summarizeChecklist(state);
    expect(summary.total).toBe(filmCount);
    expect(summary.passed).toBe(1);
    expect(summary.na).toBe(1);
    expect(summary.remaining).toBe(filmCount - 2);
    expect(summary.completionPercent).toBe(Math.round((2 / filmCount) * 100));

    const skeletonStage = summary.stages.find((s) => s.stageId === 'skeleton');
    expect(skeletonStage).toEqual({
      stageId: 'skeleton',
      total: 1,
      passed: 0,
      na: 1,
      remaining: 0,
      completed: true,
    });

    const worldSummary = summarizeChecklist(
      setChecklistWarzone(createDefaultChecklistState(), 'world', adapter),
    );
    expect(worldSummary.stages.find((s) => s.stageId === 'skeleton')).toEqual({
      stageId: 'skeleton',
      total: 0,
      passed: 0,
      na: 0,
      remaining: 0,
      completed: false,
    });

    const deckSummary = summarizeChecklist(
      setChecklistWarzone(createDefaultChecklistState(), 'deck', adapter),
    );
    expect(deckSummary.stages.find((s) => s.stageId === 'assets')).toEqual({
      stageId: 'assets',
      total: 0,
      passed: 0,
      na: 0,
      remaining: 0,
      completed: false,
    });

    // 100% completion across a warzone
    let completeState = setChecklistWarzone(createDefaultChecklistState(), 'web', adapter);
    for (const item of activeItemsForWarzone('web')) {
      completeState = setChecklistItemStatus(completeState, item.id, 'pass', adapter);
    }
    const completeSummary = summarizeChecklist(completeState);
    expect(completeSummary.completionPercent).toBe(100);
    expect(completeSummary.remaining).toBe(0);
    expect(completeSummary.passed).toBe(completeSummary.total);
    expect(
      completeSummary.stages
        .filter((stage) => stage.total > 0)
        .every((stage) => stage.completed),
    ).toBe(true);
  });

  it('formats a copy-ready Chinese Markdown report matching active warzone and statuses', () => {
    const { adapter } = createMemoryStorage();
    let state = setChecklistProjectName(createDefaultChecklistState(), '', adapter);
    state = setChecklistWarzone(state, 'world', adapter);
    state = setChecklistItemStatus(state, 'define-spine', 'pass', adapter);
    state = setChecklistItemStatus(state, 'assets-bevel', 'na', adapter);
    // Checked item from another warzone must be excluded when exporting 'world'
    state = setChecklistItemStatus(state, 'skeleton-film-animatic', 'pass', adapter);

    const md = formatChecklistMarkdown(state);
    expect(md).toContain('# 5 阶段验收清单 · 未命名项目');
    expect(md).toContain('3D 数字场景 (`world`)');
    expect(md).toContain('## 阶段 1 · 定义与范围冻结（Define & Scope Lock）');
    expect(md).toContain('## 阶段 5 · 客观验收与合规（QA Telemetry & Rights）');
    expect(md).toContain('- [x] **Spine 唯一核心主张**');
    expect(md).toContain('- [~] (不适用) **硬表面微倒角（禁用裸 BoxGeometry）**');
    expect(md).toContain('- [ ] **Rights 公开发布版权合规三查**');
    expect(md).toContain('（本战区无必选验收项）');
    expect(md).not.toContain('短片低采样 Animatic 预演');

    // Whitespace-only project name falls back to 未命名项目
    const whitespaceMd = formatChecklistMarkdown(
      setChecklistProjectName(state, '   \t  ', adapter),
    );
    expect(whitespaceMd).toContain('# 5 阶段验收清单 · 未命名项目');

    // Custom project name and 'all' warzone include all 25 items
    let allState = setChecklistProjectName(createDefaultChecklistState(), '演示项目 Alpha', adapter);
    allState = setChecklistWarzone(allState, 'all', adapter);
    allState = setChecklistItemStatus(allState, 'skeleton-film-animatic', 'pass', adapter);
    const allMd = formatChecklistMarkdown(allState);
    expect(allMd).toContain('# 5 阶段验收清单 · 演示项目 Alpha');
    expect(allMd).toContain('全部战区 (`all`)');
    expect(allMd).toContain('- [x] **短片低采样 Animatic 预演**');
    expect(allMd).toContain('合计 25');
    expect(allMd).not.toContain('（本战区无必选验收项）');
  });
});
