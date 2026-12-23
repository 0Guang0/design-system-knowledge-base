import { memo } from 'react';
import type { SearchHit } from '../packages/kb-catalog';
import type { MasteryLevel } from '../packages/mastery';
import { MASTERY_SHORT_LABELS } from './masteryLabels';

export interface StrippedTermText {
  zhName: string;
  symptom: string;
}

export interface TermCardGridProps {
  hits: SearchHit[];
  demoTermIds: ReadonlySet<string>;
  masteryRecords: Record<string, MasteryLevel>;
  strippedText: ReadonlyMap<string, StrippedTermText>;
  onSelectTerm: (termId: string) => void;
  onResetFilters: () => void;
  hasActiveFilter: boolean;
}

export const TermCardGrid = memo(function TermCardGrid({
  hits,
  demoTermIds,
  masteryRecords,
  strippedText,
  onSelectTerm,
  onResetFilters,
  hasActiveFilter,
}: TermCardGridProps) {
  return (
    <section className="grid-section" aria-label="术语卡片列表">
      <div className="container">
        <div className="grid-meta">
          <p className="grid-count" role="status">
            共找到 <strong>{hits.length}</strong> 条术语
          </p>
          {hasActiveFilter ? (
            <button
              type="button"
              className="btn btn-subtle"
              onClick={onResetFilters}
            >
              重置筛选
            </button>
          ) : null}
        </div>

        {hits.length === 0 ? (
          <div className="empty-state">
            <h3>没有找到匹配的术语</h3>
            <p>
              换一个更口语的翻车描述（如“粘连”“闪烁”“模糊”），或清空部分筛选条件再试。
            </p>
            <button
              type="button"
              className="btn btn-accent"
              onClick={onResetFilters}
            >
              清空全部筛选
            </button>
          </div>
        ) : (
          <div className="term-grid">
            {hits.map(({ term }) => {
              const hasDemo = demoTermIds.has(term.id);
              const level: MasteryLevel = masteryRecords[term.id] ?? 'unseen';
              const display = strippedText.get(term.id);
              return (
                <article key={term.id} className="term-card">
                  <div className="card-top">
                    <span className="card-meta-text">
                      {term.domainLabel}
                      {hasDemo ? ' · 含互动沙盒' : ''}
                    </span>
                    <span className={`card-mastery card-mastery-${level}`}>
                      <span
                        className={`mastery-dot is-${level}`}
                        aria-hidden="true"
                      />
                      {MASTERY_SHORT_LABELS[level]}
                    </span>
                  </div>

                  <p className="card-nickname">{term.nickname}</p>
                  <h3 className="card-title">
                    <button
                      type="button"
                      className="term-card-trigger"
                      onClick={() => onSelectTerm(term.id)}
                    >
                      {display?.zhName ?? term.zhName}
                    </button>
                  </h3>
                  <p className="card-en">{term.enName}</p>
                  <p className="card-symptom">
                    {display?.symptom ?? term.symptom}
                  </p>

                  <div className="card-footer">
                    <span>{term.promptUsages.length} 条发令行</span>
                    <span aria-hidden="true">展开四层 →</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
});
