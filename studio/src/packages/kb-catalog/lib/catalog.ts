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

export type DocStatus =
  | 'draft'
  | 'verified'
  | 'external-inference'
  | 'not-checked'
  | 'needs-human'
  | 'archived';

export type DocEvidence =
  | 'empirical'
  | 'external-inference'
  | 'rule'
  | 'synthesis'
  | 'material'
  | 'mixed';

export interface SourceRef {
  id: string;
  resource: string;
  locator?: string;
}

export interface ActorStamp {
  by: string;
  at: string;
}

export interface DocMetadata {
  status: DocStatus;
  evidence: DocEvidence;
  sources: readonly SourceRef[];
  generated: ActorStamp;
  verified?: readonly ActorStamp[];
  staleAfter?: string;
  supersededBy?: string;
}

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
  docMeta: Record<string, DocMetadata>;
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

const VALID_DOC_STATUSES: ReadonlySet<string> = new Set<DocStatus>([
  'draft',
  'verified',
  'external-inference',
  'not-checked',
  'needs-human',
  'archived',
]);

const VALID_DOC_EVIDENCE: ReadonlySet<string> = new Set<DocEvidence>([
  'empirical',
  'external-inference',
  'rule',
  'synthesis',
  'material',
  'mixed',
]);

function isDocStatus(value: unknown): value is DocStatus {
  return typeof value === 'string' && VALID_DOC_STATUSES.has(value);
}

function isDocEvidence(value: unknown): value is DocEvidence {
  return typeof value === 'string' && VALID_DOC_EVIDENCE.has(value);
}

function parseActorStamp(raw: unknown, ctx: string): ActorStamp {
  if (!isRecord(raw) || typeof raw.by !== 'string' || typeof raw.at !== 'string') {
    throw new Error(`Invalid kb-ir.json: invalid ActorStamp at ${ctx}`);
  }
  return { by: raw.by, at: raw.at };
}

