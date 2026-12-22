import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  getCatalog,
  getTermById,
  type WarzoneSpec,
} from '../../packages/kb-catalog';
import { stripMarkdown } from '../markdown';
import {
  assemblePlainPrompt,
  buildPromptSegments,
  createInitialPickerDraft,
  hasUnfilledPlaceholder,
  isWarzoneDraftDirty,
} from '../pickerModel';
import { PromptPickerView } from '../PromptPickerView';

function buildTermDisplayNames(
  terms: ReturnType<typeof getCatalog>['terms']
): ReadonlyMap<string, string> {
  return new Map(terms.map((t) => [t.id, stripMarkdown(t.zhName)]));
}

describe('buildPromptSegments', () => {
  it('keeps spans before and after a placeholder intact when topic is empty or filled', () => {
    const body = '使用 WebGL2 为 <填入产品> 实现 PBR 材质';
    const placeholder = '<填入产品>';
    const webglStart = body.indexOf('WebGL2');
    const pbrStart = body.indexOf('PBR');
    const spans = [
      { start: webglStart, end: webglStart + 'WebGL2'.length, termId: 'webgl2' },
      { start: pbrStart, end: pbrStart + 'PBR'.length, termId: 'pbr' },
    ];

    const emptySegments = buildPromptSegments(body, spans, placeholder, '   ');
    expect(emptySegments).toEqual([
      { kind: 'text', text: '使用 ' },
      { kind: 'term', text: 'WebGL2', termId: 'webgl2' },
      { kind: 'text', text: ' 为 ' },
      { kind: 'topic', text: '<填入产品>', filled: false },
      { kind: 'text', text: ' 实现 ' },
      { kind: 'term', text: 'PBR', termId: 'pbr' },
      { kind: 'text', text: ' 材质' },
    ]);
    expect(emptySegments.map((s) => s.text).join('')).toBe(body);

    const filledSegments = buildPromptSegments(
      body,
      spans,
      placeholder,
      '咖啡豆订阅站'
    );
    expect(filledSegments).toEqual([
      { kind: 'text', text: '使用 ' },
      { kind: 'term', text: 'WebGL2', termId: 'webgl2' },
      { kind: 'text', text: ' 为 ' },
      { kind: 'topic', text: '咖啡豆订阅站', filled: true },
      { kind: 'text', text: ' 实现 ' },
      { kind: 'term', text: 'PBR', termId: 'pbr' },
      { kind: 'text', text: ' 材质' },
    ]);
    expect(filledSegments.map((s) => s.text).join('')).toBe(
      '使用 WebGL2 为 咖啡豆订阅站 实现 PBR 材质'
    );
  });

  it('drops spans that overlap a placeholder while preserving non-overlapping spans', () => {
    const body = 'A <THEME> B';
    const placeholder = '<THEME>';
    const spans = [
      { start: 0, end: 1, termId: 'a' },
      { start: 3, end: 6, termId: 'overlap' },
      { start: 10, end: 11, termId: 'b' },
    ];

    const segments = buildPromptSegments(body, spans, placeholder, '星舰');
    expect(segments).toEqual([
      { kind: 'term', text: 'A', termId: 'a' },
      { kind: 'text', text: ' ' },
      { kind: 'topic', text: '星舰', filled: true },
      { kind: 'text', text: ' ' },
      { kind: 'term', text: 'B', termId: 'b' },
    ]);
  });

  it('handles repeated placeholders and prefers earliest longest span when term spans overlap', () => {
    const body = '为 <T> 构建交互动画并在 <T> 中保持帧率';
    const placeholder = '<T>';
    const firstTermStart = body.indexOf('交互动画');
    const spans = [
      // Shorter span inside a longer span starting at the same index
      { start: firstTermStart, end: firstTermStart + 2, termId: 'short-dup' },
      { start: firstTermStart, end: firstTermStart + 4, termId: 'long-win' },
      // Overlapping span starting in the middle of the accepted span
      { start: firstTermStart + 2, end: firstTermStart + 6, termId: 'mid-overlap' },
      // Out-of-bounds / empty spans should be dropped
      { start: -1, end: 2, termId: 'neg' },
      { start: 5, end: 5, termId: 'empty' },
      { start: 0, end: body.length + 10, termId: 'oob' },
    ];

    const segments = buildPromptSegments(body, spans, placeholder, '星河图谱');
    expect(segments).toEqual([
      { kind: 'text', text: '为 ' },
      { kind: 'topic', text: '星河图谱', filled: true },
      { kind: 'text', text: ' 构建' },
      { kind: 'term', text: '交互动画', termId: 'long-win' },
      { kind: 'text', text: '并在 ' },
      { kind: 'topic', text: '星河图谱', filled: true },
      { kind: 'text', text: ' 中保持帧率' },
    ]);
    expect(segments.map((s) => s.text).join('')).toBe(
      '为 星河图谱 构建交互动画并在 星河图谱 中保持帧率'
    );
  });
});

