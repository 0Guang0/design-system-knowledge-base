import { useEffect, useMemo, useRef, useState } from 'react';
import {
  evaluateCritique,
  listCritiqueCases,
  loadSolvedCaseIds,
  markCaseSolved,
  resetCritiqueProgress,
  type CritiqueCase,
  type CritiqueCategory,
  type CritiqueEvaluation,
  type CritiqueOption,
  type WarzoneId,
} from '../packages/critique-lab';
import { getCatalog } from '../packages/kb-catalog';
import type { MasteryLevel } from '../packages/mastery';
import { copyText } from './copy';
import { MASTERY_SHORT_LABELS } from './masteryLabels';
import './critique-lab.css';

export interface CritiqueLabViewProps {
  masteryRecords: Record<string, MasteryLevel>;
  termDisplayNames: ReadonlyMap<string, string>;
  onSelectTerm: (termId: string) => void;
  solvedIds?: ReadonlySet<string>;
  onSolvedIdsChange?: (next: ReadonlySet<string>) => void;
}

type CategoryFilter = 'all' | CritiqueCategory;
type StageMode = 'before' | 'after';
type CopyState = 'idle' | 'copied' | 'failed';
type ResetState = 'idle' | 'confirm' | 'cleared';
type RoundPhase =
  | { kind: 'idle' }
  | { kind: 'peeked' }
  | { kind: 'submitted'; evaluation: CritiqueEvaluation; dirty: boolean };

const ALL_CASES = listCritiqueCases();

const CATEGORY_LABELS: Readonly<Record<CritiqueCategory, string>> = {
  'bad-ui': '坏页面挑刺',
  'conflict-prompt': '冲突 Prompt',
  'perf-delivery': '性能与交付',
};

const FILTER_ORDER: readonly CategoryFilter[] = [
  'all',
  'bad-ui',
  'conflict-prompt',
  'perf-delivery',
];

const WARZONE_LABELS = Object.fromEntries(
  getCatalog().warzones.map((wz) => [wz.id, wz.label])
) as Readonly<Record<WarzoneId, string>>;

function getOptionVerdict(
  option: CritiqueOption,
  evaluation: CritiqueEvaluation
): {
  tag: string;
  cardClass: string;
  tagClass: string;
} {
  if (evaluation.hits.includes(option.id)) {
    return {
      tag: '命中红线',
      cardClass: 'is-verdict-hit',
      tagClass: 'is-hit',
    };
  }
  if (evaluation.missed.includes(option.id)) {
    return {
      tag: '漏选红线',
      cardClass: 'is-verdict-miss',
      tagClass: 'is-miss',
    };
  }
  if (evaluation.falseAlarms.includes(option.id)) {
    return {
      tag: '误判干扰项',
      cardClass: 'is-verdict-false',
      tagClass: 'is-false',
    };
  }
  return {
    tag: '正确排除',
    cardClass: '',
    tagClass: 'is-safe',
  };
}

export interface CritiqueStagePreviewProps {
  item: CritiqueCase;
  stageMode: StageMode;
  revealAfter: boolean;
  clsSimulated: boolean;
  onToggleClsSimulated: () => void;
}

