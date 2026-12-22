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
  warzones: Array<{
    id: WarzoneId;
    label: string;
    file: string;
    baseCount: number;
    optionCount: number;
  }>;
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

  return {
    ...(input as unknown as KBIR),
    schemaVersion: 1,
    terms,
  };
}

const catalog: KBIR = parseKBIR(rawKbIr);

const termsById = new Map<string, TermRecord>();
for (const term of catalog.terms) {
  termsById.set(term.id, term);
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
