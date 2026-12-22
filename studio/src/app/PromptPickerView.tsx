import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type SetStateAction,
} from 'react';
import type { WarzoneId, WarzoneSpec } from '../packages/kb-catalog';
import type { MasteryLevel } from '../packages/mastery';
import { copyText } from './copy';
import { MASTERY_LABELS, MASTERY_SHORT_LABELS } from './masteryLabels';
import {
  assemblePlainPrompt,
  assembleWarzoneRows,
  buildPromptSegments,
  collectReferencedTerms,
  createInitialPickerDraft,
  hasUnfilledPlaceholder,
  isWarzoneDraftDirty,
  type AssembledRow,
  type PickerDraft,
  type PromptSegment,
  type ReferencedTermItem,
} from './pickerModel';
import './picker.css';

export {
  assemblePlainPrompt,
  buildPromptSegments,
  createInitialPickerDraft,
  type AssembledRow,
  type PickerDraft,
  type PromptSegment,
  type ReferencedTermItem,
};

export interface PromptPickerViewProps {
  warzones: readonly WarzoneSpec[];
  masteryRecords: Readonly<Record<string, MasteryLevel>>;
  termDisplayNames: ReadonlyMap<string, string>;
  onSelectTerm: (termId: string) => void;
  draft: PickerDraft;
  onDraftChange: Dispatch<SetStateAction<PickerDraft>>;
}

type StatusKind =
  | 'idle'
  | 'copied'
  | 'copied-with-placeholder'
  | 'reset'
  | 'failed';

interface StatusState {
  kind: StatusKind;
  message: string;
}

const STATUS_UI: Record<
  StatusKind,
  { buttonLabel: string; className: string }
> = {
  idle: {
    buttonLabel: '一键复制发令卡',
    className: 'sr-only',
  },
  copied: {
    buttonLabel: '已复制发令卡',
    className: 'picker-copy-status picker-copy-status-ok',
  },
  'copied-with-placeholder': {
    buttonLabel: '已复制（待填占位符）',
    className: 'picker-copy-status picker-copy-status-warn',
  },
  reset: {
    buttonLabel: '一键复制发令卡',
    className: 'picker-copy-status picker-copy-status-ok',
  },
  failed: {
    buttonLabel: '一键复制发令卡',
    className: 'picker-copy-status picker-copy-status-err',
  },
};

