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
  promptUsages: PromptUsage[];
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

const DOMAIN_IDS = new Set<string>([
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

const WARZONE_IDS = new Set<string>(['web', 'world', 'film', 'deck', 'game']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDomainId(value: unknown): value is DomainId {
  return typeof value === 'string' && DOMAIN_IDS.has(value);
}

function isWarzoneId(value: unknown): value is WarzoneId {
  return typeof value === 'string' && WARZONE_IDS.has(value);
}

function readString(obj: Record<string, unknown>, key: string, context: string): string {
  const value = obj[key];
  if (typeof value !== 'string') {
    throw new Error(`Invalid kb-ir.json: expected string at ${context}.${key}`);
  }
  return value;
}

function readOptionalString(
  obj: Record<string, unknown>,
  key: string,
  context: string,
): string | undefined {
  const value = obj[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error(`Invalid kb-ir.json: expected string at ${context}.${key}`);
  }
  return value;
}

function readNumber(obj: Record<string, unknown>, key: string, context: string): number {
  const value = obj[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid kb-ir.json: expected number at ${context}.${key}`);
  }
  return value;
}

function parsePromptUsage(input: unknown, context: string): PromptUsage {
  if (!isRecord(input)) {
    throw new Error(`Invalid kb-ir.json: expected object at ${context}`);
  }
  const warzoneId = input.warzoneId;
  if (!isWarzoneId(warzoneId)) {
    throw new Error(`Invalid kb-ir.json: invalid warzoneId at ${context}.warzoneId`);
  }
  const kind = input.kind;
  if (kind !== 'base' && kind !== 'option') {
    throw new Error(`Invalid kb-ir.json: invalid kind at ${context}.kind`);
  }
  const groupTitle = readOptionalString(input, 'groupTitle', context);
  const optionTitle = readOptionalString(input, 'optionTitle', context);

  return {
    warzoneId,
    warzoneLabel: readString(input, 'warzoneLabel', context),
    kind,
    ...(groupTitle !== undefined ? { groupTitle } : {}),
    ...(optionTitle !== undefined ? { optionTitle } : {}),
    note: readString(input, 'note', context),
    body: readString(input, 'body', context),
  };
}

function parseReferenceExcerpt(input: unknown, context: string): ReferenceExcerpt {
  if (!isRecord(input)) {
    throw new Error(`Invalid kb-ir.json: expected object at ${context}`);
  }
  return {
    anchor: readString(input, 'anchor', context),
    file: readString(input, 'file', context),
    heading: readString(input, 'heading', context),
    markdown: readString(input, 'markdown', context),
  };
}

function parseTermRecord(input: unknown, context: string): TermRecord {
  if (!isRecord(input)) {
    throw new Error(`Invalid kb-ir.json: expected object at ${context}`);
  }
  const domain = input.domain;
  if (!isDomainId(domain)) {
    throw new Error(`Invalid kb-ir.json: invalid domain at ${context}.domain`);
  }

  const rawLearnSource = input.learnSource;
  if (!isRecord(rawLearnSource)) {
    throw new Error(`Invalid kb-ir.json: expected object at ${context}.learnSource`);
  }

  const rawPrerequisites = input.prerequisites;
  if (!Array.isArray(rawPrerequisites) || !rawPrerequisites.every((p) => typeof p === 'string')) {
    throw new Error(`Invalid kb-ir.json: expected string[] at ${context}.prerequisites`);
  }

  const rawGuideWarzones = input.guideWarzones;
  if (!Array.isArray(rawGuideWarzones) || !rawGuideWarzones.every(isWarzoneId)) {
    throw new Error(`Invalid kb-ir.json: expected WarzoneId[] at ${context}.guideWarzones`);
  }

  const rawPromptUsages = input.promptUsages;
  if (!Array.isArray(rawPromptUsages)) {
    throw new Error(`Invalid kb-ir.json: expected array at ${context}.promptUsages`);
  }

  const howToUse = readOptionalString(input, 'howToUse', context);
  const benchmarkNote = readOptionalString(input, 'benchmarkNote', context);
  const referenceAnchor = readOptionalString(input, 'referenceAnchor', context);

  let deepDive: TermRecord['deepDive'];
  if (input.deepDive !== undefined) {
    if (!isRecord(input.deepDive)) {
      throw new Error(`Invalid kb-ir.json: expected object at ${context}.deepDive`);
    }
    deepDive = {
      summary: readString(input.deepDive, 'summary', `${context}.deepDive`),
      markdown: readString(input.deepDive, 'markdown', `${context}.deepDive`),
    };
  }

  return {
    id: readString(input, 'id', context),
    domain,
    domainLabel: readString(input, 'domainLabel', context),
    nickname: readString(input, 'nickname', context),
    zhName: readString(input, 'zhName', context),
    enName: readString(input, 'enName', context),
    oneLiner: readString(input, 'oneLiner', context),
    learnSource: {
      file: readString(rawLearnSource, 'file', `${context}.learnSource`),
      anchor: readString(rawLearnSource, 'anchor', `${context}.learnSource`),
      heading: readString(rawLearnSource, 'heading', `${context}.learnSource`),
    },
    symptom: readString(input, 'symptom', context),
    metaphor: readString(input, 'metaphor', context),
    ...(howToUse !== undefined ? { howToUse } : {}),
    ...(benchmarkNote !== undefined ? { benchmarkNote } : {}),
    ...(deepDive !== undefined ? { deepDive } : {}),
    prerequisites: [...rawPrerequisites],
    guideWarzones: [...rawGuideWarzones],
    promptUsages: rawPromptUsages.map((u, i) => parsePromptUsage(u, `${context}.promptUsages[${i}]`)),
    ...(referenceAnchor !== undefined ? { referenceAnchor } : {}),
  };
}

function parseKBIR(input: unknown): KBIR {
  if (!isRecord(input)) {
    throw new Error('Invalid kb-ir.json: root must be an object');
  }
  if (input.schemaVersion !== 1) {
    throw new Error('Invalid kb-ir.json: unsupported schemaVersion');
  }
  const rawStats = input.stats;
  if (!isRecord(rawStats)) {
    throw new Error('Invalid kb-ir.json: stats must be an object');
  }
  if (!Array.isArray(input.domains)) {
    throw new Error('Invalid kb-ir.json: domains must be an array');
  }
  const domains: KBIR['domains'] = input.domains.map((entry, idx) => {
    const ctx = `domains[${idx}]`;
    if (!isRecord(entry) || !isDomainId(entry.id)) {
      throw new Error(`Invalid kb-ir.json: invalid domain entry at ${ctx}`);
    }
    return {
      id: entry.id,
      label: readString(entry, 'label', ctx),
      count: readNumber(entry, 'count', ctx),
    };
  });

  if (!isRecord(input.references)) {
    throw new Error('Invalid kb-ir.json: references must be an object');
  }
  const references: Record<string, ReferenceExcerpt> = {};
  for (const [key, value] of Object.entries(input.references)) {
    references[key] = parseReferenceExcerpt(value, `references.${key}`);
  }

  if (!Array.isArray(input.terms)) {
    throw new Error('Invalid kb-ir.json: terms must be an array');
  }
  const terms = input.terms.map((entry, idx) => parseTermRecord(entry, `terms[${idx}]`));

  if (!Array.isArray(input.warzones)) {
    throw new Error('Invalid kb-ir.json: warzones must be an array');
  }
  const warzones: KBIR['warzones'] = input.warzones.map((entry, idx) => {
    const ctx = `warzones[${idx}]`;
    if (!isRecord(entry) || !isWarzoneId(entry.id)) {
      throw new Error(`Invalid kb-ir.json: invalid warzone entry at ${ctx}`);
    }
    return {
      id: entry.id,
      label: readString(entry, 'label', ctx),
      file: readString(entry, 'file', ctx),
      baseCount: readNumber(entry, 'baseCount', ctx),
      optionCount: readNumber(entry, 'optionCount', ctx),
    };
  });

  return {
    schemaVersion: 1,
    contentHash: readString(input, 'contentHash', 'root'),
    stats: {
      totalTerms: readNumber(rawStats, 'totalTerms', 'stats'),
      uniqueLearnAnchors: readNumber(rawStats, 'uniqueLearnAnchors', 'stats'),
      withSymptom: readNumber(rawStats, 'withSymptom', 'stats'),
      withHowToUse: readNumber(rawStats, 'withHowToUse', 'stats'),
      withDeepDive: readNumber(rawStats, 'withDeepDive', 'stats'),
      withReference: readNumber(rawStats, 'withReference', 'stats'),
      withPromptUsage: readNumber(rawStats, 'withPromptUsage', 'stats'),
    },
    domains,
    references,
    terms,
    warzones,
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