function parseDocMeta(raw: unknown): Record<string, DocMetadata> {
  if (!isRecord(raw)) {
    throw new Error('Invalid kb-ir.json: expected docMeta object');
  }
  const out: Record<string, DocMetadata> = {};
  for (const [file, entry] of Object.entries(raw)) {
    const ctx = `docMeta["${file}"]`;
    if (!isRecord(entry) || !isDocStatus(entry.status) || !isDocEvidence(entry.evidence) || !Array.isArray(entry.sources)) {
      throw new Error(`Invalid kb-ir.json: invalid metadata at ${ctx}`);
    }
    const sources: SourceRef[] = entry.sources.map((s, idx) => {
      if (!isRecord(s) || typeof s.id !== 'string' || typeof s.resource !== 'string') {
        throw new Error(`Invalid kb-ir.json: invalid source ref at ${ctx}.sources[${idx}]`);
      }
      return {
        id: s.id,
        resource: s.resource,
        ...(typeof s.locator === 'string' ? { locator: s.locator } : {}),
      };
    });
    const generated = parseActorStamp(entry.generated, `${ctx}.generated`);
    let verified: ActorStamp[] | undefined;
    if (entry.verified !== undefined) {
      if (!Array.isArray(entry.verified)) {
        throw new Error(`Invalid kb-ir.json: expected verified array at ${ctx}`);
      }
      verified = entry.verified.map((v, idx) => parseActorStamp(v, `${ctx}.verified[${idx}]`));
    }
    out[file] = {
      status: entry.status,
      evidence: entry.evidence,
      sources,
      generated,
      ...(verified ? { verified } : {}),
      ...(typeof entry.staleAfter === 'string' ? { staleAfter: entry.staleAfter } : {}),
      ...(typeof entry.supersededBy === 'string' ? { supersededBy: entry.supersededBy } : {}),
    };
  }
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDomainId(value: unknown): value is DomainId {
  return typeof value === 'string' && VALID_DOMAINS.has(value);
}

function isWarzoneId(value: unknown): value is WarzoneId {
  return typeof value === 'string' && VALID_WARZONES.has(value);
}

function parseWarzoneIds(value: unknown, context: string): WarzoneId[] {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid kb-ir.json: expected guideWarzones array at ${context}`);
  }
  const result: WarzoneId[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const wz: unknown = value[i];
    if (!isWarzoneId(wz)) {
      throw new Error(`Invalid kb-ir.json: invalid warzone id at ${context}[${i}]`);
    }
    result.push(wz);
  }
  return result;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function promptUsageKey(usage: PromptUsage): string {
  return `${usage.warzoneId}\0${usage.kind}\0${usage.groupTitle ?? ''}\0${usage.optionTitle ?? usage.note}\0${usage.body}`;
}

function comparePromptUsages(a: PromptUsage, b: PromptUsage): number {
  return (
    compareStrings(a.warzoneId, b.warzoneId) ||
    compareStrings(a.kind, b.kind) ||
    compareStrings(a.groupTitle ?? '', b.groupTitle ?? '') ||
    compareStrings(a.optionTitle ?? a.note, b.optionTitle ?? b.note) ||
    compareStrings(a.body, b.body)
  );
}

function parseStats(raw: unknown): KBIR['stats'] {
  if (
    !isRecord(raw) ||
    !isInteger(raw.totalTerms) ||
    !isInteger(raw.uniqueLearnAnchors) ||
    !isInteger(raw.withSymptom) ||
    !isInteger(raw.withHowToUse) ||
    !isInteger(raw.withDeepDive) ||
    !isInteger(raw.withReference) ||
    !isInteger(raw.withPromptUsage)
  ) {
    throw new Error('Invalid kb-ir.json: invalid stats object');
  }
  return {
    totalTerms: raw.totalTerms,
    uniqueLearnAnchors: raw.uniqueLearnAnchors,
    withSymptom: raw.withSymptom,
    withHowToUse: raw.withHowToUse,
    withDeepDive: raw.withDeepDive,
    withReference: raw.withReference,
    withPromptUsage: raw.withPromptUsage,
  };
}

function parseDomains(raw: unknown): KBIR['domains'] {
  if (!Array.isArray(raw)) {
    throw new Error('Invalid kb-ir.json: expected domains array');
  }
  return raw.map((entry, idx) => {
    if (
      !isRecord(entry) ||
      !isDomainId(entry.id) ||
      typeof entry.label !== 'string' ||
      !isInteger(entry.count)
    ) {
      throw new Error(`Invalid kb-ir.json: invalid domain entry at domains[${idx}]`);
    }
    return {
      id: entry.id,
      label: entry.label,
      count: entry.count,
    };
  });
}

function parseReferences(raw: Record<string, unknown>): Record<string, ReferenceExcerpt> {
  const out: Record<string, ReferenceExcerpt> = {};
  for (const [key, ref] of Object.entries(raw)) {
    if (
      !isRecord(ref) ||
      typeof ref.anchor !== 'string' ||
      typeof ref.file !== 'string' ||
      typeof ref.heading !== 'string' ||
      typeof ref.markdown !== 'string'
    ) {
      throw new Error(`Invalid kb-ir.json: invalid reference at references["${key}"]`);
    }
    out[key] = {
      anchor: ref.anchor,
      file: ref.file,
      heading: ref.heading,
      markdown: ref.markdown,
    };
  }
  return out;
}

function parseTermRecord(entry: unknown, idx: number): TermRecord {
  if (
    !isRecord(entry) ||
    typeof entry.id !== 'string' ||
    !isDomainId(entry.domain) ||
    typeof entry.domainLabel !== 'string' ||
    typeof entry.zhName !== 'string' ||
    typeof entry.enName !== 'string' ||
    typeof entry.nickname !== 'string' ||
    typeof entry.oneLiner !== 'string' ||
    typeof entry.symptom !== 'string' ||
    typeof entry.metaphor !== 'string' ||
    !isStringArray(entry.prerequisites) ||
    !isRecord(entry.learnSource) ||
    typeof entry.learnSource.file !== 'string' ||
    typeof entry.learnSource.anchor !== 'string' ||
    typeof entry.learnSource.heading !== 'string'
  ) {
    throw new Error(`Invalid kb-ir.json: invalid term entry at terms[${idx}]`);
  }

  const guideWarzones = parseWarzoneIds(entry.guideWarzones, `terms[${idx}].guideWarzones`);

  let deepDive: TermRecord['deepDive'];
  if (entry.deepDive !== undefined) {
    if (
      !isRecord(entry.deepDive) ||
      typeof entry.deepDive.summary !== 'string' ||
      typeof entry.deepDive.markdown !== 'string'
    ) {
      throw new Error(`Invalid kb-ir.json: invalid deepDive at terms[${idx}]`);
    }
    deepDive = {
      summary: entry.deepDive.summary,
      markdown: entry.deepDive.markdown,
    };
  }

  return {
    id: entry.id,
    domain: entry.domain,
    domainLabel: entry.domainLabel,
    nickname: entry.nickname,
    zhName: entry.zhName,
    enName: entry.enName,
    oneLiner: entry.oneLiner,
    learnSource: {
      file: entry.learnSource.file,
      anchor: entry.learnSource.anchor,
      heading: entry.learnSource.heading,
    },
    symptom: entry.symptom,
    metaphor: entry.metaphor,
    ...(typeof entry.howToUse === 'string' ? { howToUse: entry.howToUse } : {}),
    ...(typeof entry.benchmarkNote === 'string' ? { benchmarkNote: entry.benchmarkNote } : {}),
    ...(deepDive ? { deepDive } : {}),
    prerequisites: [...entry.prerequisites],
    guideWarzones,
    promptUsages: [],
    ...(typeof entry.referenceAnchor === 'string' ? { referenceAnchor: entry.referenceAnchor } : {}),
  };
}

function parseTermIdList(
  rawTermIds: unknown,
  validTermIds: ReadonlySet<string>,
  context: string,
): { termIds: string[]; termIdSet: Set<string> } {
  if (!isStringArray(rawTermIds)) {
    throw new Error(`Invalid kb-ir.json: expected string[] termIds at ${context}`);
  }
  const termIdSet = new Set<string>();
  for (const tid of rawTermIds) {
    if (!validTermIds.has(tid)) {
      throw new Error(`Invalid kb-ir.json: unknown termId "${tid}" at ${context}.termIds`);
    }
    if (termIdSet.has(tid)) {
      throw new Error(`Invalid kb-ir.json: duplicate termId "${tid}" at ${context}.termIds`);
    }
    termIdSet.add(tid);
  }
  return { termIds: [...rawTermIds], termIdSet };
}

function parseTermSpans(
  rawSpans: unknown,
  bodyLength: number,
  validTermIds: ReadonlySet<string>,
  rowTermIds: ReadonlySet<string>,
  context: string,
): PromptTermSpan[] {
  if (!Array.isArray(rawSpans)) {
    throw new Error(`Invalid kb-ir.json: expected spans array at ${context}`);
  }
  let prevEnd = -1;
  return rawSpans.map((raw, idx) => {
    if (!Array.isArray(raw) || raw.length !== 3) {
      throw new Error(`Invalid kb-ir.json: invalid span tuple at ${context}.spans[${idx}]`);
    }
    const start: unknown = raw[0];
    const end: unknown = raw[1];
    const termId: unknown = raw[2];
    if (!isInteger(start) || !isInteger(end) || typeof termId !== 'string') {
      throw new Error(`Invalid kb-ir.json: invalid span tuple at ${context}.spans[${idx}]`);
    }
    if (start < 0 || start >= end || end > bodyLength) {
      throw new Error(
        `Invalid kb-ir.json: span out of bounds (${start}, ${end}) for length ${bodyLength} at ${context}.spans[${idx}]`,
      );
    }
    if (start < prevEnd) {
      throw new Error(`Invalid kb-ir.json: overlapping or unsorted span at ${context}.spans[${idx}]`);
    }
    if (!validTermIds.has(termId)) {
      throw new Error(`Invalid kb-ir.json: unknown span termId "${termId}" at ${context}.spans[${idx}]`);
    }
    if (!rowTermIds.has(termId)) {
      throw new Error(`Invalid kb-ir.json: span termId "${termId}" missing from termIds at ${context}.spans[${idx}]`);
    }
    prevEnd = end;
    return { start, end, termId };
  });
}

function parseWarzoneSpec(
  entry: unknown,
  idx: number,
  validTermIds: ReadonlySet<string>,
): WarzoneSpec {
  const ctx = `warzones[${idx}]`;
  if (
    !isRecord(entry) ||
    !isWarzoneId(entry.id) ||
    typeof entry.label !== 'string' ||
    typeof entry.file !== 'string' ||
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
    const { termIds, termIdSet } = parseTermIdList(rawRow.termIds, validTermIds, rctx);
    return {
      note: rawRow.note,
      body: rawRow.body,
      spans: parseTermSpans(rawRow.spans, rawRow.body.length, validTermIds, termIdSet, rctx),
      termIds,
    };
  });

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
      const { termIds, termIdSet } = parseTermIdList(rawOpt.termIds, validTermIds, octx);
      return {
        id: rawOpt.id,
        title: rawOpt.title,
        note: rawOpt.note,
        body: rawOpt.body,
        spans: parseTermSpans(rawOpt.spans, rawOpt.body.length, validTermIds, termIdSet, octx),
        termIds,
      };
    });
    return {
      id: rawGroup.id,
      label: rawGroup.label,
      options,
    };
  });

  return {
    id: entry.id,
    label: entry.label,
    file: entry.file,
    placeholder: entry.placeholder,
    placeholderLabel: entry.placeholderLabel,
    base,
    groups,
  };
}

function attachPromptUsages(terms: TermRecord[], warzones: readonly WarzoneSpec[]): void {
  const usagesByTerm = new Map<string, PromptUsage[]>();
  const seenByTerm = new Map<string, Set<string>>();

  const recordUsage = (termIds: readonly string[], usage: PromptUsage): void => {
    const key = promptUsageKey(usage);
    for (const tid of termIds) {
      let seen = seenByTerm.get(tid);
      if (!seen) {
        seen = new Set<string>();
        seenByTerm.set(tid, seen);
      }
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      let list = usagesByTerm.get(tid);
      if (!list) {
        list = [];
        usagesByTerm.set(tid, list);
      }
      list.push(usage);
    }
  };

  for (const wz of warzones) {
    for (const row of wz.base) {
      recordUsage(row.termIds, {
        warzoneId: wz.id,
        warzoneLabel: wz.label,
        kind: 'base',
        note: row.note,
        body: row.body,
      });
    }
    for (const group of wz.groups) {
      for (const opt of group.options) {
        recordUsage(opt.termIds, {
          warzoneId: wz.id,
          warzoneLabel: wz.label,
          kind: 'option',
          groupTitle: group.label,
          optionTitle: opt.title,
          note: opt.note,
          body: opt.body,
        });
      }
    }
  }

  for (const term of terms) {
    const usages = usagesByTerm.get(term.id);
    if (usages) {
      usages.sort(comparePromptUsages);
      term.promptUsages = usages;
    }
  }
}

export function parseKBIR(input: unknown): KBIR {
  if (!isRecord(input) || input.schemaVersion !== 1) {
    throw new Error('Invalid kb-ir.json: expected root object with schemaVersion === 1');
  }
  if (
    typeof input.contentHash !== 'string' ||
    input.contentHash.trim().length === 0 ||
    !isRecord(input.references) ||
    !Array.isArray(input.terms) ||
    !Array.isArray(input.warzones)
  ) {
    throw new Error('Invalid kb-ir.json: missing required top-level fields');
  }

  const stats = parseStats(input.stats);
  const domains = parseDomains(input.domains);
  const docMeta = parseDocMeta(input.docMeta);
  const references = parseReferences(input.references);

  const validTermIds = new Set<string>();
  const terms: TermRecord[] = input.terms.map((rawEntry, idx) => {
    const term = parseTermRecord(rawEntry, idx);
    if (validTermIds.has(term.id)) {
      throw new Error(`Invalid kb-ir.json: duplicate term id "${term.id}" at terms[${idx}]`);
    }
    validTermIds.add(term.id);
    return term;
  });

  if (stats.totalTerms !== terms.length) {
    throw new Error(
      `Invalid kb-ir.json: stats.totalTerms (${stats.totalTerms}) does not match terms.length (${terms.length})`,
    );
  }

  const seenWarzoneIds = new Set<WarzoneId>();
  const warzones: WarzoneSpec[] = input.warzones.map((rawWz, idx) => {
    const wz = parseWarzoneSpec(rawWz, idx, validTermIds);
    if (seenWarzoneIds.has(wz.id)) {
      throw new Error(`Invalid kb-ir.json: duplicate warzone id "${wz.id}" at warzones[${idx}]`);
    }
    seenWarzoneIds.add(wz.id);
    return wz;
  });

  attachPromptUsages(terms, warzones);

  return {
    schemaVersion: 1,
    contentHash: input.contentHash,
    stats,
    domains,
    docMeta,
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

export function getDocMetaByFile(file: string): DocMetadata | undefined {
  if (!Object.prototype.hasOwnProperty.call(catalog.docMeta, file)) {
    return undefined;
  }
  return catalog.docMeta[file];
}

export function getTermProvenance(id: string): DocMetadata | undefined {
  const term = termsById.get(id);
  if (!term) {
    return undefined;
  }
  return getDocMetaByFile(term.learnSource.file);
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