export function PromptPickerView({
  warzones,
  masteryRecords,
  termDisplayNames,
  onSelectTerm,
  draft,
  onDraftChange,
}: PromptPickerViewProps) {
  const uid = useId();
  const {
    activeWarzoneId,
    topicsByWarzone,
    selectionsByWarzone,
    includeNotes,
  } = draft;
  const [status, setStatus] = useState<StatusState>({ kind: 'idle', message: '' });

  const statusTimerRef = useRef<number | null>(null);
  const statusSeqRef = useRef(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    return () => {
      statusSeqRef.current += 1;
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
        statusTimerRef.current = null;
      }
    };
  }, []);

  const activeWarzone =
    warzones.find((wz) => wz.id === activeWarzoneId) ?? warzones[0];

  const topic = activeWarzone ? (topicsByWarzone[activeWarzone.id] ?? '') : '';

  const { selectedOptionIds, assembledRows } = useMemo(
    () =>
      assembleWarzoneRows(
        activeWarzone,
        activeWarzone ? selectionsByWarzone[activeWarzone.id] : undefined
      ),
    [activeWarzone, selectionsByWarzone]
  );

  const referencedTerms = useMemo(
    () => collectReferencedTerms(assembledRows, masteryRecords, termDisplayNames),
    [assembledRows, masteryRecords, termDisplayNames]
  );

  if (!activeWarzone) {
    return (
      <section className="picker-view" aria-label="发令卡拼装器">
        <div className="container">
          <p className="picker-empty">暂无可用战区发令卡数据。</p>
        </div>
      </section>
    );
  }

  const unseenCount = referencedTerms.filter(
    (item) => item.level === 'unseen'
  ).length;

  const currentWarzone = activeWarzone;
  const currentWarzoneId = currentWarzone.id;
  const isDirty = isWarzoneDraftDirty(draft, currentWarzoneId);

  function clearStatusTimer() {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }
  }

  function resetStatus() {
    statusSeqRef.current += 1;
    clearStatusTimer();
    setStatus((prev) =>
      prev.kind === 'idle' ? prev : { kind: 'idle', message: '' }
    );
  }

  function showTransientStatus(
    kind: Exclude<StatusKind, 'idle'>,
    message: string,
    durationMs: number
  ) {
    const seq = ++statusSeqRef.current;
    clearStatusTimer();
    setStatus({ kind, message });
    statusTimerRef.current = window.setTimeout(() => {
      if (statusSeqRef.current !== seq) return;
      statusTimerRef.current = null;
      setStatus({ kind: 'idle', message: '' });
    }, durationMs);
  }

  function switchWarzone(id: WarzoneId) {
    onDraftChange((prev) => ({ ...prev, activeWarzoneId: id }));
    resetStatus();
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (warzones.length === 0) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') {
      nextIdx = (idx + 1) % warzones.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + warzones.length) % warzones.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = warzones.length - 1;
    }
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = warzones[nextIdx];
      if (target) {
        switchWarzone(target.id);
        tabRefs.current[nextIdx]?.focus();
      }
    }
  }

  function handleTopicChange(value: string) {
    onDraftChange((prev) => {
      const nextTopics = { ...prev.topicsByWarzone };
      if (value.length === 0) {
        delete nextTopics[currentWarzoneId];
      } else {
        nextTopics[currentWarzoneId] = value;
      }
      return { ...prev, topicsByWarzone: nextTopics };
    });
    resetStatus();
  }

  function handleSelectOption(groupId: string, optionId: string) {
    const defaultOptionId = currentWarzone.groups.find(
      (group) => group.id === groupId
    )?.options[0]?.id;

    onDraftChange((prev) => {
      const nextWarzoneSelections = {
        ...(prev.selectionsByWarzone[currentWarzoneId] ?? {}),
      };
      if (optionId === defaultOptionId) {
        delete nextWarzoneSelections[groupId];
      } else {
        nextWarzoneSelections[groupId] = optionId;
      }
      const nextSelectionsByWarzone = { ...prev.selectionsByWarzone };
      if (Object.keys(nextWarzoneSelections).length === 0) {
        delete nextSelectionsByWarzone[currentWarzoneId];
      } else {
        nextSelectionsByWarzone[currentWarzoneId] = nextWarzoneSelections;
      }
      return {
        ...prev,
        selectionsByWarzone: nextSelectionsByWarzone,
      };
    });
    resetStatus();
  }

  function handleResetWarzone() {
    if (!isDirty) return;
    onDraftChange((prev) => {
      const nextTopics = { ...prev.topicsByWarzone };
      delete nextTopics[currentWarzoneId];
      const nextSelections = { ...prev.selectionsByWarzone };
      delete nextSelections[currentWarzoneId];
      return {
        ...prev,
        topicsByWarzone: nextTopics,
        selectionsByWarzone: nextSelections,
      };
    });
    showTransientStatus(
      'reset',
      `已重置「${currentWarzone.label}」的主题与选项。`,
      2400
    );
  }

  async function handleCopy() {
    const seq = ++statusSeqRef.current;
    clearStatusTimer();
    const plainPrompt = assemblePlainPrompt(
      currentWarzone,
      topic,
      selectedOptionIds,
      includeNotes
    );
    const ok = await copyText(plainPrompt);
    if (statusSeqRef.current !== seq) return;
    if (!ok) {
      showTransientStatus(
        'failed',
        '剪贴板写入失败，请检查浏览器权限或手动选中下方文本复制。',
        3800
      );
      return;
    }
    if (hasUnfilledPlaceholder(currentWarzone, topic, selectedOptionIds)) {
      showTransientStatus(
        'copied-with-placeholder',
        `已复制发令卡，但仍包含占位符 ${currentWarzone.placeholder}，粘贴给 AI 前记得替换。`,
        3800
      );
      return;
    }
    showTransientStatus(
      'copied',
      '已复制完整发令卡到剪贴板，可直接粘贴给 AI。',
      2200
    );
  }

  const statusUi = STATUS_UI[status.kind];

  const topicInputId = `${uid}-topic-${activeWarzone.id}`;
  const includeNotesId = `${uid}-include-notes`;
  const activeTabId = `${uid}-tab-${activeWarzone.id}`;
  const activePanelId = `${uid}-panel-${activeWarzone.id}`;
  const filledTopic = topic.trim().length > 0;

  return (
    <section className="picker-view" aria-label="发令卡拼装器">
      <div className="container">
      <div className="picker-intro">
        <div className="picker-intro-copy">
          <h2 className="picker-heading">战区发令卡拼装台</h2>
          <p className="picker-sub">
            选定战区、填入主题并挑选互斥配置。实时预览区同步生成可复制发令卡，点击行内术语可随时打开四层详解。
          </p>
        </div>

        <div
          className="picker-tablist"
          role="tablist"
          aria-label="选择任务战区"
        >
          {warzones.map((wz, idx) => {
            const isActive = wz.id === activeWarzone.id;
            return (
              <button
                key={wz.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${wz.id}`}
                aria-selected={isActive}
                aria-controls={isActive ? activePanelId : undefined}
                tabIndex={isActive ? 0 : -1}
                className={
                  isActive ? 'picker-tab picker-tab-active' : 'picker-tab'
                }
                onClick={() => switchWarzone(wz.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                <span className="picker-tab-label">{wz.label}</span>
                <span className="picker-tab-meta">
                  {wz.base.length}+{wz.groups.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={activePanelId}
        role="tabpanel"
        aria-labelledby={activeTabId}
        className="picker-layout"
      >
        <div className="picker-config">
          <div className="picker-card picker-step">
            <div className="picker-step-head">
              <span className="picker-step-badge">第 1 步</span>
              <label htmlFor={topicInputId} className="picker-step-title">
                {activeWarzone.placeholderLabel}
              </label>
            </div>
            <div className="picker-topic-row">
              <input
                id={topicInputId}
                type="text"
                className="picker-topic-input"
                placeholder={activeWarzone.placeholder}
                value={topic}
                onChange={(e) => handleTopicChange(e.target.value)}
                autoComplete="off"
              />
              {filledTopic && (
                <button
                  type="button"
                  className="picker-btn picker-btn-subtle"
                  onClick={() => handleTopicChange('')}
                >
                  清空
                </button>
              )}
            </div>
            <p className="picker-hint">
              {filledTopic
                ? '已实时替换预览区中的主题占位符。'
                : `未填写时将保留占位符 ${activeWarzone.placeholder}`}
            </p>
          </div>

          <div className="picker-step-stack">
            <div className="picker-step-divider">
              <span className="picker-step-badge">第 2 步</span>
              <span className="picker-step-title">
                配置互斥选项（每组单选）
              </span>
            </div>

            {activeWarzone.groups.map((group) => {
              const selectedId = selectedOptionIds[group.id];
              const groupName = `${uid}-${activeWarzone.id}-${group.id}`;
              return (
                <fieldset key={group.id} className="picker-card picker-group">
                  <legend className="picker-group-legend">
                    {group.label}
                  </legend>
                  <div className="picker-option-list">
                    {group.options.map((opt) => {
                      const isSelected = opt.id === selectedId;
                      return (
                        <div
                          key={opt.id}
                          className={
                            isSelected
                              ? 'picker-option-card picker-option-card-selected'
                              : 'picker-option-card'
                          }
                        >
                          <label className="picker-option-label">
                            <input
                              type="radio"
                              className="picker-radio"
                              name={groupName}
                              value={opt.id}
                              checked={isSelected}
                              onChange={() =>
                                handleSelectOption(group.id, opt.id)
                              }
                            />
                            <span className="picker-option-copy">
                              <span className="picker-option-title">
                                {opt.title}
                              </span>
                              {opt.note && (
                                <span className="picker-option-note">
                                  {opt.note}
                                </span>
                              )}
                            </span>
                          </label>

                          {opt.termIds.length > 0 && (
                            <div
                              className="picker-option-terms"
                              aria-label={`${opt.title} 涉及术语`}
                            >
                              {opt.termIds.map((termId) => {
                                const termLabel = termDisplayNames.get(termId);
                                if (!termLabel) return null;
                                const level =
                                  masteryRecords[termId] ?? 'unseen';
                                return (
                                  <button
                                    key={termId}
                                    type="button"
                                    className="picker-option-term-pill"
                                    onClick={() => onSelectTerm(termId)}
                                    aria-label={`查看「${termLabel}」详解（${MASTERY_LABELS[level]}）`}
                                  >
                                    <span
                                      className={`mastery-dot is-${level}`}
                                      aria-hidden="true"
                                    />
                                    <span>{termLabel}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </div>

        <aside className="picker-preview-col" aria-label="实时发令卡预览">
          <div className="picker-card picker-preview-card">
            <div className="picker-preview-head">
              <div>
                <h3 className="picker-preview-title">
                  {activeWarzone.label} · 实时发令卡
                </h3>
                <p className="picker-preview-meta">
                  共 {assembledRows.length} 条约束（底板{' '}
                  {activeWarzone.base.length} + 选项{' '}
                  {activeWarzone.groups.length}）
                </p>
              </div>
            </div>

            <div className="picker-toolbar">
              <label htmlFor={includeNotesId} className="picker-checkbox-label">
                <input
                  id={includeNotesId}
                  type="checkbox"
                  className="picker-checkbox"
                  checked={includeNotes}
                  onChange={(e) => {
                    onDraftChange((prev) => ({
                      ...prev,
                      includeNotes: e.target.checked,
                    }));
                    resetStatus();
                  }}
                />
                <span>保留 [中文说明] 标签</span>
              </label>

              <div className="picker-toolbar-actions">
                <button
                  type="button"
                  className="picker-btn picker-btn-accent"
                  onClick={handleCopy}
                >
                  {statusUi.buttonLabel}
                </button>
                <button
                  type="button"
                  className="picker-btn picker-btn-subtle"
                  disabled={!isDirty}
                  onClick={handleResetWarzone}
                >
                  重置本战区
                </button>
              </div>
            </div>

            <p
              role="status"
              aria-live="polite"
              className={statusUi.className}
            >
              {status.message}
            </p>

            <ol className="picker-prompt-list">
              {assembledRows.map((row) => {
                const segments = buildPromptSegments(
                  row.body,
                  row.spans,
                  activeWarzone.placeholder,
                  topic
                );
                return (
                  <li
                    key={row.key}
                    className={
                      row.kind === 'option'
                        ? 'picker-prompt-row picker-prompt-row-option'
                        : 'picker-prompt-row'
                    }
                  >
                    <div className="picker-prompt-row-head">
                      <span
                        className={
                          row.kind === 'option'
                            ? 'picker-row-badge picker-row-badge-option'
                            : 'picker-row-badge'
                        }
                      >
                        {row.badge}
                      </span>
                      {includeNotes && row.note && (
                        <span className="picker-row-note">[{row.note}]</span>
                      )}
                    </div>
                    <p className="picker-prompt-body">
                      {segments.map((seg, idx) => {
                        if (seg.kind === 'text') {
                          return <span key={idx}>{seg.text}</span>;
                        }
                        if (seg.kind === 'topic') {
                          return (
                            <mark
                              key={idx}
                              className={
                                seg.filled
                                  ? 'prompt-topic prompt-topic-filled'
                                  : 'prompt-topic prompt-topic-empty'
                              }
                            >
                              {seg.text}
                            </mark>
                          );
                        }
                        const level = masteryRecords[seg.termId] ?? 'unseen';
                        const termLabel =
                          termDisplayNames.get(seg.termId) ?? seg.text;
                        return (
                          <button
                            key={`${seg.termId}-${idx}`}
                            type="button"
                            className="prompt-term-chip"
                            onClick={() => onSelectTerm(seg.termId)}
                            aria-label={`${termLabel}（${MASTERY_LABELS[level]}），点击查看详解`}
                          >
                            <span
                              className={`mastery-dot is-${level}`}
                              aria-hidden="true"
                            />
                            <span>{seg.text}</span>
                          </button>
                        );
                      })}
                    </p>
                  </li>
                );
              })}
            </ol>

            <section
              className="picker-ref-strip"
              aria-label="本卡涉及术语"
            >
              <div className="picker-ref-head">
                <h4 className="picker-ref-title">
                  本卡涉及术语 · 点击查看四层详解
                </h4>
                <span className="picker-ref-count">
                  共 {referencedTerms.length} 项 · 未了解 {unseenCount} 项
                </span>
              </div>

              {referencedTerms.length === 0 ? (
                <p className="picker-hint">当前组合暂无关联术语。</p>
              ) : (
                <div className="picker-ref-list">
                  {referencedTerms.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`picker-ref-chip picker-ref-chip-${item.level}`}
                      onClick={() => onSelectTerm(item.id)}
                      aria-label={`查看「${item.zhName}」四层详解（${MASTERY_LABELS[item.level]}）`}
                    >
                      <span
                        className={`mastery-dot is-${item.level}`}
                        aria-hidden="true"
                      />
                      <span className="picker-ref-name">{item.zhName}</span>
                      <span className="picker-ref-level">
                        {MASTERY_SHORT_LABELS[item.level]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </aside>
      </div>
      </div>
    </section>
  );
}