describe('assemblePlainPrompt', () => {
  const sampleWarzone: WarzoneSpec = {
    id: 'web',
    label: '交互网页',
    file: 'guides/01.md',
    placeholder: '<填入主题>',
    placeholderLabel: '主题',
    base: [
      { note: '目标', body: '制作 <填入主题> 落地页', spans: [], termIds: [] },
      { note: '性能', body: '保持 60fps', spans: [], termIds: [] },
    ],
    groups: [
      {
        id: 'style',
        label: '画风',
        options: [
          {
            id: 'editorial',
            title: '纸媒极简',
            note: '克制排版',
            body: '采用温暖纸张底色',
            spans: [],
            termIds: [],
          },
          {
            id: 'dark',
            title: '精密深色',
            note: '工程仪表感',
            body: '采用深色低对比网格',
            spans: [],
            termIds: [],
          },
        ],
      },
      {
        id: 'delivery',
        label: '交付',
        options: [
          {
            id: 'single',
            title: '单文件',
            note: '离线打开',
            body: '打包为单个 HTML',
            spans: [],
            termIds: [],
          },
        ],
      },
    ],
  };

  it('substitutes topic, falls back to first option per group, and toggles [note] prefixes', () => {
    const withoutNotes = assemblePlainPrompt(
      sampleWarzone,
      '气候图谱',
      { style: 'dark' },
      false
    );
    expect(withoutNotes).toBe(
      [
        '制作 气候图谱 落地页',
        '保持 60fps',
        '采用深色低对比网格',
        '打包为单个 HTML',
      ].join('\n')
    );

    const withNotes = assemblePlainPrompt(
      sampleWarzone,
      '   ',
      { style: 'editorial' },
      true
    );
    expect(withNotes).toBe(
      [
        '[目标] 制作 <填入主题> 落地页',
        '[性能] 保持 60fps',
        '[克制排版] 采用温暖纸张底色',
        '[离线打开] 打包为单个 HTML',
      ].join('\n')
    );
  });

  it('preserves literal $& and $$ tokens in topic without replacement expansion', () => {
    const output = assemblePlainPrompt(
      sampleWarzone,
      '价格 $$100 & $& 特惠',
      {},
      false
    );
    expect(output.split('\n')[0]).toBe('制作 价格 $$100 & $& 特惠 落地页');
  });
});

describe('hasUnfilledPlaceholder', () => {
  const warzoneWithPlaceholder: WarzoneSpec = {
    id: 'web',
    label: '交互网页',
    file: 'guides/01.md',
    placeholder: '<填入主题>',
    placeholderLabel: '主题',
    base: [
      { note: '目标', body: '制作 <填入主题> 落地页', spans: [], termIds: [] },
    ],
    groups: [
      {
        id: 'mode',
        label: '模式',
        options: [
          {
            id: 'basic',
            title: '基础',
            note: '',
            body: '保持简洁',
            spans: [],
            termIds: [],
          },
          {
            id: 'custom',
            title: '扩展',
            note: '',
            body: '针对 <填入主题> 增加说明',
            spans: [],
            termIds: [],
          },
        ],
      },
    ],
  };

  it('returns true when topic is blank or whitespace and placeholder appears in assembled rows', () => {
    expect(hasUnfilledPlaceholder(warzoneWithPlaceholder, '')).toBe(true);
    expect(hasUnfilledPlaceholder(warzoneWithPlaceholder, '   ')).toBe(true);
  });

  it('returns false when user enters a topic that replaces the placeholder', () => {
    expect(hasUnfilledPlaceholder(warzoneWithPlaceholder, '气候图谱')).toBe(false);
  });

  it('returns false when no assembled row contains the placeholder or placeholder is empty', () => {
    const noMatch: WarzoneSpec = {
      ...warzoneWithPlaceholder,
      base: [{ note: '固定', body: '保持 60fps', spans: [], termIds: [] }],
    };
    expect(hasUnfilledPlaceholder(noMatch, '')).toBe(false);
    expect(hasUnfilledPlaceholder(noMatch, '', { mode: 'custom' })).toBe(true);
    expect(
      hasUnfilledPlaceholder({ ...warzoneWithPlaceholder, placeholder: '' }, '')
    ).toBe(false);
  });
});

