import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getCatalog, type WarzoneSpec } from '../../packages/kb-catalog';
import {
  PromptPickerView,
  assemblePlainPrompt,
  buildPromptSegments,
} from '../PromptPickerView';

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
});

describe('assemblePlainPrompt', () => {
  const sampleWarzone: WarzoneSpec = {
    id: 'web',
    label: '交互网页',
    file: 'guides/01.md',
    baseCount: 2,
    optionCount: 3,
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
        onSelectTerm: () => {},
      })
    );

    for (const wz of catalog.warzones) {
      expect(html).toContain(wz.label);
    }

    const tabCount = (html.match(/role="tab"/g) ?? []).length;
    expect(tabCount).toBe(5);

    expect(html).toContain('class="prompt-term-chip"');
    expect(html).toContain('class="picker-ref-chip ');
    expect(html).toContain('保留 [中文说明] 标签');
    expect(html).toContain('一键复制发令卡');
    expect(html).toContain('重置本战区');
    expect(html).toContain('本卡涉及术语 · 点击查看四层详解');
  });
});
