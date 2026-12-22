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
import {
  getTermById,
  type PromptTermSpan,
  type WarzoneSpec,
} from '../packages/kb-catalog';
import type { MasteryLevel } from '../packages/mastery';
import { copyText } from './copy';
import { stripMarkdown } from './markdown';
import {
  MASTERY_LABELS,
  MASTERY_ORDER,
  MASTERY_SHORT_LABELS,
} from './masteryLabels';
import './picker.css';

export type PromptSegment =
  | { kind: 'text'; text: string }
  | { kind: 'topic'; text: string; filled: boolean }
  | { kind: 'term'; text: string; termId: string };

export interface PickerDraft {
  activeWarzoneId: string;
  topicsByWarzone: Record<string, string>;
  selectionsByWarzone: Record<string, Record<string, string>>;
  includeNotes: boolean;
}

export interface PromptPickerViewProps {
  warzones: readonly WarzoneSpec[];
  masteryRecords: Readonly<Record<string, MasteryLevel>>;
  onSelectTerm: (termId: string) => void;
  draft?: PickerDraft;
  onDraftChange?: Dispatch<SetStateAction<PickerDraft>>;
}

type CopyStatus = 'idle' | 'copied' | 'failed';

interface RangeMarker {
  start: number;
  end: number;
  segment:
    | { kind: 'topic'; text: string; filled: boolean }
    | { kind: 'term'; text: string; termId: string };
}

function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Split a prompt body into ordered text, topic-placeholder, and clickable term segments.
 * Preserves exact text slices for all non-overlapping spans outside placeholder ranges.
 */
export function buildPromptSegments(
  body: string,
  spans: readonly PromptTermSpan[],
  placeholder?: string,
  topic?: string
): PromptSegment[] {
  const markers: RangeMarker[] = [];
  const placeholderRanges: Array<{ start: number; end: number }> = [];

  if (placeholder && placeholder.length > 0) {
    const trimmedTopic = (topic ?? '').trim();
    const filled = trimmedTopic.length > 0;
    const topicText = filled ? trimmedTopic : placeholder;

    let searchFrom = 0;
    while (searchFrom <= body.length - placeholder.length) {
      const idx = body.indexOf(placeholder, searchFrom);
      if (idx === -1) break;
      const end = idx + placeholder.length;
      placeholderRanges.push({ start: idx, end });
      markers.push({
        start: idx,
        end,
        segment: { kind: 'topic', text: topicText, filled },
      });
      searchFrom = end;
    }
  }

  const sortedSpans = [...spans].sort(
    (a, b) => a.start - b.start || b.end - b.start - (a.end - a.start)
  );
  const acceptedSpanRanges: Array<{ start: number; end: number }> = [];

  for (const span of sortedSpans) {
    if (
      span.start < 0 ||
      span.start >= span.end ||
      span.end > body.length
    ) {
      continue;
    }
    if (
      placeholderRanges.some((r) =>
        rangesOverlap(span.start, span.end, r.start, r.end)
      )
    ) {
      continue;
    }
    if (
      acceptedSpanRanges.some((r) =>
        rangesOverlap(span.start, span.end, r.start, r.end)
      )
    ) {
      continue;
    }
    acceptedSpanRanges.push({ start: span.start, end: span.end });
    markers.push({
      start: span.start,
      end: span.end,
      segment: {
        kind: 'term',
        text: body.slice(span.start, span.end),
        termId: span.termId,
      },
    });
  }

  markers.sort((a, b) => a.start - b.start);

  const segments: PromptSegment[] = [];
  let cursor = 0;

  for (const marker of markers) {
    if (marker.start > cursor) {
      segments.push({ kind: 'text', text: body.slice(cursor, marker.start) });
    }
    segments.push(marker.segment);
    cursor = marker.end;
  }

  if (cursor < body.length) {
    segments.push({ kind: 'text', text: body.slice(cursor) });
  }

  return segments;
}

function resolveGroupOption(
  group: WarzoneSpec['groups'][number],
  selectedOptionIds: Readonly<Record<string, string>>
) {
  const chosenId = selectedOptionIds[group.id];
  return (
    group.options.find((opt) => opt.id === chosenId) ?? group.options[0]
  );
}