describe('isWarzoneDraftDirty', () => {
  it('returns false for a fresh draft or when only another warzone is dirty', () => {
    const clean = createInitialPickerDraft([]);
    expect(isWarzoneDraftDirty(clean, 'web')).toBe(false);

    const otherDirty = {
      ...clean,
      topicsByWarzone: { film: '短片分镜' },
      selectionsByWarzone: { film: { camera: 'wide' } },
    };
    expect(isWarzoneDraftDirty(otherDirty, 'web')).toBe(false);
    expect(isWarzoneDraftDirty(otherDirty, 'film')).toBe(true);
  });

  it('returns true when the warzone has a topic or option selection', () => {
    const withTopic = {
      ...createInitialPickerDraft([]),
      topicsByWarzone: { web: '咖啡站' },
    };
    expect(isWarzoneDraftDirty(withTopic, 'web')).toBe(true);

    const withSelection = {
      ...createInitialPickerDraft([]),
      selectionsByWarzone: { web: { style: 'dark' } },
    };
    expect(isWarzoneDraftDirty(withSelection, 'web')).toBe(true);

    const withEmptySelectionMap = {
      ...createInitialPickerDraft([]),
      selectionsByWarzone: { web: {} },
    };
    expect(isWarzoneDraftDirty(withEmptySelectionMap, 'web')).toBe(false);
  });
});

describe('PromptPickerView static render', () => {
  it('renders all 5 warzone tabs, inline term chips, and referenced term strip from the real catalog', () => {
    const catalog = getCatalog();
    const html = renderToStaticMarkup(
      createElement(PromptPickerView, {
        warzones: catalog.warzones,
        masteryRecords: {
          'zero-cls': 'practiced',
          'mobile-a11y': 'understood',
        },
        termDisplayNames: buildTermDisplayNames(catalog.terms),
        draft: createInitialPickerDraft(catalog.warzones),
        onDraftChange: () => {},
        onSelectTerm: () => {},
      })
    );

    for (const wz of catalog.warzones) {
      expect(html).toContain(wz.label);
    }

    const tabs = html.match(/<button[^>]*role="tab"[^>]*>/g) ?? [];
    expect(tabs).toHaveLength(5);
    expect(tabs.filter((t) => t.includes('aria-selected="true"'))).toHaveLength(1);

    // Inactive tabs must not expose dangling aria-controls pointers
    const ariaControlsCount = (html.match(/aria-controls="/g) ?? []).length;
    expect(ariaControlsCount).toBe(1);

    expect(html).toContain('role="status"');
    expect(html).toContain('保留 [中文说明] 标签');
    expect(html).toContain('一键复制发令卡');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>重置本战区<\/button>/);
    expect(html).toContain('本卡涉及术语 · 点击查看四层详解');
    expect(html).toContain('点击查看详解');
    expect(html).not.toContain('右侧');
  });

  it('renders an empty state when warzones is empty', () => {
    const html = renderToStaticMarkup(
      createElement(PromptPickerView, {
        warzones: [],
        masteryRecords: {},
        termDisplayNames: new Map(),
        draft: createInitialPickerDraft([]),
        onDraftChange: () => {},
        onSelectTerm: () => {},
      })
    );

    expect(html).toContain('暂无可用战区发令卡数据。');
  });

  it('renders svg-canvas-preloader display name without literal backticks', () => {
    const term = getTermById('svg-canvas-preloader');
    expect(term).toBeDefined();
    if (!term) return;

    const syntheticWarzone: WarzoneSpec = {
      id: 'web',
      label: '测试战区',
      file: 'guides/test.md',
      placeholder: '<主题>',
      placeholderLabel: '主题',
      base: [
        {
          note: '预加载',
          body: '请参考预加载策略',
          spans: [{ start: 3, end: 6, termId: term.id }],
          termIds: [term.id],
        },
      ],
      groups: [],
    };

    const html = renderToStaticMarkup(
      createElement(PromptPickerView, {
        warzones: [syntheticWarzone],
        masteryRecords: {},
        termDisplayNames: buildTermDisplayNames([term]),
        draft: createInitialPickerDraft([syntheticWarzone]),
        onDraftChange: () => {},
        onSelectTerm: () => {},
      })
    );

    expect(html).toContain('SVG vs Canvas 2D、autoReset 剖析陷阱与预加载');
    expect(html).not.toContain('`autoReset`');
  });
});
