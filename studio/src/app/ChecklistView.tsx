import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  WARZONE_LABELS,
  isItemRequiredForWarzone,
  listChecklistStages,
  loadChecklistState,
  resetChecklistState,
  setChecklistItemStatus,
  setChecklistProjectName,
  setChecklistWarzone,
  summarizeChecklist,
  formatChecklistMarkdown,
  type CheckItemStatus,
  type ChecklistItem,
  type ChecklistState,
  type ChecklistWarzone,
  type StageId,
} from '../packages/acceptance-checklist';
import type { MasteryLevel } from '../packages/mastery';
import { copyText } from './copy';
import { MASTERY_LABELS, MASTERY_SHORT_LABELS } from './masteryLabels';
import './checklist.css';

export interface ChecklistViewProps {
  masteryRecords: Record<string, MasteryLevel>;
  termDisplayNames: ReadonlyMap<string, string>;
  onSelectTerm: (termId: string) => void;
  state?: ChecklistState;
  onStateChange?: (next: ChecklistState) => void;
}

const WARZONE_ORDER: readonly ChecklistWarzone[] = [
  'all',
  'web',
  'world',
  'film',
  'deck',
  'game',
];

const STATUS_OPTIONS: readonly { value: CheckItemStatus; label: string }[] = [
  { value: 'todo', label: '待查' },
  { value: 'pass', label: '通过' },
  { value: 'na', label: '不适用' },
];

type FeedbackState =
  | { kind: 'idle'; message: '' }
  | { kind: 'confirm-reset'; message: '' }
  | { kind: 'copied'; message: string }
  | { kind: 'failed'; message: string }
  | { kind: 'reset'; message: string };

const IDLE_FEEDBACK: FeedbackState = { kind: 'idle', message: '' };
const STAGES = listChecklistStages();

function formatWarzoneScopeNote(item: ChecklistItem): string {
  return item.requiredFor.map((wz) => WARZONE_LABELS[wz]).join(' · ');
}