/**
 * Assemble the plain-text prompt card for clipboard copy.
 */
export function assemblePlainPrompt(
  warzone: WarzoneSpec,
  topic: string,
  selectedOptionIds: Readonly<Record<string, string>>,
  includeNotes: boolean
): string {
  const replacement = topic.trim() || warzone.placeholder;
  const formatLine = (note: string, body: string): string => {
    const substituted = warzone.placeholder
      ? body.split(warzone.placeholder).join(replacement)
      : body;
    return includeNotes && note ? `[${note}] ${substituted}` : substituted;
  };

  const lines: string[] = [];
  for (const row of warzone.base) {
    lines.push(formatLine(row.note, row.body));
  }
  for (const group of warzone.groups) {
    const selected = resolveGroupOption(group, selectedOptionIds);
    if (selected) {
      lines.push(formatLine(selected.note, selected.body));
    }
  }
  return lines.join('\n');
}

function masteryRank(level: MasteryLevel): number {
  const idx = MASTERY_ORDER.indexOf(level);
  return idx === -1 ? 0 : idx;
}

export function PromptPickerView({
  warzones,
  masteryRecords,
  onSelectTerm,
  draft,
  onDraftChange,
}: PromptPickerViewProps) {
  const uid = useId();
  const [internalDraft, setInternalDraft] = useState<PickerDraft>(() => ({
    activeWarzoneId: warzones[0]?.id ?? '',
    topicsByWarzone: {},
    selectionsByWarzone: {},
    includeNotes: false,
  }));
  const currentDraft = draft ?? internalDraft;
  const updateDraft = onDraftChange ?? setInternalDraft;
  const {
    activeWarzoneId,
    topicsByWarzone,
    selectionsByWarzone,
    includeNotes,
  } = currentDraft;
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');

  const copyTimerRef = useRef<number | null>(null);
  const copySeqRef = useRef(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    return () => {
      copySeqRef.current += 1;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const activeWarzone =
    warzones.find((wz) => wz.id === activeWarzoneId) ?? warzones[0];

  const topic = activeWarzone ? (topicsByWarzone[activeWarzone.id] ?? '') : '';

  const selectedOptionIds = useMemo<Record<string, string>>(() => {
    if (!activeWarzone) return {};
    const saved = selectionsByWarzone[activeWarzone.id] ?? {};
    const resolved: Record<string, string> = {};
    for (const group of activeWarzone.groups) {
      const opt = resolveGroupOption(group, saved);
      if (opt) {
        resolved[group.id] = opt.id;
      }
    }
    return resolved;
  }, [activeWarzone, selectionsByWarzone]);

  const assembledRows = useMemo(() => {
    if (!activeWarzone) return [];
    const rows: Array<{
      key: string;
      kind: 'base' | 'option';
      badge: string;
      note: string;
      body: string;
      spans: readonly PromptTermSpan[];
      termIds: readonly string[];
    }> = [];

    activeWarzone.base.forEach((row, idx) => {
      rows.push({
        key: `base-${idx}`,
        kind: 'base',
        badge: `底板 ${String(idx + 1).padStart(2, '0')}`,
        note: row.note,
        body: row.body,
        spans: row.spans,
        termIds: row.termIds,
      });
    });

    activeWarzone.groups.forEach((group) => {
      const opt = resolveGroupOption(group, selectedOptionIds);
      if (opt) {
        rows.push({
          key: `opt-${group.id}-${opt.id}`,
          kind: 'option',
          badge: `${group.label} · ${opt.title}`,
          note: opt.note,
          body: opt.body,
          spans: opt.spans,
          termIds: opt.termIds,
        });
      }
    });

    return rows;
  }, [activeWarzone, selectedOptionIds]);

  const referencedTerms = useMemo(() => {
    const seen = new Set<string>();
    for (const row of assembledRows) {
      for (const id of row.termIds) {
        seen.add(id);
      }
      for (const span of row.spans) {
        seen.add(span.termId);
      }
    }

    const items: Array<{
      id: string;
      zhName: string;
      nickname: string;
      level: MasteryLevel;
    }> = [];

    for (const id of seen) {
      const term = getTermById(id);
      if (!term) continue;
      items.push({
        id: term.id,
        zhName: stripMarkdown(term.zhName),
        nickname: term.nickname,
        level: masteryRecords[term.id] ?? 'unseen',
      });
    }

    items.sort((a, b) => {
      const diff = masteryRank(a.level) - masteryRank(b.level);
      if (diff !== 0) return diff;
      return a.zhName.localeCompare(b.zhName, 'zh-Hans-CN');
    });

    return items;
  }, [assembledRows, masteryRecords]);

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

  function clearCopyTimer() {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }

  function switchWarzone(id: string) {
    updateDraft((prev) => ({ ...prev, activeWarzoneId: id }));
    copySeqRef.current += 1;
    clearCopyTimer();
    setCopyStatus('idle');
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

  const currentWarzoneId = activeWarzone.id;

  function handleTopicChange(value: string) {
    updateDraft((prev) => ({
      ...prev,
      topicsByWarzone: { ...prev.topicsByWarzone, [currentWarzoneId]: value },
    }));
  }

  function handleSelectOption(groupId: string, optionId: string) {
    updateDraft((prev) => ({
      ...prev,
      selectionsByWarzone: {
        ...prev.selectionsByWarzone,
        [currentWarzoneId]: {
          ...(prev.selectionsByWarzone[currentWarzoneId] ?? {}),
          [groupId]: optionId,
        },
      },
    }));
  }

  function handleResetWarzone() {
    updateDraft((prev) => {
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
    copySeqRef.current += 1;
    clearCopyTimer();
    setCopyStatus('idle');
  }

  async function handleCopy() {
    if (!activeWarzone) return;
    const seq = ++copySeqRef.current;
    clearCopyTimer();
    const plainPrompt = assemblePlainPrompt(
      activeWarzone,
      topic,
      selectedOptionIds,
      includeNotes
    );
    const ok = await copyText(plainPrompt);
    if (copySeqRef.current !== seq) return;
    setCopyStatus(ok ? 'copied' : 'failed');
    copyTimerRef.current = window.setTimeout(
      () => {
        if (copySeqRef.current !== seq) return;
        copyTimerRef.current = null;
        setCopyStatus('idle');
      },
      ok ? 2200 : 3800
    );
  }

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
            选定战区、填入主题并挑选互斥配置。右侧实时生成可复制发令卡，点击行内术语可随时打开四层详解。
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
                ? '已实时替换右侧预览中的主题占位符。'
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
                                const term = getTermById(termId);
                                if (!term) return null;
                                const level =
                                  masteryRecords[term.id] ?? 'unseen';
                                const termLabel = stripMarkdown(term.zhName);
                                return (
                                  <button
                                    key={term.id}
                                    type="button"
                                    className="picker-option-term-pill"
                                    onClick={() => onSelectTerm(term.id)}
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
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      includeNotes: e.target.checked,
                    }))
                  }
                />
                <span>保留 [中文说明] 标签</span>
              </label>

              <div className="picker-toolbar-actions">
                <button
                  type="button"
                  className="picker-btn picker-btn-accent"
                  onClick={handleCopy}
                >
                  {copyStatus === 'copied' ? '已复制发令卡' : '一键复制发令卡'}
                </button>
                <button
                  type="button"
                  className="picker-btn picker-btn-subtle"
                  onClick={handleResetWarzone}
                >
                  重置本战区
                </button>
              </div>
            </div>

            <p
              role="status"
              aria-live="polite"
              className={
                copyStatus === 'copied'
                  ? 'picker-copy-status picker-copy-status-ok'
                  : copyStatus === 'failed'
                    ? 'picker-copy-status picker-copy-status-err'
                    : 'sr-only'
              }
            >
              {copyStatus === 'copied'
                ? '已复制完整发令卡到剪贴板，可直接粘贴给 AI。'
                : copyStatus === 'failed'
                  ? '剪贴板写入失败，请检查浏览器权限或手动选中下方文本复制。'
                  : ''}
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
                        const term = getTermById(seg.termId);
                        const level = masteryRecords[seg.termId] ?? 'unseen';
                        const termLabel = term
                          ? stripMarkdown(term.zhName)
                          : seg.text;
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
