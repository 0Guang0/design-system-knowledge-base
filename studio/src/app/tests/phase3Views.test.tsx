import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { listChecklistStages } from '../../packages/acceptance-checklist';
import { listCritiqueCases } from '../../packages/critique-lab';
import { getCatalog } from '../../packages/kb-catalog';
import { ChecklistView } from '../ChecklistView';
import { CritiqueLabView, CritiqueStagePreview } from '../CritiqueLabView';
import { stripMarkdown } from '../markdown';

function buildTermDisplayNames() {
  const catalog = getCatalog();
  return new Map(catalog.terms.map((t) => [t.id, stripMarkdown(t.zhName)]));
}

describe('CritiqueLabView & CritiqueStagePreview static render', () => {
  it('renders unified Chinese warzone labels derived from kb-catalog', () => {
    const html = renderToStaticMarkup(
      createElement(CritiqueLabView, {
        masteryRecords: {},
        termDisplayNames: buildTermDisplayNames(),
        onSelectTerm: () => {},
      })
    );

    expect(html).toContain('交互网页');
    expect(html).toContain('3D 数字场景');
    expect(html).not.toContain('critique-badge-warzone">Web<');
    expect(html).not.toContain('critique-badge-warzone">World<');
    expect(html).not.toContain('critique-badge-warzone">Film<');
    expect(html).not.toContain('critique-badge-warzone">Deck<');
    expect(html).not.toContain('critique-badge-warzone">Game<');
  });

  it('locks fixedPrompt on prompt-diff cases before attempt and reveals it when unlocked', () => {
    const promptCase = listCritiqueCases().find((item) =>
      item.sceneType.startsWith('prompt-')
    );
    expect(promptCase).toBeDefined();
    if (!promptCase || !('badPrompt' in promptCase)) return;

    const lockedHtml = renderToStaticMarkup(
      createElement(CritiqueStagePreview, {
        item: promptCase,
        stageMode: 'before',
        revealAfter: false,
        clsSimulated: false,
        onToggleClsSimulated: () => {},
      })
    );

    expect(lockedHtml).toContain(promptCase.badPrompt);
    expect(lockedHtml).toContain(
      '提交诊断、查看解析或切换「修复后对照」以解锁完整修正指令'
    );
    expect(lockedHtml).not.toContain(promptCase.fixedPrompt);

    const unlockedHtml = renderToStaticMarkup(
      createElement(CritiqueStagePreview, {
        item: promptCase,
        stageMode: 'after',
        revealAfter: true,
        clsSimulated: false,
        onToggleClsSimulated: () => {},
      })
    );

    expect(unlockedHtml).toContain(promptCase.fixedPrompt);
    expect(unlockedHtml).not.toContain(
      '提交诊断、查看解析或切换「修复后对照」以解锁完整修正指令'
    );
  });
});

describe('ChecklistView static render', () => {
  it('renders all 5 stage headings and unified Chinese warzone filter buttons', () => {
    const stages = listChecklistStages();
    const html = renderToStaticMarkup(
      createElement(ChecklistView, {
        masteryRecords: {},
        termDisplayNames: buildTermDisplayNames(),
        onSelectTerm: () => {},
      })
    );

    expect(stages).toHaveLength(5);
    for (const stage of stages) {
      expect(html).toContain(stage.title);
    }

    expect(html).toContain('3D 数字场景');
    expect(html).toContain('交互网页');
    expect(html).toContain('影视短片');
    expect(html).toContain('交互演示文稿');
    expect(html).toContain('浏览器小游戏');
  });
});
