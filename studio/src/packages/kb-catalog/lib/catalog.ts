import rawKbIr from '../../../generated/kb-ir.json';

export type DomainId =
  | 'visual'
  | '3d'
  | 'motion'
  | 'perf'
  | 'web'
  | 'world'
  | 'film'
  | 'deck'
  | 'game'
  | 'qa';

export type WarzoneId = 'web' | 'world' | 'film' | 'deck' | 'game';

export interface PromptUsage {
  warzoneId: WarzoneId;
  warzoneLabel: string;
  kind: 'base' | 'option';
  groupTitle?: string;
  optionTitle?: string;
  note: string;
  body: string;
}

export interface ReferenceExcerpt {
  anchor: string;
  file: string;
  heading: string;
  markdown: string;
}

export interface TermRecord {
  id: string;
  domain: DomainId;
  domainLabel: string;
  nickname: string;
  zhName: string;
  enName: string;
  oneLiner: string;
  learnSource: {
    file: string;
    anchor: string;
    heading: string;
  };
  symptom: string;
  metaphor: string;
  howToUse?: string;
  benchmarkNote?: string;
  deepDive?: {
    summary: string;
    markdown: string;
  };
  prerequisites: string[];
  guideWarzones: WarzoneId[];
  promptUsages: readonly PromptUsage[];
  referenceAnchor?: string;
}

export interface PromptTermSpan {
  start: number;
  end: number;
  termId: string;
}

export interface PickerBaseRow {
  note: string;
  body: string;
  spans: PromptTermSpan[];
  termIds: string[];
}

export interface PickerOption {
  id: string;
  title: string;
  note: string;
  body: string;
  spans: PromptTermSpan[];
  termIds: string[];
}

export interface PickerOptionGroup {
  id: string;
  label: string;
  options: PickerOption[];
}

export interface WarzoneSpec {
  id: WarzoneId;
  label: string;
  file: string;
  baseCount: number;
  optionCount: number;
  placeholder: string;
  placeholderLabel: string;
  base: PickerBaseRow[];
  groups: PickerOptionGroup[];
}

export interface KBIR {
  schemaVersion: 1;
  contentHash: string;
  stats: {
    totalTerms: number;
    uniqueLearnAnchors: number;
    withSymptom: number;
    withHowToUse: number;
    withDeepDive: number;
    withReference: number;
    withPromptUsage: number;
  };
  domains: Array<{
    id: DomainId;
    label: string;
    count: number;
  }>;
  references: Record<string, ReferenceExcerpt>;
  terms: TermRecord[];
  warzones: WarzoneSpec[];
}

const VALID_DOMAINS: ReadonlySet<string> = new Set<DomainId>([
  'visual',
  '3d',
  'motion',
  'perf',
  'web',
  'world',
  'film',
  'deck',
  'game',
  'qa',
]);

