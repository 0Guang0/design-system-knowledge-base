export type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'br' }
  | { kind: 'code'; value: string }
  | { kind: 'strong'; children: InlineToken[] }
  | { kind: 'em'; children: InlineToken[] }
  | { kind: 'link'; label: string; href: string };

export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { kind: 'code'; language: string; code: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'blockquote'; lines: string[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'paragraph'; text: string };

const ANCHOR_TAG_RE = /<a\s+[^>]*id=["'][^"']+["'][^>]*>\s*<\/a>/gi;
const BR_RE = /^<br\s*\/?>/i;
const LINK_RE = /^\[([^\]]+)\]\(([^)]+)\)/;
const HEADING_RE = /^(#{1,4})\s+(.+)$/;
const UL_ITEM_RE = /^\s*[-*+]\s+(.+)$/;
const OL_ITEM_RE = /^\s*\d+\.\s+(.+)$/;
const BLOCKQUOTE_RE = /^>\s?(.*)$/;
const TABLE_SEP_RE = /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/;

export function stripRawAnchors(input: string): string {
  return input.replace(ANCHOR_TAG_RE, '');
}

export function extractTermAnchor(href: string): string | undefined {
  const trimmed = href.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return undefined;
  }
  if (trimmed.startsWith('#')) {
    const id = trimmed.slice(1).trim();
    return id.length > 0 ? id : undefined;
  }
  const mdMatch = /(?:^|\/)(?:learn\/)?[^#]+\.md#([a-z0-9-]+)$/i.exec(trimmed);
  if (mdMatch?.[1]) {
    return mdMatch[1];
  }
  return undefined;
}

export function isSafeExternalUrl(href: string): boolean {
  const trimmed = href.trim().toLowerCase();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

export function splitTableCells(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) {
    s = s.slice(1);
  }
  if (s.endsWith('|')) {
    let backslashes = 0;
    for (let k = s.length - 2; k >= 0 && s[k] === '\\'; k--) {
      backslashes++;
    }
    if (backslashes % 2 === 0) {
      s = s.slice(0, -1);
    }
  }

  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] ?? '';
    if (ch === '\\' && s[i + 1] === '|') {
      current += '|';
      i++;
    } else if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes('|') && trimmed.length > 1;
}

/**
 * Find closing delimiter (`**` or `*`) while skipping over inline `` `code` ``
 * spans so literal asterisks inside code never break surrounding emphasis.
 */
function findClosingDelim(s: string, from: number, delim: '**' | '*'): number {
  let i = from;
  while (i < s.length) {
    if (s[i] === '`') {
      const endTick = s.indexOf('`', i + 1);
      if (endTick !== -1) {
        i = endTick + 1;
        continue;
      }
    }
    if (delim === '*' && s[i] === '\n') {
      return -1;
    }
    if (s.startsWith(delim, i)) {
      return i;
    }
    i++;
  }
  return -1;
}

function pushText(tokens: InlineToken[], value: string): void {
  if (!value) {
    return;
  }
  const prev = tokens[tokens.length - 1];
  if (prev?.kind === 'text') {
    prev.value += value;
  } else {
    tokens.push({ kind: 'text', value });
  }
}

export function parseInlineTokens(raw: string): InlineToken[] {
  const s = stripRawAnchors(raw);
  const tokens: InlineToken[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i] ?? '';

    if (ch === '`') {
      const endTick = s.indexOf('`', i + 1);
      if (endTick !== -1 && endTick > i + 1) {
        tokens.push({ kind: 'code', value: s.slice(i + 1, endTick) });
        i = endTick + 1;
        continue;
      }
      pushText(tokens, ch);
      i++;
      continue;
    }

    if (ch === '<') {
      const brMatch = BR_RE.exec(s.slice(i));
      if (brMatch) {
        tokens.push({ kind: 'br' });
        i += brMatch[0].length;
        continue;
      }
      pushText(tokens, ch);
      i++;
      continue;
    }

    if (ch === '*' && s[i + 1] === '*') {
      const close = findClosingDelim(s, i + 2, '**');
      if (close > i + 2) {
        tokens.push({
          kind: 'strong',
          children: parseInlineTokens(s.slice(i + 2, close)),
        });
        i = close + 2;
        continue;
      }
      pushText(tokens, '**');
      i += 2;
      continue;
    }

    if (ch === '*') {
      const close = findClosingDelim(s, i + 1, '*');
      if (close > i + 1) {
        tokens.push({
          kind: 'em',
          children: parseInlineTokens(s.slice(i + 1, close)),
        });
        i = close + 1;
        continue;
      }
      pushText(tokens, ch);
      i++;
      continue;
    }

    if (ch === '[') {
      const linkMatch = LINK_RE.exec(s.slice(i));
      if (linkMatch?.[1] !== undefined && linkMatch[2] !== undefined) {
        tokens.push({
          kind: 'link',
          label: linkMatch[1],
          href: linkMatch[2],
        });
        i += linkMatch[0].length;
        continue;
      }
      pushText(tokens, ch);
      i++;
      continue;
    }

    let end = i + 1;
    while (end < s.length) {
      const next = s[end] ?? '';
      if (next === '`' || next === '<' || next === '*' || next === '[') {
        break;
      }
      end++;
    }
    pushText(tokens, s.slice(i, end));
    i = end;
  }

  return tokens;
}