export function ChecklistView({
  masteryRecords,
  termDisplayNames,
  onSelectTerm,
  state: controlledState,
  onStateChange,
}: ChecklistViewProps) {
  const uid = useId();
  const projectInputId = `${uid}-project-name`;
  const statusRegionId = `${uid}-feedback`;
  const manualCopyId = `${uid}-manual-copy`;

  const [localState, setLocalState] = useState<ChecklistState>(
    () => controlledState ?? loadChecklistState()
  );
  const state = controlledState ?? localState;
  const commitState = (next: ChecklistState) => {
    if (onStateChange) {
      onStateChange(next);
    } else {
      setLocalState(next);
    }
  };
  const [stageFilter, setStageFilter] = useState<'all' | StageId>('all');
  const [showInactiveItems, setShowInactiveItems] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(IDLE_FEEDBACK);
  const confirmReset = feedback.kind === 'confirm-reset';

  const feedbackSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      feedbackSeqRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!confirmReset) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFeedback(IDLE_FEEDBACK);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [confirmReset]);

  const summary = useMemo(
    () =>
      summarizeChecklist({
        projectName: '',
        warzone: state.warzone,
        items: state.items,
      }),
    [state.warzone, state.items],
  );

  const progressByStage = useMemo(() => {
    const map = new Map<StageId, (typeof summary.stages)[number]>();
    for (const progress of summary.stages) {
      map.set(progress.stageId, progress);
    }
    return map;
  }, [summary.stages]);

  const hasAnyChecked = useMemo(
    () => Object.values(state.items).some((s) => s === 'pass' || s === 'na'),
    [state.items],
  );
  const otherWarzoneCheckedCount = useMemo(() => {
    if (state.warzone === 'all') return 0;
    let count = 0;
    for (const stage of STAGES) {
      for (const item of stage.items) {
        const status = state.items[item.id];
        if (
          (status === 'pass' || status === 'na') &&
          !isItemRequiredForWarzone(item, state.warzone)
        ) {
          count += 1;
        }
      }
    }
    return count;
  }, [state.items, state.warzone]);
  const manualCopyMarkdown = useMemo(
    () => (feedback.kind === 'failed' ? formatChecklistMarkdown(state) : ''),
    [feedback.kind, state],
  );
  const totalHiddenCount = useMemo(() => {
    if (state.warzone === 'all') return 0;
    return STAGES.reduce(
      (sum, stage) =>
        sum +
        stage.items.filter(
          (item) => !isItemRequiredForWarzone(item, state.warzone),
        ).length,
      0,
    );
  }, [state.warzone]);

  const overallScale =
    summary.total === 0 ? 1 : (summary.passed + summary.na) / summary.total;

  function clearTransientUi() {
    feedbackSeqRef.current += 1;
    setFeedback((prev) => (prev.kind === 'idle' ? prev : IDLE_FEEDBACK));
  }

  function handleProjectNameChange(value: string) {
    const next = setChecklistProjectName(state, value);
    commitState(next);
    clearTransientUi();
  }

  function handleWarzoneChange(warzone: ChecklistWarzone) {
    if (state.warzone !== warzone) {
      const next = setChecklistWarzone(state, warzone);
      commitState(next);
    }
    if (warzone === 'all') {
      setShowInactiveItems(false);
    }
    clearTransientUi();
  }

  function handleItemStatusChange(itemId: string, status: CheckItemStatus) {
    const next = setChecklistItemStatus(state, itemId, status);
    commitState(next);
    clearTransientUi();
  }

  async function handleCopyMarkdown() {
    const seq = ++feedbackSeqRef.current;
    const markdown = formatChecklistMarkdown(state);
    const ok = await copyText(markdown);
    if (feedbackSeqRef.current !== seq) return;
    if (ok) {
      setFeedback({
        kind: 'copied',
        message: `已复制 Markdown 验收报告（${WARZONE_LABELS[state.warzone]} · ${summary.completionPercent}% 完成）。`,
      });
    } else {
      setFeedback({
        kind: 'failed',
        message: '复制失败，请检查剪贴板权限或稍后重试。',
      });
    }
  }

  function handleResetClick() {
    if (!hasAnyChecked) return;
    if (feedback.kind !== 'confirm-reset') {
      feedbackSeqRef.current += 1;
      setFeedback({ kind: 'confirm-reset', message: '' });
      return;
    }
    feedbackSeqRef.current += 1;
    const next = resetChecklistState(state);
    commitState(next);
    setFeedback({
      kind: 'reset',
      message: '已清空勾选状态，项目名称与战区筛选已保留。',
    });
  }

  function handleCancelReset() {
    setFeedback(IDLE_FEEDBACK);
  }

  const visibleStages = useMemo(
    () =>
      stageFilter === 'all'
        ? STAGES
        : STAGES.filter((stage) => stage.id === stageFilter),
    [stageFilter],
  );

  const renderCheckItem = (item: ChecklistItem, inactive: boolean) => {
    const status: CheckItemStatus = state.items[item.id] ?? 'todo';
    return (
      <li
        key={item.id}
        className={`checklist-item${inactive ? ' is-inactive' : ''} is-${status}`}
      >
        <div className="checklist-item-body">
          <div className="checklist-item-head">
            <h4 className="checklist-item-title">{item.title}</h4>
            {inactive ? (
              <>
                <span className="checklist-meta-sep" aria-hidden="true">·</span>
                <span className="checklist-optional-tag">
                  非本战区 · {formatWarzoneScopeNote(item)}
                </span>
              </>
            ) : null}
            <span className="checklist-meta-sep" aria-hidden="true">·</span>
            <span className="checklist-source-tag">{item.referenceSource}</span>
          </div>

          <p className="checklist-item-metric">{item.metric}</p>

          {item.relatedTermIds.length > 0 ? (
            <div className="checklist-term-row" aria-label="关联术语">
              <span className="checklist-term-label">关联术语</span>
              {item.relatedTermIds.map((termId) => {
                const level: MasteryLevel = masteryRecords[termId] ?? 'unseen';
                const displayName = termDisplayNames.get(termId) ?? termId;
                return (
                  <button
                    key={termId}
                    type="button"
                    className="term-chip"
                    title={`${displayName} · ${MASTERY_LABELS[level]}`}
                    aria-label={`查看术语「${displayName}」（${MASTERY_SHORT_LABELS[level]}）`}
                    onClick={() => onSelectTerm(termId)}
                  >
                    <span
                      className={`mastery-dot is-${level}`}
                      aria-hidden="true"
                    />
                    <span>{displayName}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div
          className="checklist-status-group"
          role="group"
          aria-label={`${item.title} 验收状态`}
        >
          {STATUS_OPTIONS.map((opt) => {
            const selected = status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`checklist-status-btn is-${opt.value}${
                  selected ? ' is-selected' : ''
                }`}
                aria-pressed={selected}
                onClick={() => handleItemStatusChange(item.id, opt.value)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </li>
    );
  };

  const feedbackClassName =
    feedback.kind === 'copied' || feedback.kind === 'reset'
      ? 'checklist-feedback is-ok'
      : feedback.kind === 'failed'
        ? 'checklist-feedback is-err'
        : 'sr-only';

  return (
    <section className="checklist-view" aria-label="5 阶段交互式项目验收单">
      <div className="container">
        {/* 1. Header & Project Controls Bar */}
        <header className="checklist-header">
          <div className="checklist-heading-block">
            <h2 className="checklist-title">5 阶段交互式项目验收单</h2>
            <p className="checklist-subtitle">
              定义冻结 → 骨架预演 → 资产光影 → 动效混音 → QA 验收与版权
            </p>
          </div>

          <div className="checklist-project-bar">
            <div className="checklist-project-row">
              <label className="checklist-input-group" htmlFor={projectInputId}>
                <span className="sr-only">项目名称</span>
                <input
                  id={projectInputId}
                  type="text"
                  className="checklist-project-input"
                  value={state.projectName}
                  placeholder="输入项目名称（用于导出验收报告）"
                  onChange={(e) => handleProjectNameChange(e.target.value)}
                />
              </label>

              <div className="checklist-actions">
                <button
                  type="button"
                  className="checklist-btn checklist-btn-primary"
                  onClick={handleCopyMarkdown}
                  aria-describedby={statusRegionId}
                >
                  {feedback.kind === 'copied'
                    ? '已复制 Markdown 报告'
                    : '复制 Markdown 验收报告'}
                </button>

                <button
                  type="button"
                  className={`checklist-btn ${
                    confirmReset
                      ? 'checklist-btn-danger'
                      : 'checklist-btn-secondary'
                  }`}
                  disabled={!hasAnyChecked}
                  onClick={handleResetClick}
                >
                  {confirmReset
                    ? otherWarzoneCheckedCount > 0
                      ? `确认清空（含其他战区 ${otherWarzoneCheckedCount} 项）`
                      : '确认清空勾选'
                    : '清空勾选'}
                </button>

                {confirmReset ? (
                  <button
                    type="button"
                    className="checklist-btn checklist-btn-ghost"
                    onClick={handleCancelReset}
                  >
                    取消
                  </button>
                ) : null}
              </div>
            </div>

            <div
              className="checklist-warzone-bar"
              role="group"
              aria-label="按项目战区筛选必检条目"
            >
              <span className="checklist-bar-label">战区预设</span>
              <div className="checklist-pill-row">
                {WARZONE_ORDER.map((wz) => {
                  const active = state.warzone === wz;
                  return (
                    <button
                      key={wz}
                      type="button"
                      className={`checklist-pill${active ? ' is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => handleWarzoneChange(wz)}
                    >
                      {WARZONE_LABELS[wz]}
                    </button>
                  );
                })}
              </div>
            </div>

            <p
              id={statusRegionId}
              role="status"
              aria-live="polite"
              className={feedbackClassName}
            >
              {feedback.message}
            </p>

            {feedback.kind === 'failed' ? (
              <div className="checklist-manual-copy">
                <label
                  htmlFor={manualCopyId}
                  className="checklist-manual-copy-label"
                >
                  剪贴板不可用，请手动全选复制下方 Markdown 验收报告：
                </label>
                <textarea
                  id={manualCopyId}
                  readOnly
                  rows={6}
                  className="checklist-manual-copy-textarea"
                  value={manualCopyMarkdown}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </div>
            ) : null}
          </div>
        </header>

        {/* 2. Overall Progress & 5-Stage Stepper Overview */}
        <section className="checklist-summary-card" aria-label="总体验收进度">
          <div className="checklist-summary-top">
            <div className="checklist-percent-block">
              <span className="checklist-percent-value">
                {summary.completionPercent}%
              </span>
              <span className="checklist-percent-meta">
                {WARZONE_LABELS[state.warzone]} · 共 {summary.total} 项必检
              </span>
            </div>

            <div className="checklist-counts" aria-label="检查项状态计数">
              <span className="checklist-count-chip is-passed">
                已通过 <strong>{summary.passed}</strong>
              </span>
              <span className="checklist-meta-sep" aria-hidden="true">·</span>
              <span className="checklist-count-chip is-na">
                不适用 <strong>{summary.na}</strong>
              </span>
              <span className="checklist-meta-sep" aria-hidden="true">·</span>
              <span className="checklist-count-chip is-todo">
                待检查 <strong>{summary.remaining}</strong>
              </span>
            </div>
          </div>

          <div
            className="checklist-progress-track"
            role="progressbar"
            aria-label="总体验收完成度"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={summary.completionPercent}
          >
            <div
              className="checklist-progress-fill"
              style={{ transform: `scaleX(${overallScale})` }}
            />
          </div>

          <nav
            className="checklist-stepper"
            aria-label="按阶段筛选或跳转"
          >
            <button
              type="button"
              className={`checklist-step-pill${
                stageFilter === 'all' ? ' is-active' : ''
              }`}
              aria-pressed={stageFilter === 'all'}
              onClick={() => setStageFilter('all')}
            >
              <span className="checklist-step-name">全部阶段</span>
              <span className="checklist-step-count">
                {summary.passed + summary.na} / {summary.total}
              </span>
            </button>

            {STAGES.map((stage) => {
              const progress = progressByStage.get(stage.id);
              const done = (progress?.passed ?? 0) + (progress?.na ?? 0);
              const total = progress?.total ?? 0;
              const isCompleted = Boolean(progress?.completed);
              const isSelected = stageFilter === stage.id;

              return (
                <button
                  key={stage.id}
                  type="button"
                  className={`checklist-step-pill${
                    isSelected ? ' is-active' : ''
                  }${isCompleted ? ' is-completed' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => setStageFilter(stage.id)}
                >
                  <span className="checklist-step-name">
                    <span
                      className={`checklist-step-dot${
                        isCompleted ? ' is-completed' : ''
                      }`}
                      aria-hidden="true"
                    />
                    阶段 {stage.order}
                  </span>
                  <span className="checklist-step-count">
                    {total === 0 ? '无必检' : `${done} / ${total}`}
                  </span>
                </button>
              );
            })}
          </nav>

          {state.warzone !== 'all' && totalHiddenCount > 0 ? (
            <div className="checklist-hidden-banner">
              <span className="checklist-hidden-text">
                已按「{WARZONE_LABELS[state.warzone]}」筛选隐藏{' '}
                <strong>{totalHiddenCount}</strong> 项非本战区条目
              </span>
              <button
                type="button"
                className="checklist-btn checklist-btn-ghost checklist-btn-compact"
                aria-pressed={showInactiveItems}
                onClick={() => setShowInactiveItems((prev) => !prev)}
              >
                {showInactiveItems ? '隐藏非本战区项' : '显示非本战区项'}
              </button>
            </div>
          ) : null}
        </section>

        {/* 3. Stage Cards & Interactive Check Items */}
        <div className="checklist-stages">
          {visibleStages.map((stage) => {
            const progress = progressByStage.get(stage.id);
            const activeItems = stage.items.filter((item) =>
              isItemRequiredForWarzone(item, state.warzone),
            );
            const inactiveItems = stage.items.filter(
              (item) => !isItemRequiredForWarzone(item, state.warzone),
            );
            const doneCount = (progress?.passed ?? 0) + (progress?.na ?? 0);
            const totalCount = progress?.total ?? 0;
            const stageCompleted = Boolean(progress?.completed);
            const stageScale = totalCount === 0 ? 0 : doneCount / totalCount;

            return (
              <section
                key={stage.id}
                className={`checklist-stage-card${
                  stageCompleted ? ' is-completed' : ''
                }`}
                aria-label={stage.title}
              >
                <header className="checklist-stage-head">
                  <div className="checklist-stage-title-group">
                    <div className="checklist-stage-badges">
                      <span className="checklist-stage-badge">
                        阶段 {stage.order}
                      </span>
                      <span className="checklist-meta-sep" aria-hidden="true">·</span>
                      <span className="checklist-stage-subtitle">
                        {stage.subtitle}
                      </span>
                      {stageCompleted ? (
                        <>
                          <span className="checklist-meta-sep" aria-hidden="true">·</span>
                          <span className="checklist-stage-done-tag">
                            本阶段已闭环
                          </span>
                        </>
                      ) : null}
                    </div>
                    <h3 className="checklist-stage-title">{stage.title}</h3>
                    <p className="checklist-stage-gate">{stage.gateSummary}</p>
                  </div>

                  <div className="checklist-stage-meter">
                    <span className="checklist-stage-ratio">
                      {totalCount === 0
                        ? '本战区无必检'
                        : `${doneCount} / ${totalCount}`}
                    </span>
                    <div className="checklist-stage-track" aria-hidden="true">
                      <div
                        className="checklist-stage-fill"
                        style={{ transform: `scaleX(${stageScale})` }}
                      />
                    </div>
                  </div>
                </header>

                {activeItems.length === 0 ? (
                  <div className="checklist-stage-empty">
                    <span>
                      当前战区「{WARZONE_LABELS[state.warzone]}」在此阶段无必检条目。
                    </span>
                    {inactiveItems.length > 0 && !showInactiveItems ? (
                      <button
                        type="button"
                        className="checklist-btn checklist-btn-ghost checklist-btn-compact"
                        onClick={() => setShowInactiveItems(true)}
                      >
                        显示本阶段 {inactiveItems.length} 项非本战区条目
                      </button>
                    ) : null}
                  </div>
                ) : null}

                {activeItems.length > 0 ? (
                  <ul className="checklist-item-list">
                    {activeItems.map((item) => renderCheckItem(item, false))}
                  </ul>
                ) : null}

                {inactiveItems.length > 0 ? (
                  <div className="checklist-inactive-block">
                    {!showInactiveItems ? (
                      <p className="checklist-inactive-note">
                        已按当前战区隐藏 {inactiveItems.length} 项非必检条目
                      </p>
                    ) : (
                      <>
                        <p className="checklist-inactive-note">
                          以下 {inactiveItems.length} 项非「
                          {WARZONE_LABELS[state.warzone]}」必检（不计入当前战区进度）
                        </p>
                        <ul className="checklist-item-list is-inactive-list">
                          {inactiveItems.map((item) =>
                            renderCheckItem(item, true),
                          )}
                        </ul>
                      </>
                    )}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
