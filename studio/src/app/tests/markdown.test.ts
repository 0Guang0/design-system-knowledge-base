import { describe, expect, it } from 'vitest';
import {
  extractTermAnchor,
  isSafeExternalUrl,
  parseInlineTokens,
  splitTableCells,
  stripMarkdown,
} from '../markdown';

describe('markdown parser helpers', () => {
  it('resolves relative NN-*.md#anchor and learn/...md#anchor links', () => {
    expect(
      extractTermAnchor('./04-浏览器实时运行与性能原理.md#svg-canvas-preloader')
    ).toBe('svg-canvas-preloader');
    expect(extractTermAnchor('learn/01-layout.md#gestalt-proximity')).toBe(
      'gestalt-proximity'
    );
    expect(extractTermAnchor('#coyote-time')).toBe('coyote-time');
    expect(
      extractTermAnchor('https://example.com/guide.md#not-internal')
    ).toBeUndefined();
  });

  it('preserves bold containing backtick code with * without corrupting following bold', () => {
    const input =
      "**WebGL2 路线（`import * as THREE from 'three'`）** 与 **GLSL**";
    const tokens = parseInlineTokens(input);

    expect(tokens).toEqual([
      {
        kind: 'strong',
        children: [
          { kind: 'text', value: 'WebGL2 路线（' },
          { kind: 'code', value: "import * as THREE from 'three'" },
          { kind: 'text', value: '）' },
        ],
      },
      { kind: 'text', value: ' 与 ' },
      {
        kind: 'strong',
        children: [{ kind: 'text', value: 'GLSL' }],
      },
    ]);
  });

  it('splits table rows on unescaped pipes only and unescapes \\| to |', () => {
    const row =
      '| **设备像素比钳位** | 强制 **`renderer.setPixelRatio(Math.min(window.devicePixelRatio \\| 1, 2))`** | 防止掉帧 |';
    const cells = splitTableCells(row);

    expect(cells).toHaveLength(3);
    expect(cells[0]).toBe('**设备像素比钳位**');
    expect(cells[1]).toBe(
      '强制 **`renderer.setPixelRatio(Math.min(window.devicePixelRatio | 1, 2))`**'
    );
    expect(cells[2]).toBe('防止掉帧');
  });

  it('rejects unsafe external URLs such as javascript:', () => {
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('  JavaScript:void(0)')).toBe(false);
    expect(isSafeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe(
      false
    );
    expect(isSafeExternalUrl('https://example.com')).toBe(true);
    expect(isSafeExternalUrl('http://example.com/path')).toBe(true);
  });

  it('strips backticks, bold, and markdown links cleanly in stripMarkdown', () => {
    const raw =
      "**WebGL2 路线（`import * as THREE from 'three'`）** 参见 [性能手册](./04-perf.md#fps) 与 `DPR`";
    expect(stripMarkdown(raw)).toBe(
      "WebGL2 路线（import * as THREE from 'three'） 参见 性能手册 与 DPR"
    );
  });
});