export function CritiqueStagePreview({
  item,
  stageMode,
  revealAfter,
  clsSimulated,
  onToggleClsSimulated,
}: CritiqueStagePreviewProps) {
  const isBefore = stageMode === 'before';

  const renderScene = () => {
    switch (item.sceneType) {
      case 'ui-gestalt-overflow':
        return (
          <div className="specimen-viewport-frame">
            <div className="specimen-viewport-label">
              <span>{isBefore ? '模拟 390px 视口 · width: 1280px' : '模拟响应式视口 · max-width: 1240px'}</span>
              <span
                className={`critique-specimen-pill ${isBefore ? 'is-bad' : 'is-good'}`}
              >
                {isBefore ? '890px 溢出' : '0px 溢出'}
              </span>
            </div>

            {isBefore ? (
              <div className="specimen-gestalt-bad-row" aria-label="翻车态三列卡片溢出示例">
                <div className="specimen-gestalt-bad-card">
                  <strong>卡片 A</strong>
                  <span>padding: 24px / gap: 6px</span>
                </div>
                <div className="specimen-gestalt-bad-card">
                  <strong>卡片 B</strong>
                  <span>内白大于间距导致粘连</span>
                </div>
                <div className="specimen-gestalt-bad-card">
                  <strong>卡片 C</strong>
                  <span>右侧已被截断溢出</span>
                </div>
              </div>
            ) : (
              <div className="specimen-gestalt-good-row" aria-label="修复态响应卡片示例">
                <div className="specimen-gestalt-good-card">
                  <strong>卡片 A</strong>
                  <span>padding: 14px &lt; gap: 24px</span>
                </div>
                <div className="specimen-gestalt-good-card">
                  <strong>卡片 B</strong>
                  <span>组内紧凑、组间疏朗</span>
                </div>
                <div className="specimen-gestalt-good-card">
                  <strong>卡片 C</strong>
                  <span>minmax(0, 1fr) 零溢出</span>
                </div>
              </div>
            )}

            <div className={`specimen-overflow-flag ${isBefore ? '' : 'is-ok'}`}>
              <span>
                {isBefore
                  ? '诊断：固定宽度撑破容器，右侧卡片在 390×844 下被裁切'
                  : '诊断：移动端折叠为单列，桌面三列 padding: 14px < gap: 24px'}
              </span>
            </div>
          </div>
        );

      case 'ui-genre-contrast':
        return isBefore ? (
          <div className="specimen-genre-bad" aria-label="翻车态多流派硬拼低对比示例">
            <div className="specimen-genre-bad-panel">
              <p className="specimen-genre-bad-title">混合控制台 · 翻车现场</p>
              <p className="specimen-genre-bad-text">
                粗黑描边硬阴影叠半透明磨砂，紫蓝霓虹外发光配合 0.08 斜纹扫描线，正文对比度严重跌破阅读红线。
              </p>
              <div className="specimen-genre-metrics">
                <span className="specimen-genre-chip-bad">对比度 3.56:1 (失败)</span>
                <span className="specimen-genre-chip-bad">边框 3px #000 + 霓虹</span>
                <span className="specimen-genre-chip-bad">斜纹不透明度 0.08</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="specimen-genre-good" aria-label="修复态 Precision Dark 高对比示例">
            <div className="specimen-genre-good-panel">
              <p className="specimen-genre-good-title">精密控制台 · 修复态</p>
              <p className="specimen-genre-good-text">
                锁死 #0E0F12 → #16181D 海拔台阶与 1px rgba(255,255,255,0.10) 发丝线，单支琥珀强调色保证阅读层次清晰。
              </p>
              <div className="specimen-genre-metrics">
                <span className="specimen-genre-chip-good">对比度 12.97:1 (通过)</span>
                <span className="specimen-genre-chip-good">1px Hairline Border</span>
                <span className="specimen-genre-chip-good">微颗粒 0.025</span>
              </div>
            </div>
          </div>
        );

      case 'ui-hit-cls':
        return (
          <div className="specimen-hit-frame">
            <div className="specimen-hit-row">
              <div className="specimen-tiny-group">
                {isBefore ? (
                  <>
                    <span className="specimen-tiny-dot" aria-hidden="true">×</span>
                    <span className="specimen-tiny-dot" aria-hidden="true">✎</span>
                    <span
                      className="critique-specimen-pill is-bad"
                    >
                      24px 过小热区
                    </span>
                  </>
                ) : (
                  <>
                    <span className="specimen-good-target">关闭 44px</span>
                    <span className="specimen-good-target">编辑 44px</span>
                    <span className="critique-specimen-pill is-good">
                      44×44px 达标
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                className="critique-btn critique-btn-subtle"
                onClick={onToggleClsSimulated}
                aria-pressed={clsSimulated}
              >
                {clsSimulated ? '复位悬停演示' : '模拟悬停交互'}
              </button>
            </div>

            <div className="specimen-cls-stage">
              <div
                className={`specimen-cls-card ${
                  clsSimulated
                    ? isBefore
                      ? 'is-bad-lifted'
                      : 'is-good-lifted'
                    : ''
                }`}
              >
                {isBefore
                  ? '翻车卡片（伪造 margin-top/height 重排效果）'
                  : '修复卡片（仅 transform: translateY(-2px) 合成层位移）'}
              </div>
              <div
                className={`specimen-cls-sibling ${
                  isBefore && clsSimulated ? 'is-shifted' : ''
                }`}
              >
                {isBefore && clsSimulated
                  ? '下方列表被顶开位移 (+10px 模拟重排 · CLS > 0)'
                  : '下方列表位置纹丝不动 (CLS = 0)'}
              </div>
              <p className="specimen-cls-hint">
                {isBefore
                  ? '状态：CLS > 0 · 无 :focus-visible 替代外框（沙盒内部用 GPU 位移模拟抖动，避免污染本页指标）'
                  : '状态：CLS = 0 · 280ms cubic-bezier(0.22, 1, 0.36, 1) · 保留 2px :focus-visible'}
              </p>
            </div>
          </div>
        );

      case 'prompt-3d-pbr':
      case 'prompt-post-budget':
      case 'prompt-offline-cors':
      case 'prompt-webgpu-zfight':
      case 'prompt-game-feel':
        return (
          <div className="critique-diff-grid">
            <article
              className={`critique-diff-card is-bad ${
                isBefore ? 'is-focused' : 'is-dimmed'
              }`}
            >
              <div className="critique-diff-label">
                <span>翻车 Prompt (Before)</span>
              </div>
              <p className="critique-diff-text">{item.badPrompt}</p>
            </article>
            <article
              className={`critique-diff-card is-good ${
                !isBefore ? 'is-focused' : 'is-dimmed'
              }`}
            >
              <div className="critique-diff-label">
                <span>修复 Prompt (After)</span>
              </div>
              {revealAfter ? (
                <p className="critique-diff-text">{item.fixedPrompt}</p>
              ) : (
                <p className="critique-diff-locked">
                  提交诊断、查看解析或切换「修复后对照」以解锁完整修正指令
                </p>
              )}
            </article>
          </div>
        );

      default: {
        const _exhaustive: never = item;
        return _exhaustive;
      }
    }
  };

  const isBadUi = item.category === 'bad-ui';

  return (
    <div className="critique-stage-box">
      <div className="critique-stage-box-head">
        <h3 className="critique-stage-box-title">
          {isBadUi
            ? isBefore
              ? '实时翻车沙盒 · 翻车态'
              : '实时修复沙盒 · 修复态'
            : 'Before / After Prompt 对照'}
        </h3>
        <span
          className={`critique-specimen-pill ${isBefore ? 'is-bad' : 'is-good'}`}
        >
          {item.sceneType === 'ui-hit-cls'
            ? isBefore
              ? 'CLS > 0'
              : 'CLS = 0'
            : isBefore
              ? '当前查看：翻车态'
              : '当前查看：修复态'}
        </span>
      </div>

      {renderScene()}

      <div className="critique-metrics">
        <p className="critique-metrics-title">实测遥测指标对比</p>
        {item.metrics.map((metric) => (
          <div className="critique-metric-row" key={metric.label}>
            <span className="critique-metric-name">{metric.label}</span>
            <span
              className={`critique-metric-val is-before ${
                !isBefore ? 'is-muted' : ''
              }`}
            >
              翻车：{metric.before}
            </span>
            <span
              className={`critique-metric-val is-after ${
                isBefore ? 'is-muted' : ''
              }`}
            >
              修复：{metric.after}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CritiqueLabView({
  masteryRecords,
  termDisplayNames,
  onSelectTerm,
  solvedIds: controlledSolvedIds,
  onSolvedIdsChange,
}: CritiqueLabViewProps) {
  const [localSolvedIds, setLocalSolvedIds] = useState<ReadonlySet<string>>(
    () => controlledSolvedIds ?? loadSolvedCaseIds()
  );
  const solvedIds = controlledSolvedIds ?? localSolvedIds;
  const commitSolvedIds = (next: ReadonlySet<string>) => {
    if (onSolvedIdsChange) {
      onSolvedIdsChange(next);
    } else {
      setLocalSolvedIds(next);
    }
  };
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [activeCaseId, setActiveCaseId] = useState<string>(
    () => ALL_CASES[0]?.id ?? ''
  );
  const [stageMode, setStageMode] = useState<StageMode>('before');
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [roundPhase, setRoundPhase] = useState<RoundPhase>({ kind: 'idle' });
  const [clsSimulated, setClsSimulated] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [resetState, setResetState] = useState<ResetState>('idle');

  const copySeqRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);
  const caseHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    return () => {
      copySeqRef.current += 1;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (resetState !== 'confirm') {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setResetState('idle');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [resetState]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: ALL_CASES.length,
      'bad-ui': 0,
      'conflict-prompt': 0,
      'perf-delivery': 0,
    };
    for (const item of ALL_CASES) {
      counts[item.category] += 1;
    }
    return counts;
  }, []);

  const filteredCases = useMemo(() => {
    if (categoryFilter === 'all') {
      return ALL_CASES;
    }
    return ALL_CASES.filter((item) => item.category === categoryFilter);
  }, [categoryFilter]);

  const activeCase = useMemo(() => {
    const found = filteredCases.find((item) => item.id === activeCaseId);
    return found ?? filteredCases[0] ?? ALL_CASES[0];
  }, [filteredCases, activeCaseId]);

  const clearResetUi = () => {
    setResetState('idle');
  };

  const resetRoundState = () => {
    copySeqRef.current += 1;
    setSelectedIds(new Set());
    setRoundPhase({ kind: 'idle' });
    setStageMode('before');
    setClsSimulated(false);
    setCopyState('idle');
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  };

  const handleSelectFilter = (next: CategoryFilter) => {
    clearResetUi();
    setCategoryFilter(next);
    const nextList =
      next === 'all'
        ? ALL_CASES
        : ALL_CASES.filter((item) => item.category === next);
    if (!nextList.some((item) => item.id === activeCaseId)) {
      const first = nextList[0];
      if (first) {
        setActiveCaseId(first.id);
        resetRoundState();
      }
    }
  };

  const handleSelectCase = (caseId: string) => {
    clearResetUi();
    setActiveCaseId(caseId);
    resetRoundState();
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';
      window.requestAnimationFrame(() => {
        const headingEl = caseHeadingRef.current;
        if (!headingEl) return;
        headingEl.scrollIntoView({ behavior, block: 'start' });
        headingEl.focus({ preventScroll: true });
      });
    }
  };

  const handleToggleOption = (optionId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(optionId)) {
        next.delete(optionId);
      } else {
        next.add(optionId);
      }
      return next;
    });
    setRoundPhase((prev) =>
      prev.kind === 'submitted' ? { ...prev, dirty: true } : prev
    );
  };

  const handleResetOptions = () => {
    setSelectedIds(new Set());
    setRoundPhase((prev) => (prev.kind === 'submitted' ? { kind: 'idle' } : prev));
  };

  const handleSubmit = () => {
    if (!activeCase || selectedIds.size === 0) {
      return;
    }
    clearResetUi();
    const result = evaluateCritique(activeCase, selectedIds);
    setRoundPhase({ kind: 'submitted', evaluation: result, dirty: false });
    if (result.perfect) {
      const nextSolved = markCaseSolved(solvedIds, activeCase.id);
      commitSolvedIds(nextSolved);
    }
  };

  const handleResetProgressClick = () => {
    if (solvedIds.size === 0) {
      return;
    }
    if (resetState !== 'confirm') {
      setResetState('confirm');
      return;
    }
    const nextSolved = resetCritiqueProgress();
    commitSolvedIds(nextSolved);
    setResetState('cleared');
  };

  const handleCopyPrompt = async (text: string) => {
    const seq = ++copySeqRef.current;
    const ok = await copyText(text);
    if (copySeqRef.current !== seq) return;
    setCopyState(ok ? 'copied' : 'failed');
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      if (copySeqRef.current !== seq) return;
      setCopyState('idle');
      copyTimerRef.current = null;
    }, 3000);
  };

  const isAllSolved = ALL_CASES.length > 0 && solvedIds.size >= ALL_CASES.length;
  const activeSolved = activeCase ? solvedIds.has(activeCase.id) : false;
  const evaluation =
    roundPhase.kind === 'submitted' ? roundPhase.evaluation : null;
  const evaluationDirty =
    roundPhase.kind === 'submitted' && roundPhase.dirty;
  const adjudicationPeeked = roundPhase.kind === 'peeked';
  const showAdjudication = roundPhase.kind !== 'idle';
  const revealAfter = stageMode === 'after' || roundPhase.kind !== 'idle';
  const confirmReset = resetState === 'confirm';
  const resetNotice = resetState === 'cleared' ? '已清空全部攻克记录' : '';

  return (
    <section className="critique-view" aria-labelledby="critique-lab-title">
      <div className="container">
        <header className="critique-header">
          <div className="critique-header-lead">
            <h2 id="critique-lab-title" className="critique-title">
              AI 常见翻车挑刺实验室
            </h2>
            <p className="critique-subtitle">
              先看现场挑刺 → 提交诊断看唯一裁决 → 切修复对比并复制修正指令
            </p>
          </div>

          <div className="critique-progress-strip">
            <span
              className={`critique-progress-pill ${
                isAllSolved ? 'is-complete' : ''
              }`}
              role="status"
            >
              已攻克 {solvedIds.size} / {ALL_CASES.length} 题
            </span>

            <button
              type="button"
              className={`critique-btn ${
                confirmReset ? 'critique-btn-danger' : 'critique-btn-subtle'
              }`}
              disabled={solvedIds.size === 0}
              onClick={handleResetProgressClick}
            >
              {confirmReset ? '确认清空记录' : '清空记录'}
            </button>

            {confirmReset ? (
              <button
                type="button"
                className="critique-btn critique-btn-subtle"
                onClick={clearResetUi}
              >
                取消
              </button>
            ) : null}

            <span
              className={resetNotice ? 'critique-copy-feedback' : 'sr-only'}
              role="status"
              aria-live="polite"
            >
              {resetNotice}
            </span>
          </div>
        </header>

        <div
          className="critique-filters"
          role="group"
          aria-label="按翻车类型筛选案例"
        >
          {FILTER_ORDER.map((key) => {
            const label = key === 'all' ? '全部' : CATEGORY_LABELS[key];
            const count = categoryCounts[key];
            const isActive = categoryFilter === key;
            return (
              <button
                key={key}
                type="button"
                className={`critique-filter-pill ${
                  isActive ? 'is-active' : ''
                }`}
                aria-pressed={isActive}
                onClick={() => handleSelectFilter(key)}
              >
                <span>{label}</span>
                <span className="critique-filter-count">({count})</span>
              </button>
            );
          })}
        </div>

        {!activeCase ? (
          <div className="critique-empty">当前筛选下没有可用案例。</div>
        ) : (
          <div className="critique-layout">
            <aside className="critique-sidebar" aria-label="挑刺案例列表">
              <p className="critique-sidebar-heading">
                案例队列 ({filteredCases.length})
              </p>
              <nav className="critique-case-list" aria-label="选择翻车案例">
                {filteredCases.map((item) => {
                  const isActive = item.id === activeCase.id;
                  const isSolved = solvedIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`critique-case-item ${
                        isActive ? 'is-active' : ''
                      }`}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => handleSelectCase(item.id)}
                    >
                      <div className="critique-case-meta">
                        <span
                          className={`critique-badge critique-badge-cat-${item.category}`}
                        >
                          {CATEGORY_LABELS[item.category]}
                        </span>
                        <span className="critique-meta-sep" aria-hidden="true">·</span>
                        <span className="critique-badge critique-badge-warzone">
                          {WARZONE_LABELS[item.warzone]}
                        </span>
                        {isSolved ? (
                          <>
                            <span className="critique-meta-sep" aria-hidden="true">·</span>
                            <span className="critique-badge critique-badge-solved">
                              ✓ 已攻克
                            </span>
                          </>
                        ) : null}
                      </div>
                      <span className="critique-case-title">{item.title}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>

            <div className="critique-stage">
              <article className="critique-case-header">
                <div className="critique-case-header-top">
                  <div className="critique-case-meta">
                    <span
                      className={`critique-badge critique-badge-cat-${activeCase.category}`}
                    >
                      {CATEGORY_LABELS[activeCase.category]}
                    </span>
                    <span className="critique-meta-sep" aria-hidden="true">·</span>
                    <span className="critique-badge critique-badge-warzone">
                      {WARZONE_LABELS[activeCase.warzone]}
                    </span>
                    <span className="critique-meta-sep" aria-hidden="true">·</span>
                    <span className="critique-badge critique-badge-source">
                      {activeCase.referenceSource}
                    </span>
                    {activeSolved ? (
                      <>
                        <span className="critique-meta-sep" aria-hidden="true">·</span>
                        <span className="critique-badge critique-badge-solved">
                          ✓ 已攻克
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>

                <h2
                  ref={caseHeadingRef}
                  tabIndex={-1}
                  className="critique-case-heading"
                >
                  {activeCase.title}
                </h2>
                <p className="critique-symptom">{activeCase.symptomSummary}</p>

                <div className="critique-toggle-row">
                  <div
                    className="critique-segmented"
                    role="group"
                    aria-label="切换翻车态与修复态对比"
                  >
                    <button
                      type="button"
                      className={`critique-seg-btn ${
                        stageMode === 'before' ? 'is-active-before' : ''
                      }`}
                      aria-pressed={stageMode === 'before'}
                      onClick={() => setStageMode('before')}
                    >
                      翻车态
                    </button>
                    <button
                      type="button"
                      className={`critique-seg-btn ${
                        stageMode === 'after' ? 'is-active-after' : ''
                      }`}
                      aria-pressed={stageMode === 'after'}
                      onClick={() => setStageMode('after')}
                    >
                      修复态
                    </button>
                  </div>

                  {evaluation?.perfect && stageMode === 'before' ? (
                    <button
                      type="button"
                      className="critique-btn critique-btn-subtle"
                      onClick={() => setStageMode('after')}
                    >
                      切到修复态对比 →
                    </button>
                  ) : null}
                </div>
              </article>

              <CritiqueStagePreview
                item={activeCase}
                stageMode={stageMode}
                revealAfter={revealAfter}
                clsSimulated={clsSimulated}
                onToggleClsSimulated={() => setClsSimulated((prev) => !prev)}
              />

              <section
                className="critique-quiz"
                aria-labelledby="critique-quiz-heading"
              >
                <div className="critique-quiz-head">
                  <h3 id="critique-quiz-heading" className="critique-quiz-title">
                    勾选你识别出的翻车红线（多选）
                  </h3>
                  <span className="critique-quiz-count">
                    已选 {selectedIds.size} 项
                  </span>
                </div>

                <div className="critique-option-list">
                  {activeCase.options.map((option) => {
                    const checked = selectedIds.has(option.id);
                    const verdict =
                      evaluation !== null
                        ? getOptionVerdict(option, evaluation)
                        : null;
                    const inputId = `critique-opt-${activeCase.id}-${option.id}`;
                    return (
                      <label
                        key={option.id}
                        htmlFor={inputId}
                        className={`critique-option ${
                          verdict
                            ? verdict.cardClass
                            : checked
                              ? 'is-checked'
                              : ''
                        }`}
                      >
                        <input
                          id={inputId}
                          type="checkbox"
                          className="critique-option-input"
                          checked={checked}
                          onChange={() => handleToggleOption(option.id)}
                        />
                        <span className="critique-option-body">
                          <span className="critique-option-top">
                            <span className="critique-option-label">
                              {option.label}
                            </span>
                            {verdict ? (
                              <span
                                className={`critique-verdict-tag ${verdict.tagClass}`}
                              >
                                {verdict.tag}
                              </span>
                            ) : null}
                          </span>
                          {verdict ? (
                            <span className="critique-option-explanation">
                              {option.explanation}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="critique-actions">
                  <button
                    type="button"
                    className="critique-btn critique-btn-primary"
                    disabled={selectedIds.size === 0}
                    onClick={handleSubmit}
                  >
                    提交诊断
                  </button>
                  <button
                    type="button"
                    className="critique-btn"
                    disabled={selectedIds.size === 0 && evaluation === null}
                    onClick={handleResetOptions}
                  >
                    重置选项
                  </button>
                  {evaluation === null ? (
                    <button
                      type="button"
                      className="critique-btn critique-btn-subtle"
                      aria-pressed={adjudicationPeeked}
                      onClick={() =>
                        setRoundPhase((prev) =>
                          prev.kind === 'peeked'
                            ? { kind: 'idle' }
                            : { kind: 'peeked' }
                        )
                      }
                    >
                      {adjudicationPeeked ? '收起裁决' : '直接查看裁决'}
                    </button>
                  ) : null}
                </div>

                <div
                  role="status"
                  aria-live="polite"
                  className={
                    evaluation !== null
                      ? `critique-status-banner ${
                          evaluation.perfect ? 'is-perfect' : 'is-partial'
                        }`
                      : 'sr-only'
                  }
                >
                  {evaluation !== null ? (
                    <>
                      <span>
                        {evaluation.perfect
                          ? '全部命中！已标记攻克'
                          : `命中 ${evaluation.hits.length} / ${evaluation.maxScore} 项，漏选 ${evaluation.missed.length} 项，误判 ${evaluation.falseAlarms.length} 项`}
                      </span>
                      {evaluationDirty ? (
                        <span>已调整勾选，点击「提交诊断」重新判分</span>
                      ) : !evaluation.perfect ? (
                        <span>核对上方解析后可直接调整勾选重交</span>
                      ) : null}
                    </>
                  ) : null}
                </div>
              </section>

              {showAdjudication ? (
                <section
                  className={`critique-adjudication ${
                    evaluation?.perfect || activeSolved ? 'is-unlocked' : ''
                  }`}
                  aria-labelledby="critique-adjudication-heading"
                >
                  <div className="critique-adjudication-head">
                    <h3
                      id="critique-adjudication-heading"
                      className="critique-adjudication-title"
                    >
                      唯一裁决与修复指令
                    </h3>
                    {evaluation?.perfect || activeSolved ? (
                      <span className="critique-badge critique-badge-solved">
                        ✓ 已解锁修复总结
                      </span>
                    ) : null}
                  </div>

                  <p className="critique-adjudication-text">
                    {activeCase.adjudication}
                  </p>

                  <div className="critique-code-block">
                    <div className="critique-code-bar">
                      <span className="critique-code-label">
                        修复指令 · 可直接复用
                      </span>
                      <div className="critique-actions">
                        <span
                          role="status"
                          aria-live="polite"
                          className={
                            copyState !== 'idle'
                              ? `critique-copy-feedback ${
                                  copyState === 'failed' ? 'is-error' : ''
                                }`
                              : 'sr-only'
                          }
                        >
                          {copyState === 'copied'
                            ? '已复制修复 Prompt'
                            : copyState === 'failed'
                              ? '复制失败，请手动选中'
                              : ''}
                        </span>
                        <button
                          type="button"
                          className="critique-btn critique-btn-primary"
                          onClick={() => handleCopyPrompt(activeCase.fixedPrompt)}
                        >
                          复制修复 Prompt
                        </button>
                      </div>
                    </div>
                    <pre className="critique-code-pre">
                      <code>{activeCase.fixedPrompt}</code>
                    </pre>
                  </div>

                  <div className="critique-terms">
                    <p className="critique-terms-label">关联术语词片（点击打开详情抽屉）</p>
                    <div className="critique-term-chips">
                      {activeCase.relatedTermIds.map((termId) => {
                        const mastery: MasteryLevel =
                          masteryRecords[termId] ?? 'unseen';
                        const displayName =
                          termDisplayNames.get(termId) ?? termId;
                        return (
                          <button
                            key={termId}
                            type="button"
                            className="term-chip"
                            onClick={() => onSelectTerm(termId)}
                          >
                            <span
                              className={`mastery-dot is-${mastery}`}
                              aria-hidden="true"
                            />
                            <span>{displayName}</span>
                            <span className="critique-term-chip-mastery">
                              {MASTERY_SHORT_LABELS[mastery]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
