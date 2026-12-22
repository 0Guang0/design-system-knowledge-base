import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { stripMarkdown } from '../markdown';
import { MarkdownView } from '../MarkdownView';

function renderMarkdown(
  markdown: string,
  knownTermIds: ReadonlySet<string> = new Set()
): string {
  return renderToStaticMarkup(
    createElement(MarkdownView, {
      markdown,
      knownTermIds,
      onNavigateTerm: () => {},
    })
  );
}

describe('MarkdownView observable rendering behavior', () => {
  it('renders relative term links as buttons when known and plain text when unknown', () => {
    const md =
      '参考 [预加载器](./04-浏览器实时运行与性能原理.md#svg-canvas-preloader)';

    const knownHtml = renderMarkdown(md, new Set(['svg-canvas-preloader']));
    expect(knownHtml).toMatch(
      /<button\b[^>]*type="button"[^>]*>预加载器<\/button>/
    );

    const unknownHtml = renderMarkdown(md, new Set());
    expect(unknownHtml).toContain('预加载器');
    expect(unknownHtml).not.toContain('<button');
    expect(unknownHtml).not.toContain('<a ');
  });

  it('preserves bold containing inline code with asterisks without breaking following bold', () => {
    const md =
      "**WebGL2 路线（`import * as THREE from 'three'`）** 与 **GLSL**";
    const html = renderMarkdown(md);

    expect(html).toContain(
      '<strong>WebGL2 路线（<code>import * as THREE from &#x27;three&#x27;</code>）</strong> 与 <strong>GLSL</strong>'
    );
    expect(html).not.toContain('**');
  });

  it('renders a table row containing escaped pipes as 3 cells with unescaped pipe', () => {
    const md = [
      '| 策略 | 实现 | 效果 |',
      '| --- | --- | --- |',
      '| **设备像素比钳位** | 强制 **`renderer.setPixelRatio(Math.min(window.devicePixelRatio \\| 1, 2))`** | 防止掉帧 |',
    ].join('\n');
    const html = renderMarkdown(md);

    const tdMatches = html.match(/<td>[\s\S]*?<\/td>/g) ?? [];
    expect(tdMatches).toHaveLength(3);
    expect(tdMatches[0]).toContain('<strong>设备像素比钳位</strong>');
    expect(tdMatches[1]).toContain('window.devicePixelRatio | 1, 2');
    expect(tdMatches[1]).not.toContain('\\|');
    expect(tdMatches[2]).toContain('防止掉帧');
  });

  it('neutralizes javascript: links while rendering https: links as anchors', () => {
    const md = '[危险链接](javascript:alert(1)) 与 [安全文档](https://example.com)';
    const html = renderMarkdown(md);

    expect(html).toContain('危险链接');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('href="javascript');
    expect(html).not.toMatch(/<a\b[^>]*>危险链接<\/a>/);
    expect(html).toMatch(
      /<a\b[^>]*href="https:\/\/example\.com"[^>]*target="_blank"[^>]*rel="noreferrer noopener"[^>]*>安全文档<\/a>/
    );
  });

  it('strips backticks, bold, and markdown links cleanly in stripMarkdown', () => {
    const raw =
      "**WebGL2 路线（`import * as THREE from 'three'`）** 参见 [性能手册](./04-perf.md#fps) 与 `DPR`";
    expect(stripMarkdown(raw)).toBe(
      "WebGL2 路线（import * as THREE from 'three'） 参见 性能手册 与 DPR"
    );
  });
});