const VALID_WARZONES: ReadonlySet<string> = new Set<WarzoneId>([
  'web',
  'world',
  'film',
  'deck',
  'game',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function parsePromptUsage(entry: unknown, idx: number): PromptUsage {
  if (
    !isRecord(entry) ||
    typeof entry.warzoneId !== 'string' ||
    !VALID_WARZONES.has(entry.warzoneId) ||
    typeof entry.warzoneLabel !== 'string' ||
    (entry.kind !== 'base' && entry.kind !== 'option') ||
    typeof entry.note !== 'string' ||
    typeof entry.body !== 'string'
  ) {
    throw new Error(`Invalid kb-ir.json: invalid prompt at prompts[${idx}]`);
  }
  return {
    warzoneId: entry.warzoneId as WarzoneId,
    warzoneLabel: entry.warzoneLabel,
    kind: entry.kind,
    ...(typeof entry.groupTitle === 'string' ? { groupTitle: entry.groupTitle } : {}),
    ...(typeof entry.optionTitle === 'string' ? { optionTitle: entry.optionTitle } : {}),
    note: entry.note,
    body: entry.body,
  };
}

function validateReferences(references: Record<string, unknown>): void {
  for (const [key, ref] of Object.entries(references)) {
    if (
      !isRecord(ref) ||
      typeof ref.anchor !== 'string' ||
      typeof ref.file !== 'string' ||
      typeof ref.heading !== 'string' ||
      typeof ref.markdown !== 'string'
    ) {
      throw new Error(`Invalid kb-ir.json: invalid reference at references["${key}"]`);
    }
  }
}

function validateTermShape(entry: unknown, idx: number): Record<string, unknown> {
  if (
    !isRecord(entry) ||
    typeof entry.id !== 'string' ||
    typeof entry.domain !== 'string' ||
    !VALID_DOMAINS.has(entry.domain) ||
    typeof entry.zhName !== 'string' ||
    typeof entry.enName !== 'string' ||
    typeof entry.nickname !== 'string' ||
    typeof entry.oneLiner !== 'string' ||
    typeof entry.symptom !== 'string' ||
    typeof entry.metaphor !== 'string' ||
    !isStringArray(entry.prerequisites) ||
    !Array.isArray(entry.guideWarzones) ||
    !entry.guideWarzones.every((wz) => typeof wz === 'string' && VALID_WARZONES.has(wz)) ||
    !isRecord(entry.learnSource) ||
    typeof entry.learnSource.file !== 'string' ||
    typeof entry.learnSource.anchor !== 'string' ||
    typeof entry.learnSource.heading !== 'string' ||
    !Array.isArray(entry.promptUsageIds)
  ) {
    throw new Error(`Invalid kb-ir.json: invalid term entry at terms[${idx}]`);
  }
  return entry;
}

function parseTermSpans(
  rawSpans: unknown,
  bodyLength: number,
  validTermIds: ReadonlySet<string>,
  context: string,
): PromptTermSpan[] {
  if (!Array.isArray(rawSpans)) {
    throw new Error(`Invalid kb-ir.json: expected spans array at ${context}`);
  }
  let prevEnd = -1;
  return rawSpans.map((raw, idx) => {
    if (
      !isRecord(raw) ||
      typeof raw.start !== 'number' ||
      !Number.isInteger(raw.start) ||
      typeof raw.end !== 'number' ||
      !Number.isInteger(raw.end) ||
      typeof raw.termId !== 'string'
    ) {
      throw new Error(`Invalid kb-ir.json: invalid span at ${context}.spans[${idx}]`);
    }
    if (raw.start < 0 || raw.start >= raw.end || raw.end > bodyLength) {
      throw new Error(
        `Invalid kb-ir.json: span out of bounds (${raw.start}, ${raw.end}) for length ${bodyLength} at ${context}.spans[${idx}]`,
      );
    }
    if (raw.start < prevEnd) {
      throw new Error(`Invalid kb-ir.json: overlapping or unsorted span at ${context}.spans[${idx}]`);
    }
    if (!validTermIds.has(raw.termId)) {
      throw new Error(`Invalid kb-ir.json: unknown span termId "${raw.termId}" at ${context}.spans[${idx}]`);
    }
    prevEnd = raw.end;
    return {
      start: raw.start,
      end: raw.end,
      termId: raw.termId,
    };
  });
}

function parseTermIdList(
  rawTermIds: unknown,
  validTermIds: ReadonlySet<string>,
  context: string,
): string[] {
  if (!isStringArray(rawTermIds)) {
    throw new Error(`Invalid kb-ir.json: expected string[] termIds at ${context}`);
  }
  for (const tid of rawTermIds) {
    if (!validTermIds.has(tid)) {
      throw new Error(`Invalid kb-ir.json: unknown termId "${tid}" at ${context}.termIds`);
    }
  }
  return [...rawTermIds];
}

function parseWarzoneSpec(
  entry: unknown,
  idx: number,
  validTermIds: ReadonlySet<string>,
): WarzoneSpec {
  const ctx = `warzones[${idx}]`;
  if (
    !isRecord(entry) ||
    typeof entry.id !== 'string' ||
    !VALID_WARZONES.has(entry.id) ||
    typeof entry.label !== 'string' ||
    typeof entry.file !== 'string' ||
    typeof entry.baseCount !== 'number' ||
    !Number.isInteger(entry.baseCount) ||
    typeof entry.optionCount !== 'number' ||
    !Number.isInteger(entry.optionCount) ||
    typeof entry.placeholder !== 'string' ||
    entry.placeholder.trim().length === 0 ||
    typeof entry.placeholderLabel !== 'string' ||
    entry.placeholderLabel.trim().length === 0 ||
    !Array.isArray(entry.base) ||
    entry.base.length === 0 ||
    !Array.isArray(entry.groups) ||
    entry.groups.length === 0
  ) {
    throw new Error(`Invalid kb-ir.json: invalid warzone spec at ${ctx}`);
  }

  const base: PickerBaseRow[] = entry.base.map((rawRow, ri) => {
    const rctx = `${ctx}.base[${ri}]`;
    if (!isRecord(rawRow) || typeof rawRow.note !== 'string' || typeof rawRow.body !== 'string') {
      throw new Error(`Invalid kb-ir.json: invalid base row at ${rctx}`);
    }
    return {
      note: rawRow.note,
      body: rawRow.body,
      spans: parseTermSpans(rawRow.spans, rawRow.body.length, validTermIds, rctx),
      termIds: parseTermIdList(rawRow.termIds, validTermIds, rctx),
    };
  });

  let optionTotal = 0;
  const groups: PickerOptionGroup[] = entry.groups.map((rawGroup, gi) => {
    const gctx = `${ctx}.groups[${gi}]`;
    if (
      !isRecord(rawGroup) ||
      typeof rawGroup.id !== 'string' ||
      typeof rawGroup.label !== 'string' ||
      !Array.isArray(rawGroup.options) ||
      rawGroup.options.length === 0
    ) {
      throw new Error(`Invalid kb-ir.json: invalid option group at ${gctx}`);
    }
    const options: PickerOption[] = rawGroup.options.map((rawOpt, oi) => {
      const octx = `${gctx}.options[${oi}]`;
      if (
        !isRecord(rawOpt) ||
        typeof rawOpt.id !== 'string' ||
        typeof rawOpt.title !== 'string' ||
        typeof rawOpt.note !== 'string' ||
        typeof rawOpt.body !== 'string'
      ) {
        throw new Error(`Invalid kb-ir.json: invalid option at ${octx}`);
      }
      optionTotal += 1;
      return {
        id: rawOpt.id,
        title: rawOpt.title,
        note: rawOpt.note,
        body: rawOpt.body,
        spans: parseTermSpans(rawOpt.spans, rawOpt.body.length, validTermIds, octx),
        termIds: parseTermIdList(rawOpt.termIds, validTermIds, octx),
      };
    });
    return {
      id: rawGroup.id,
      label: rawGroup.label,
      options,
    };
  });

  if (entry.baseCount !== base.length || entry.optionCount !== optionTotal) {
    throw new Error(`Invalid kb-ir.json: warzone counts mismatch at ${ctx}`);
  }

  return {
    id: entry.id as WarzoneId,
    label: entry.label,
    file: entry.file,
    baseCount: entry.baseCount,
    optionCount: entry.optionCount,
    placeholder: entry.placeholder,
    placeholderLabel: entry.placeholderLabel,
    base,
    groups,
  };
}

function parseKBIR(input: unknown): KBIR {
  if (!isRecord(input) || input.schemaVersion !== 1) {
    throw new Error('Invalid kb-ir.json: expected root object with schemaVersion === 1');
  }
  if (
    !isRecord(input.stats) ||
    !Array.isArray(input.domains) ||
    !isRecord(input.references) ||
    !Array.isArray(input.terms) ||
    !Array.isArray(input.warzones) ||
    !Array.isArray(input.prompts)
  ) {
    throw new Error('Invalid kb-ir.json: missing required top-level collections');
  }

  validateReferences(input.references);
  const promptPool: readonly PromptUsage[] = input.prompts.map(parsePromptUsage);
  const terms: TermRecord[] = input.terms.map((rawEntry, idx) => {
    const entry = validateTermShape(rawEntry, idx);
    const promptUsageIds = entry.promptUsageIds as unknown[];
    const resolved: PromptUsage[] = promptUsageIds.map((pid) => {
      if (typeof pid !== 'number' || !Number.isInteger(pid) || pid < 0 || pid >= promptPool.length) {
        throw new Error(`Invalid kb-ir.json: invalid promptUsageId ${String(pid)} at terms[${idx}]`);
      }
      const usage = promptPool[pid];
      if (!usage) {
        throw new Error(`Invalid kb-ir.json: missing prompt at index ${pid} for terms[${idx}]`);
      }
      return usage;
    });
    const { promptUsageIds: _ignored, ...rest } = entry;
    return { ...(rest as unknown as TermRecord), promptUsages: resolved };
  });

  const validTermIds = new Set<string>(terms.map((term) => term.id));
  const warzones: WarzoneSpec[] = input.warzones.map((rawWz, idx) =>
    parseWarzoneSpec(rawWz, idx, validTermIds),
  );

  return {
    ...(input as unknown as KBIR),
    schemaVersion: 1,
    terms,
    warzones,
  };
}

const catalog: KBIR = parseKBIR(rawKbIr);

const termsById = new Map<string, TermRecord>();
for (const term of catalog.terms) {
  termsById.set(term.id, term);
}

const warzonesById = new Map<WarzoneId, WarzoneSpec>();
for (const wz of catalog.warzones) {
  warzonesById.set(wz.id, wz);
}

const dependentsById = new Map<string, TermRecord[]>();
for (const term of catalog.terms) {
  for (const prereqId of term.prerequisites) {
    if (!termsById.has(prereqId)) {
      continue;
    }
    const existing = dependentsById.get(prereqId);
    if (existing) {
      existing.push(term);
    } else {
      dependentsById.set(prereqId, [term]);
    }
  }
}

export function getCatalog(): KBIR {
  return catalog;
}

export function getTermById(id: string): TermRecord | undefined {
  return termsById.get(id);
}

export function getWarzoneById(id: WarzoneId): WarzoneSpec | undefined {
  return warzonesById.get(id);
}

export function getReferenceByAnchor(anchor: string): ReferenceExcerpt | undefined {
  if (!Object.prototype.hasOwnProperty.call(catalog.references, anchor)) {
    return undefined;
  }
  return catalog.references[anchor];
}

export function getPrerequisiteTerms(id: string): TermRecord[] {
  const term = termsById.get(id);
  if (!term) {
    return [];
  }
  const results: TermRecord[] = [];
  for (const prereqId of term.prerequisites) {
    const prereq = termsById.get(prereqId);
    if (prereq) {
      results.push(prereq);
    }
  }
  return results;
}

export function getDependentTerms(id: string): TermRecord[] {
  const deps = dependentsById.get(id);
  return deps ? [...deps] : [];
}
