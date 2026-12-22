import { Fragment, type ReactNode } from 'react';
import {
  extractTermAnchor,
  isSafeExternalUrl,
  parseBlocks,
  parseInlineTokens,
  type InlineToken,
} from './markdown';

export interface MarkdownViewProps {
  markdown: string;
  onNavigateTerm?: (termId: string) => void;
  knownTermIds?: ReadonlySet<string>;
}

function renderTokens(
  tokens: InlineToken[],
  keyPrefix: string,
  onNavigateTerm?: (termId: string) => void,
  knownTermIds?: ReadonlySet<string>
): ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.kind) {
      case 'text':
        return <Fragment key={key}>{token.value}</Fragment>;
      case 'br':
        return <br key={key} />;
      case 'code':
        return <code key={key}>{token.value}</code>;
      case 'strong':
        return (
          <strong key={key}>
            {renderTokens(token.children, key, onNavigateTerm, knownTermIds)}
          </strong>
        );
      case 'em':
        return (
          <em key={key}>
            {renderTokens(token.children, key, onNavigateTerm, knownTermIds)}
          </em>
        );
      case 'link': {
        const termAnchor = extractTermAnchor(token.href);
        const canNavigate =
          termAnchor !== undefined &&
          onNavigateTerm !== undefined &&
          (knownTermIds === undefined || knownTermIds.has(termAnchor));
        if (canNavigate && termAnchor) {
          return (
            <button
              key={key}
              type="button"
              className="md-term-link"
              onClick={() => onNavigateTerm(termAnchor)}
            >
              {token.label}
            </button>
          );
        }
        if (isSafeExternalUrl(token.href)) {
          return (
            <a
              key={key}
              href={token.href}
              className="md-ext-link"
              target="_blank"
              rel="noreferrer noopener"
            >
              {token.label}
            </a>
          );
        }
        return (
          <span key={key} className="md-link-text">
            {token.label}
          </span>
        );
      }
      default: {
        const _exhaustive: never = token;
        return _exhaustive;
      }
    }
  });
}

function renderInline(
  raw: string,
  keyPrefix: string,
  onNavigateTerm?: (termId: string) => void,
  knownTermIds?: ReadonlySet<string>
): ReactNode[] {
  return renderTokens(
    parseInlineTokens(raw),
    keyPrefix,
    onNavigateTerm,
    knownTermIds
  );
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
