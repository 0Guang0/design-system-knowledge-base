import { resolveStorage, type StorageAdapter } from '../../mastery';
import {
  WARZONE_LABELS,
  getValidChecklistItemIds,
  isItemRequiredForWarzone,
  listChecklistStages,
  type CheckItemStatus,
  type ChecklistWarzone,
  type StageId,
} from './stages';

export interface ChecklistState {
  projectName: string;
  warzone: ChecklistWarzone;
  items: Record<string, CheckItemStatus>;
}

export interface StageProgress {
  stageId: StageId;
  total: number;
  passed: number;
  na: number;
  remaining: number;
  completed: boolean;
}

export interface ChecklistSummary {
  total: number;
  passed: number;
  na: number;
  remaining: number;
  completionPercent: number;
  stages: readonly StageProgress[];
}

export const CHECKLIST_STORAGE_KEY = 'dsk_studio_checklist_v1';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const STATUS_MARKERS: Record<CheckItemStatus, string> = {
  pass: '[x]',
  na: '[~] (不适用)',
  todo: '[ ]',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCheckItemStatus(value: unknown): value is CheckItemStatus {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(STATUS_MARKERS, value);
}

function isChecklistWarzone(value: unknown): value is ChecklistWarzone {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(WARZONE_LABELS, value);
}

export function createDefaultChecklistState(): ChecklistState {
  return {
    projectName: '',
    warzone: 'all',
    items: {},
  };
}

function saveChecklistState(state: ChecklistState, storage?: StorageAdapter): void {
  try {
    resolveStorage(storage)?.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Silently degrade to in-memory state in strict file:// or privacy modes.
  }
}

export function loadChecklistState(storage?: StorageAdapter): ChecklistState {
  try {
    const raw = resolveStorage(storage)?.getItem(CHECKLIST_STORAGE_KEY);
    if (raw === null || raw === undefined) {
      return createDefaultChecklistState();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return createDefaultChecklistState();
    }

    const projectName = typeof parsed.projectName === 'string' ? parsed.projectName : '';
    const warzone: ChecklistWarzone = isChecklistWarzone(parsed.warzone) ? parsed.warzone : 'all';
    const items: Record<string, CheckItemStatus> = {};
    const validItemIds = getValidChecklistItemIds();

    if (isRecord(parsed.items)) {
      for (const [itemId, status] of Object.entries(parsed.items)) {
        if (DANGEROUS_KEYS.has(itemId) || !validItemIds.has(itemId)) {
          continue;
        }
        if (isCheckItemStatus(status)) {
          items[itemId] = status;
        }
      }
    }

    return { projectName, warzone, items };
  } catch {
    return createDefaultChecklistState();
  }
}

export function setChecklistItemStatus(
  state: ChecklistState,
  itemId: string,
  status: CheckItemStatus,
  storage?: StorageAdapter,
): ChecklistState {
  if (
    DANGEROUS_KEYS.has(itemId) ||
    !getValidChecklistItemIds().has(itemId) ||
    !isCheckItemStatus(status)
  ) {
    return state;
  }

  const next: ChecklistState = {
    ...state,
    items: {
      ...state.items,
      [itemId]: status,
    },
  };
  saveChecklistState(next, storage);
  return next;
}

export function setChecklistWarzone(
  state: ChecklistState,
  warzone: ChecklistWarzone,
  storage?: StorageAdapter,
): ChecklistState {
  if (!isChecklistWarzone(warzone)) {
    return state;
  }

  const next: ChecklistState = {
    ...state,
    warzone,
    items: { ...state.items },
  };
  saveChecklistState(next, storage);
  return next;
}

export function setChecklistProjectName(
  state: ChecklistState,
  projectName: string,
  storage?: StorageAdapter,
): ChecklistState {
  const next: ChecklistState = {
    ...state,
    projectName,
    items: { ...state.items },
  };
  saveChecklistState(next, storage);
  return next;
}

/**
 * Clears all item check statuses back to `'todo'` while preserving `projectName` and `warzone`.
 */
export function resetChecklistState(
  state: ChecklistState,
  storage?: StorageAdapter,
): ChecklistState {
  const next: ChecklistState = {
    projectName: state.projectName,
    warzone: state.warzone,
    items: {},
  };
  saveChecklistState(next, storage);
  return next;
}

function getItemStatus(state: ChecklistState, itemId: string): CheckItemStatus {
  return state.items[itemId] ?? 'todo';
}

export function summarizeChecklist(state: ChecklistState): ChecklistSummary {
  let total = 0;
  let passed = 0;
  let na = 0;
  let remaining = 0;

  const stages: StageProgress[] = listChecklistStages().map((stage) => {
    let stageTotal = 0;
    let stagePassed = 0;
    let stageNa = 0;
    let stageRemaining = 0;

    for (const item of stage.items) {
      if (!isItemRequiredForWarzone(item, state.warzone)) {
        continue;
      }
      stageTotal += 1;
      const status = getItemStatus(state, item.id);
      switch (status) {
        case 'pass':
          stagePassed += 1;
          break;
        case 'na':
          stageNa += 1;
          break;
        case 'todo':
          stageRemaining += 1;
          break;
        default: {
          const _exhaustive: never = status;
          return _exhaustive;
        }
      }
    }

    total += stageTotal;
    passed += stagePassed;
    na += stageNa;
    remaining += stageRemaining;

    return {
      stageId: stage.id,
      total: stageTotal,
      passed: stagePassed,
      na: stageNa,
      remaining: stageRemaining,
      completed: stageTotal > 0 && stageRemaining === 0,
    };
  });

  const completionPercent = total === 0 ? 0 : Math.round(((passed + na) / total) * 100);

  return {
    total,
    passed,
    na,
    remaining,
    completionPercent,
    stages,
  };
}

export function formatChecklistMarkdown(state: ChecklistState): string {
  const summary = summarizeChecklist(state);
  const displayName = state.projectName.trim() || '未命名项目';
  const warzoneLabel = WARZONE_LABELS[state.warzone];

  const lines: string[] = [
    `# 五阶段验收清单 · ${displayName}`,
    '',
    `- **战区筛选**：${warzoneLabel} (\`${state.warzone}\`)`,
    `- **完成进度**：${summary.completionPercent}%（已通过 ${summary.passed} / 不适用 ${summary.na} / 待办 ${summary.remaining} / 合计 ${summary.total}）`,
    '',
  ];

  const stages = listChecklistStages();
  for (let i = 0; i < stages.length; i += 1) {
    const stage = stages[i];
    const progress = summary.stages[i];
    if (!stage || !progress) {
      continue;
    }

    const activeItems = stage.items.filter((item) => isItemRequiredForWarzone(item, state.warzone));
    lines.push(`## ${stage.title}（${stage.subtitle}）`);
    lines.push(`> ${stage.gateSummary}`);
    lines.push('');

    if (activeItems.length === 0) {
      lines.push('- （本战区无必选验收项）');
      lines.push('');
      continue;
    }

    for (const item of activeItems) {
      const status = getItemStatus(state, item.id);
      const marker = STATUS_MARKERS[status];
      const termSuffix =
        item.relatedTermIds.length > 0
          ? ` · 术语：${item.relatedTermIds.map((id) => `\`${id}\``).join(' ')}`
          : '';
      lines.push(`- ${marker} **${item.title}** — ${item.metric}${termSuffix}（来源：\`${item.referenceSource}\`）`);
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd();
}
