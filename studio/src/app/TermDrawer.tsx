import { useEffect, useRef, useState } from 'react';
import { resolveDemoForTerm } from '../packages/demo-registry';
import {
  getDependentTerms,
  getPrerequisiteTerms,
  getReferenceByAnchor,
  type TermRecord,
} from '../packages/kb-catalog';
import type { MasteryLevel } from '../packages/mastery';
import { copyText } from './copy';
import { MASTERY_LABELS, MASTERY_ORDER } from './masteryLabels';
import { MarkdownView } from './MarkdownView';

export interface TermDrawerProps {
  term: TermRecord;
  masteryLevel: MasteryLevel;
  knownTermIds: ReadonlySet<string>;
  onClose: () => void;
  onSetMastery: (termId: string, level: MasteryLevel) => void;
  onNavigateTerm: (termId: string) => void;
}

export function TermDrawer({
  term,
  masteryLevel,
  knownTermIds,
  onClose,
  onSetMastery,
  onNavigateTerm,
}: TermDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [interactedNote, setInteractedNote] = useState(false);

  const resolvedDemo = resolveDemoForTerm(term.id);
  const prerequisites = getPrerequisiteTerms(term.id);
  const dependents = getDependentTerms(term.id);
  const referenceExcerpt = term.referenceAnchor
    ? getReferenceByAnchor(term.referenceAnchor)
    : undefined;
  const fallbackReference = referenceExcerpt
    ? undefined
    : getReferenceByAnchor('ref-qa-rights');

  useEffect(() => {
    setCopiedIdx(null);
    setInteractedNote(false);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [term.id]);

  useEffect(() => {
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  async function handleCopyPrompt(body: string, idx: number) {
    const ok = await copyText(body);
    if (ok) {
      setCopiedIdx(idx);
      window.setTimeout(() => {
        setCopiedIdx((cur) => (cur === idx ? null : cur));
      }, 1800);
    }
  }

  const DemoComponent = resolvedDemo?.registration.component;
  const warzoneSummary = Array.from(
    new Set(term.promptUsages.map((u) => u.warzoneLabel))
  );

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-term-title"
      >
        <header className="drawer-header">
          <div className="drawer-header-top">
            <div className="drawer-title-group">
              <div className="drawer-eyebrow">
                <span className="tag">{term.domainLabel}</span>
                {resolvedDemo ? (
                  <span className="tag tag-demo">
                    {resolvedDemo.isPrimary ? '主沙盒' : '联动沙盒'}
                  </span>
                ) : null}
              </div>
              <h2 id="drawer-term-title" className="drawer-title">
                {term.zhName.replace(/`/g, '')}
              </h2>
              <p className="drawer-en">{term.enName}</p>
              <p className="drawer-nickname">大白话：{term.nickname}</p>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              className="drawer-close"
              onClick={onClose}
              aria-label="关闭术语抽屉"
            >
              ×
            </button>
          </div>

          <div
            className="segmented"
            role="radiogroup"
            aria-label="切换此术语的掌握度"
          >
            {MASTERY_ORDER.map((level) => {
              const active = masteryLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={
                    active ? `seg-btn seg-btn-active-${level}` : 'seg-btn'
                  }
                  onClick={() => onSetMastery(term.id, level)}
                >
                  {MASTERY_LABELS[level]}
                </button>
              );
            })}
          </div>
        </header>

        <div ref={bodyRef} className="drawer-body">
          {/* L1: Live Sandbox & Intuition */}
          <section className="layer-section" aria-labelledby="l1-heading">
            <h3 id="l1-heading" className="layer-heading">
              <span className="layer-num">L1</span>
              活体交互沙盒与直觉
            </h3>

            {DemoComponent && resolvedDemo ? (
              <>
                <div className="demo-frame">
                  <div className="demo-header">
                    <div>
                      <p className="demo-title">
                        {resolvedDemo.registration.title}
                      </p>
                      <p className="demo-subtitle">
                        {resolvedDemo.registration.subtitle}
                      </p>
                    </div>
                    {!resolvedDemo.isPrimary && resolvedDemo.focusAspect ? (
                      <span className="tag tag-demo">
                        聚焦切面：{resolvedDemo.focusAspect}
                      </span>
                    ) : null}
                  </div>
                  <DemoComponent
                    key={`${resolvedDemo.registration.demoId}-${resolvedDemo.focusAspect ?? 'primary'}`}
                    focusAspect={resolvedDemo.focusAspect}
                    onInteracted={() => setInteractedNote(true)}
                  />
                  {interactedNote ? (
                    <p
                      style={{
                        margin: '10px 0 0',
                        fontSize: 12,
                        color: 'var(--status-good)',
                        fontWeight: 600,
                      }}
                    >
                      已体验交互变化，记得在顶部更新掌握度打卡。
                    </p>
                  ) : null}
                </div>

                <div className="contrast-grid">
                  <div className="callout callout-bad">
                    <p className="callout-title">翻车症状</p>
                    <MarkdownView
                      markdown={term.symptom}
                      onNavigateTerm={onNavigateTerm}
                      knownTermIds={knownTermIds}
                    />
                  </div>
                  <div className="callout callout-good">
                    <p className="callout-title">日常比喻</p>
                    <MarkdownView
                      markdown={term.metaphor}
                      onNavigateTerm={onNavigateTerm}
                      knownTermIds={knownTermIds}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="contrast-grid">
                <div className="callout callout-bad">
                  <p className="callout-title">翻车症状</p>
                  <MarkdownView
                    markdown={term.symptom}
                    onNavigateTerm={onNavigateTerm}
                    knownTermIds={knownTermIds}
                  />
                </div>
                <div className="callout callout-good">
                  <p className="callout-title">日常比喻</p>
                  <MarkdownView
                    markdown={term.metaphor}
                    onNavigateTerm={onNavigateTerm}
                    knownTermIds={knownTermIds}
                  />
                </div>
              </div>
            )}
          </section>

          {/* L2: Principles & Usage */}
          <section className="layer-section" aria-labelledby="l2-heading">
            <h3 id="l2-heading" className="layer-heading">
              <span className="layer-num">L2</span>
              底层原理与使用要领
            </h3>

            {term.howToUse ? (
              <div className="principle-block">
                <p className="principle-label">怎么用才对</p>
                <MarkdownView
                  markdown={term.howToUse}
                  onNavigateTerm={onNavigateTerm}
                  knownTermIds={knownTermIds}
                />
              </div>
            ) : null}

            {term.benchmarkNote ? (
              <div className="principle-block">
                <p className="principle-label">实测对照数据</p>
                <MarkdownView
                  markdown={term.benchmarkNote}
                  onNavigateTerm={onNavigateTerm}
                  knownTermIds={knownTermIds}
                />
              </div>
            ) : null}

            {term.deepDive ? (
              <details className="deep-details">
                <summary className="deep-summary">
                  {term.deepDive.summary || '展开底层原理解析'}
                </summary>
                <div className="deep-body">
                  <MarkdownView
                    markdown={term.deepDive.markdown}
                    onNavigateTerm={onNavigateTerm}
                    knownTermIds={knownTermIds}
                  />
                </div>
              </details>
            ) : null}

            {prerequisites.length > 0 ? (
              <div className="relations-group">
                <p className="relations-label">前置概念（建议先看）</p>
                <div className="relations-chips">
                  {prerequisites.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      className="chip"
                      onClick={() => onNavigateTerm(rel.id)}
                    >
                      {rel.zhName}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {dependents.length > 0 ? (
              <div className="relations-group">
                <p className="relations-label">延伸关联（后续进阶）</p>
                <div className="relations-chips">
                  {dependents.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      className="chip"
                      onClick={() => onNavigateTerm(rel.id)}
                    >
                      {rel.zhName}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <p
              style={{
                margin: '14px 0 0',
                fontSize: 12,
                color: 'var(--ink-muted)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              来源：{term.learnSource.file}#{term.learnSource.anchor}
            </p>
          </section>

          {/* L3: Prompt Usages */}
          <section className="layer-section" aria-labelledby="l3-heading">
            <h3 id="l3-heading" className="layer-heading">
              <span className="layer-num">L3</span>
              实战发令卡反链（{term.promptUsages.length}）
            </h3>

            {term.promptUsages.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
                暂未直接反链到战区发令卡行。
              </p>
            ) : (
              <div className="prompt-list">
                {term.promptUsages.map((usage, idx) => (
                  <article
                    key={`${usage.warzoneId}-${usage.kind}-${idx}`}
                    className="prompt-card"
                  >
                    <div className="prompt-meta">
                      <span className="tag">{usage.warzoneLabel}</span>
                      <span
                        className={
                          usage.kind === 'base' ? 'tag tag-demo' : 'tag'
                        }
                      >
                        {usage.kind === 'base' ? '底座' : '选配'}
                      </span>
                      {usage.groupTitle ? (
                        <span className="tag">{usage.groupTitle}</span>
                      ) : null}
                      {usage.optionTitle ? (
                        <span className="tag">{usage.optionTitle}</span>
                      ) : null}
                    </div>
                    {usage.note ? (
                      <p className="prompt-note">{usage.note}</p>
                    ) : null}
                    <pre className="prompt-body">{usage.body}</pre>
                    <button
                      type="button"
                      className={
                        copiedIdx === idx ? 'btn btn-accent' : 'btn btn-subtle'
                      }
                      onClick={() => void handleCopyPrompt(usage.body, idx)}
                    >
                      {copiedIdx === idx ? '已复制' : '复制发令行'}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* L4: Reference Redlines */}
          <section className="layer-section" aria-labelledby="l4-heading">
            <h3 id="l4-heading" className="layer-heading">
              <span className="layer-num">L4</span>
              硬指标与参考红线
            </h3>

            {referenceExcerpt ? (
              <>
                <p
                  style={{
                    margin: '0 0 10px',
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {referenceExcerpt.heading}
                </p>
                <MarkdownView
                  markdown={referenceExcerpt.markdown}
                  onNavigateTerm={onNavigateTerm}
                  knownTermIds={knownTermIds}
                />
                <p
                  style={{
                    margin: '12px 0 0',
                    fontSize: 12,
                    color: 'var(--ink-muted)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  参考源：{referenceExcerpt.file}#{referenceExcerpt.anchor}
                </p>
              </>
            ) : (
              <div>
                <div className="callout" style={{ marginBottom: 14 }}>
                  <p className="callout-title">战区发令卡约束摘要</p>
                  <p>
                    此词条暂无独立参考锚点，当前在{' '}
                    <strong>
                      {warzoneSummary.length > 0
                        ? warzoneSummary.join('、')
                        : '通用'}
                    </strong>{' '}
                    战区发令卡中生效，共关联{' '}
                    <strong>{term.promptUsages.length}</strong> 条可执行指令。验收请参照下方通用质量红线：
                  </p>
                </div>
                {fallbackReference ? (
                  <>
                    <p
                      style={{
                        margin: '0 0 8px',
                        fontSize: 13,
                        fontWeight: 700,
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {fallbackReference.heading}
                    </p>
                    <MarkdownView
                      markdown={fallbackReference.markdown}
                      onNavigateTerm={onNavigateTerm}
                      knownTermIds={knownTermIds}
                    />
                  </>
                ) : null}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
