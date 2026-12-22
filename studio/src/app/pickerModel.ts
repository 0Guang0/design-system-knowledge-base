import type {
  PromptTermSpan,
  WarzoneId,
  WarzoneSpec,
} from '../packages/kb-catalog';
import type { MasteryLevel } from '../packages/mastery';
import { MASTERY_ORDER } from './masteryLabels';

export type PromptSegment =
  | { kind: 'text'; text: string }
  | { kind: 'topic'; text: string; filled: boolean }
  | { kind: 'term'; text: string; termId: string };

export interface PickerDraft {
  activeWarzoneId: WarzoneId | null;
  topicsByWarzone: Partial<Record<WarzoneId, string>>;
  selectionsByWarzone: Partial<Record<WarzoneId, Record<string, string>>>;
  includeNotes: boolean;
}

export interface AssembledRow {
  key: string;
  kind: 'base' | 'option';
  badge: string;
  note: string;
  body: string;
  spans: readonly PromptTermSpan[];
  termIds: readonly string[];
}

export interface ReferencedTermItem {
  id: string;
  zhName: string;
  level: MasteryLevel;
}

interface RangeMarker {
  start: number;
  end: number;
  segment: Exclude<PromptSegment, { kind: 'text' }>;
}

function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function createInitialPickerDraft(
  warzones: readonly WarzoneSpec[]
): PickerDraft {
  return {
    activeWarzoneId: warzones[0]?.id ?? null,
    topicsByWarzone: {},
    selectionsByWarzone: {},
    includeNotes: false,
  };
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
  return group.options.find((opt) => opt.id === chosenId) ?? group.options[0];
}

/**
 * Assemble the ordered rows (base + resolved option per group) for preview and term collection.
 */
export function assembleWarzoneRows(
  warzone: WarzoneSpec | undefined,
  savedSelections: Readonly<Record<string, string>> = {}
): { selectedOptionIds: Record<string, string>; assembledRows: AssembledRow[] } {
  if (!warzone) {
    return { selectedOptionIds: {}, assembledRows: [] };
  }

  const resolved: Record<string, string> = {};
  const rows: AssembledRow[] = [];

  warzone.base.forEach((row, idx) => {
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

  for (const group of warzone.groups) {
    const opt = resolveGroupOption(group, savedSelections);
    if (opt) {
      resolved[group.id] = opt.id;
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
  }

  return { selectedOptionIds: resolved, assembledRows: rows };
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

/**
 * Collect deduplicated referenced terms from assembled rows, sorted by mastery then name.
 */
export function collectReferencedTerms(
  assembledRows: readonly AssembledRow[],
  masteryRecords: Readonly<Record<string, MasteryLevel>>,
  termDisplayNames: ReadonlyMap<string, string>
): ReferencedTermItem[] {
  const seen = new Set<string>();
  for (const row of assembledRows) {
    for (const id of row.termIds) {
      seen.add(id);
    }
  }

  const items: ReferencedTermItem[] = [];
  for (const id of seen) {
    const zhName = termDisplayNames.get(id);
    if (!zhName) continue;
    items.push({
      id,
      zhName,
      level: masteryRecords[id] ?? 'unseen',
    });
  }

  items.sort((a, b) => {
    const diff =
      MASTERY_ORDER.indexOf(a.level) - MASTERY_ORDER.indexOf(b.level);
    if (diff !== 0) return diff;
    return a.zhName.localeCompare(b.zhName, 'zh-Hans-CN');
  });

  return items;
}

/**
 * Return true when the given warzone has a user-entered topic or explicit option selection.
 */
export function isWarzoneDraftDirty(
  draft: PickerDraft,
  warzoneId: WarzoneId
): boolean {
  const topic = draft.topicsByWarzone[warzoneId] ?? '';
  if (topic.length > 0) return true;
  const selections = draft.selectionsByWarzone[warzoneId];
  return selections !== undefined && Object.keys(selections).length > 0;
}

/**
 * Return true when copying the assembled warzone prompt would still contain its placeholder token.
 */
export function hasUnfilledPlaceholder(
  warzone: WarzoneSpec,
  topic: string,
  selectedOptionIds: Readonly<Record<string, string>> = {}
): boolean {
  if (!warzone.placeholder) return false;
  const replacement = topic.trim() || warzone.placeholder;
  if (!replacement.includes(warzone.placeholder)) return false;
  const { assembledRows } = assembleWarzoneRows(warzone, selectedOptionIds);
  return assembledRows.some((row) => row.body.includes(warzone.placeholder));
}