function tokensToPlainText(tokens: InlineToken[]): string {
  let out = '';
  for (const tok of tokens) {
    switch (tok.kind) {
      case 'text':
      case 'code':
        out += tok.value;
        break;
      case 'br':
        out += ' ';
        break;
      case 'strong':
      case 'em':
        out += tokensToPlainText(tok.children);
        break;
      case 'link':
        out += tok.label;
        break;
      default: {
        const _exhaustive: never = tok;
        return _exhaustive;
      }
    }
  }
  return out;
}

export function stripMarkdown(text: string): string {
  const noListMarkers = stripRawAnchors(text).replace(/^\s*[-*+]\s+/gm, '');
  const plain = tokensToPlainText(parseInlineTokens(noListMarkers));
  return plain.replace(/`/g, '').replace(/\s+/g, ' ').trim();
}

export function parseBlocks(markdown: string): Block[] {
  const lines = stripRawAnchors(markdown).replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (trimmed === '') {
      i++;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```')) {
        codeLines.push(lines[i] ?? '');
        i++;
      }
      if (i < lines.length) {
        i++;
      }
      blocks.push({ kind: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    const headingMatch = HEADING_RE.exec(trimmed);
    if (headingMatch?.[1] && headingMatch[2]) {
      const hashLen = headingMatch[1].length;
      const level: 1 | 2 | 3 | 4 =
        hashLen === 1 ? 1 : hashLen === 2 ? 2 : hashLen === 3 ? 3 : 4;
      blocks.push({ kind: 'heading', level, text: headingMatch[2].trim() });
      i++;
      continue;
    }

    const nextLine = lines[i + 1] ?? '';
    if (isTableRow(line) && TABLE_SEP_RE.test(nextLine)) {
      const headers = splitTableCells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isTableRow(lines[i] ?? '')) {
        rows.push(splitTableCells(lines[i] ?? ''));
        i++;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }

    if (BLOCKQUOTE_RE.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && BLOCKQUOTE_RE.test((lines[i] ?? '').trim())) {
        const m = BLOCKQUOTE_RE.exec((lines[i] ?? '').trim());
        quoteLines.push(m?.[1] ?? '');
        i++;
      }
      blocks.push({ kind: 'blockquote', lines: quoteLines });
      continue;
    }

    if (UL_ITEM_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length && UL_ITEM_RE.test(lines[i] ?? '')) {
        const m = UL_ITEM_RE.exec(lines[i] ?? '');
        if (m?.[1]) {
          items.push(m[1]);
        }
        i++;
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }

    if (OL_ITEM_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length && OL_ITEM_RE.test(lines[i] ?? '')) {
        const m = OL_ITEM_RE.exec(lines[i] ?? '');
        if (m?.[1]) {
          items.push(m[1]);
        }
        i++;
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i] ?? '';
      const curTrim = cur.trim();
      if (
        curTrim === '' ||
        curTrim.startsWith('```') ||
        HEADING_RE.test(curTrim) ||
        BLOCKQUOTE_RE.test(curTrim) ||
        UL_ITEM_RE.test(cur) ||
        OL_ITEM_RE.test(cur) ||
        (isTableRow(cur) && TABLE_SEP_RE.test(lines[i + 1] ?? ''))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ kind: 'paragraph', text: paraLines.join(' ') });
    }
  }

  return blocks;
}
