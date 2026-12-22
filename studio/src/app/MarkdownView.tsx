import { Fragment, type ReactNode } from 'react';

export interface MarkdownViewProps {
  markdown: string;
  onNavigateTerm?: (termId: string) => void;
  knownTermIds?: ReadonlySet<string>;
}

const ANCHOR_TAG_RE = /<a\s+[^>]*id=["'][^"']+["'][^>]*>\s*<\/a>/gi;
const INLINE_TOKEN_RE =
  /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\)|<br\s*\/?>)/gi;
const HEADING_RE = /^(#{1,4})\s+(.+)$/;
const UL_ITEM_RE = /^\s*[-*+]\s+(.+)$/;
const OL_ITEM_RE = /^\s*\d+\.\s+(.+)$/;
const BLOCKQUOTE_RE = /^>\s?(.*)$/;
const TABLE_SEP_RE = /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/;

function stripRawAnchors(input: string): string {
  return input.replace(ANCHOR_TAG_RE, '');
}

function extractTermAnchor(href: string): string | undefined {
  const trimmed = href.trim();
  if (trimmed.startsWith('#')) {
    const id = trimmed.slice(1).trim();
    return id.length > 0 ? id : undefined;
  }
  const learnMatch = /(?:^|\/)learn\/[^#]+#([a-z0-9-]+)$/i.exec(trimmed);
  if (learnMatch?.[1]) {
    return learnMatch[1];
  }
  return undefined;
}

function isSafeExternalUrl(href: string): boolean {
  const trimmed = href.trim().toLowerCase();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

function parseLink(token: string): { label: string; href: string } | undefined {
  if (!token.startsWith('[')) {
    return undefined;
  }
  const splitIdx = token.indexOf('](');
  if (splitIdx === -1 || !token.endsWith(')')) {
    return undefined;
  }
  return {
    label: token.slice(1, splitIdx),
    href: token.slice(splitIdx + 2, -1),
  };
}

function renderInline(
  raw: string,
  keyPrefix: string,
  onNavigateTerm?: (termId: string) => void,
  knownTermIds?: ReadonlySet<string>
): ReactNode[] {
  const text = stripRawAnchors(raw);
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let tokenIdx = 0;

  for (const match of text.matchAll(INLINE_TOKEN_RE)) {
    const index = match.index ?? 0;
    const token = match[0];
    if (index > lastIndex) {
      nodes.push(text.slice(lastIndex, index));
    }

    const key = `${keyPrefix}-${tokenIdx++}`;
    if (/^<br\s*\/?>$/i.test(token)) {
      nodes.push(<br key={key} />);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key}>
          {renderInline(token.slice(2, -2), key, onNavigateTerm, knownTermIds)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key}>
          {renderInline(token.slice(1, -1), key, onNavigateTerm, knownTermIds)}
        </em>
      );
    } else {
      const link = parseLink(token);
      if (link) {
        const termAnchor = extractTermAnchor(link.href);
        const canNavigate =
          termAnchor !== undefined &&
          onNavigateTerm !== undefined &&
          (knownTermIds === undefined || knownTermIds.has(termAnchor));
        if (canNavigate && termAnchor) {
          nodes.push(
            <button
              key={key}
              type="button"
              className="md-term-link"
              onClick={() => onNavigateTerm(termAnchor)}
            >
              {link.label}
            </button>
          );
        } else if (isSafeExternalUrl(link.href)) {
          nodes.push(
            <a
              key={key}
              href={link.href}
              className="md-ext-link"
              target="_blank"
              rel="noreferrer noopener"
            >
              {link.label}
            </a>
          );
        } else {
          nodes.push(
            <span key={key} className="md-link-text">
              {link.label}
            </span>
          );
        }
      } else {
        nodes.push(token);
      }
    }

    lastIndex = index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function splitTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes('|') && trimmed.length > 1;
}

type Block =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { kind: 'code'; language: string; code: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'blockquote'; lines: string[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'paragraph'; text: string };

function parseBlocks(markdown: string): Block[] {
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

export function MarkdownView({
  markdown,
  onNavigateTerm,
  knownTermIds,
}: MarkdownViewProps) {
  const blocks = parseBlocks(markdown);

  return (
    <div className="md-content">
      {blocks.map((block, idx) => {
        const key = `b-${idx}`;
        switch (block.kind) {
          case 'heading': {
            const content = renderInline(
              block.text,
              key,
              onNavigateTerm,
              knownTermIds
            );
            if (block.level === 1) return <h1 key={key}>{content}</h1>;
            if (block.level === 2) return <h2 key={key}>{content}</h2>;
            if (block.level === 3) return <h3 key={key}>{content}</h3>;
            return <h4 key={key}>{content}</h4>;
          }
          case 'code':
            return (
              <pre key={key} className="md-code-block">
                <code data-lang={block.language || undefined}>
                  {block.code}
                </code>
              </pre>
            );
          case 'ul':
            return (
              <ul key={key}>
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-${itemIdx}`}>
                    {renderInline(
                      item,
                      `${key}-${itemIdx}`,
                      onNavigateTerm,
                      knownTermIds
                    )}
                  </li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={key}>
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-${itemIdx}`}>
                    {renderInline(
                      item,
                      `${key}-${itemIdx}`,
                      onNavigateTerm,
                      knownTermIds
                    )}
                  </li>
                ))}
              </ol>
            );
          case 'blockquote':
            return (
              <blockquote key={key}>
                {block.lines.map((line, lineIdx) => (
                  <Fragment key={`${key}-${lineIdx}`}>
                    {lineIdx > 0 ? <br /> : null}
                    {renderInline(
                      line,
                      `${key}-${lineIdx}`,
                      onNavigateTerm,
                      knownTermIds
                    )}
                  </Fragment>
                ))}
              </blockquote>
            );
          case 'table':
            return (
              <div key={key} className="md-table-wrap">
                <table className="md-table">
                  <thead>
                    <tr>
                      {block.headers.map((header, hIdx) => (
                        <th key={`${key}-h-${hIdx}`}>
                          {renderInline(
                            header,
                            `${key}-h-${hIdx}`,
                            onNavigateTerm,
                            knownTermIds
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr key={`${key}-r-${rIdx}`}>
                        {block.headers.map((_, cIdx) => (
                          <td key={`${key}-r-${rIdx}-c-${cIdx}`}>
                            {renderInline(
                              row[cIdx] ?? '',
                              `${key}-r-${rIdx}-c-${cIdx}`,
                              onNavigateTerm,
                              knownTermIds
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'paragraph':
            return (
              <p key={key}>
                {renderInline(block.text, key, onNavigateTerm, knownTermIds)}
              </p>
            );
          default: {
            const _exhaustive: never = block;
            return _exhaustive;
          }
        }
      })}
    </div>
  );
}
