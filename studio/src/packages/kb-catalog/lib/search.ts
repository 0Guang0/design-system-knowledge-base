import { getCatalog, type DomainId, type TermRecord, type WarzoneId } from './catalog';

export type SearchField = 'nickname' | 'symptom' | 'name' | 'oneLiner' | 'prompt' | 'notes';

export type SearchFilter =
  | {
      query: string;
      domain?: DomainId | 'all';
      warzone?: WarzoneId | 'all';
      onlyWithDemo?: false;
      allowedIds?: ReadonlySet<string>;
    }
  | {
      query: string;
      domain?: DomainId | 'all';
      warzone?: WarzoneId | 'all';
      onlyWithDemo: true;
      demoTermIds: ReadonlySet<string>;
      allowedIds?: ReadonlySet<string>;
    };

export interface SearchHit {
  term: TermRecord;
  score: number;
  matchedIn: SearchField[];
}

interface SearchIndexEntry {
  term: TermRecord;
  warzoneIds: Set<WarzoneId>;
  fields: Record<SearchField, string>;
  exactNames: string[];
}

const FIELD_ORDER: readonly SearchField[] = [
  'nickname',
  'symptom',
  'name',
  'oneLiner',
  'prompt',
  'notes',
];

const EXACT_SUBSTRING_WEIGHT: Record<SearchField, number> = {
  nickname: 120,
  symptom: 80,
  name: 60,
  oneLiner: 40,
  prompt: 20,
  notes: 12,
};

const TOKEN_WEIGHT: Record<SearchField, number> = {
  nickname: 24,
  symptom: 16,
  name: 12,
  oneLiner: 8,
  prompt: 4,
  notes: 2,
};

const SYNONYM_WEIGHT: Record<SearchField, number> = {
  nickname: 18,
  symptom: 12,
  name: 10,
  oneLiner: 6,
  prompt: 3,
  notes: 1,
};

const COLLOQUIAL_SYNONYMS: ReadonlyArray<readonly [trigger: string, targets: readonly string[]]> = [
  ['跳过头', ['不冤死', '宽限', '土狼', '预输入', '离台']],
  ['冤死', ['不冤死', '宽限', '土狼', '预输入']],
  ['踩空', ['不冤死', '宽限', '土狼', '悬崖', '离台']],
  ['手滑', ['不冤死', '预输入', '输入缓冲', '宽限']],
  ['粘连', ['粘连', '间距', '格式塔', '内窄外宽']],
  ['挤在一起', ['粘连', '间距', '格式塔', '内窄外宽']],
  ['塑料', ['塑料盒', '塑料味', '粗糙度', '微瑕疵']],
  ['死黑', ['死黑', '环境光', '环绕光', '三点光', 'ibl']],
  ['假亮', ['粗糙度', '环境光', '塑料盒', '死黑']],
];

const CJK_CHAR_RE = /[\u4e00-\u9fff]/;
const CJK_RUN_RE = /[\u4e00-\u9fff]+/g;
const LATIN_TOKEN_RE = /[a-z0-9]+(?:[-.:/][a-z0-9]+)*/g;

const searchIndex: readonly SearchIndexEntry[] = getCatalog().terms.map((term) => {
  const warzoneIds = new Set<WarzoneId>(term.guideWarzones);
  for (const usage of term.promptUsages) {
    warzoneIds.add(usage.warzoneId);
  }
  const promptText = term.promptUsages.map((u) => `${u.note} ${u.body}`).join(' ');
  const notesText = [
    term.howToUse ?? '',
    term.benchmarkNote ?? '',
    term.deepDive?.summary ?? '',
    term.deepDive?.markdown ?? '',
  ].join(' ');
  return {
    term,
    warzoneIds,
    fields: {
      nickname: term.nickname.toLowerCase(),
      symptom: term.symptom.toLowerCase(),
      name: `${term.zhName} ${term.enName} ${term.id}`.toLowerCase(),
      oneLiner: term.oneLiner.toLowerCase(),
      prompt: promptText.toLowerCase(),
      notes: notesText.toLowerCase(),
    },
    exactNames: [
      term.id.toLowerCase(),
      term.zhName.toLowerCase(),
      term.enName.toLowerCase(),
    ],
  };
});

function buildTokenPlan(normalizedQuery: string): {
  tokens: string[];
  synonyms: string[];
} {
  const tokenSet = new Set<string>();

  const cjkRuns = normalizedQuery.match(CJK_RUN_RE);
  if (cjkRuns) {
    for (const run of cjkRuns) {
      if (run.length === 1) {
        tokenSet.add(run);
        continue;
      }
      if (run.length <= 3) {
        tokenSet.add(run);
      }
      for (let i = 0; i <= run.length - 2; i += 1) {
        tokenSet.add(run.slice(i, i + 2));
      }
    }
  }

  const latinTokens = normalizedQuery.match(LATIN_TOKEN_RE);
  if (latinTokens) {
    for (const tok of latinTokens) {
      tokenSet.add(tok);
    }
  }

  const synonymSet = new Set<string>();
  for (const [trigger, targets] of COLLOQUIAL_SYNONYMS) {
    if (normalizedQuery.includes(trigger)) {
      for (const target of targets) {
        const lower = target.toLowerCase();
        if (!tokenSet.has(lower)) {
          synonymSet.add(lower);
        }
      }
    }
  }

  const tokens = [...tokenSet];
  const onlyToken = tokens[0];
  if (tokens.length === 1 && onlyToken !== undefined && onlyToken.length < 2 && !CJK_CHAR_RE.test(onlyToken)) {
    tokens.length = 0;
  }

  return {
    tokens,
    synonyms: [...synonymSet],
  };
}

function passesFilters(
  entry: SearchIndexEntry,
  filter: SearchFilter,
): boolean {
  if (filter.domain && filter.domain !== 'all' && entry.term.domain !== filter.domain) {
    return false;
  }
  if (filter.warzone && filter.warzone !== 'all' && !entry.warzoneIds.has(filter.warzone)) {
    return false;
  }
  if (filter.onlyWithDemo && !filter.demoTermIds.has(entry.term.id)) {
    return false;
  }
  if (filter.allowedIds !== undefined && !filter.allowedIds.has(entry.term.id)) {
    return false;
  }
  return true;
}

function scoreEntry(
  entry: SearchIndexEntry,
  normalizedQuery: string,
  tokens: readonly string[],
  synonyms: readonly string[],
): SearchHit | undefined {
  let score = 0;
  const matchedSet = new Set<SearchField>();
  let hasFullSubstring = false;

  for (const field of FIELD_ORDER) {
    const text = entry.fields[field];
    if (text.includes(normalizedQuery)) {
      hasFullSubstring = true;
      matchedSet.add(field);
      score += EXACT_SUBSTRING_WEIGHT[field];
      if (field === 'nickname' && text === normalizedQuery) {
        score += 80;
      } else if (field === 'name' && entry.exactNames.includes(normalizedQuery)) {
        score += 40;
      }
    }
  }

  // Run CJK bigram + synonym scoring when full substring did not match, or to boost colloquial partial queries.
  const shouldRunFuzzy = !hasFullSubstring || synonyms.length > 0 || tokens.length > 1;
  if (shouldRunFuzzy) {
    let matchedTokenCount = 0;
    for (const token of tokens) {
      let tokenMatched = false;
      for (const field of FIELD_ORDER) {
        if (entry.fields[field].includes(token)) {
          tokenMatched = true;
          matchedSet.add(field);
          score += TOKEN_WEIGHT[field];
        }
      }
      if (tokenMatched) {
        matchedTokenCount += 1;
      }
    }

    let matchedSynonymCount = 0;
    for (const synonym of synonyms) {
      let synonymMatched = false;
      for (const field of FIELD_ORDER) {
        if (entry.fields[field].includes(synonym)) {
          synonymMatched = true;
          matchedSet.add(field);
          score += SYNONYM_WEIGHT[field];
        }
      }
      if (synonymMatched) {
        matchedSynonymCount += 1;
      }
    }

    // Coverage bonus rewards terms matching multiple distinct concepts in a multi-word/compound query.
    if (matchedTokenCount >= 2) {
      score += matchedTokenCount * 15;
    }
    if (matchedSynonymCount >= 2) {
      score += matchedSynonymCount * 8;
    }
  }

  if (score <= 0 || matchedSet.size === 0) {
    return undefined;
  }

  const matchedIn = FIELD_ORDER.filter((field) => matchedSet.has(field));
  return {
    term: entry.term,
    score,
    matchedIn,
  };
}

export function searchTerms(filter: SearchFilter): SearchHit[] {
  const normalizedQuery = filter.query.trim().toLowerCase();

  if (normalizedQuery === '') {
    const allHits: SearchHit[] = [];
    for (const entry of searchIndex) {
      if (passesFilters(entry, filter)) {
        allHits.push({ term: entry.term, score: 0, matchedIn: [] });
      }
    }
    return allHits;
  }

  const { tokens, synonyms } = buildTokenPlan(normalizedQuery);
  const hits: SearchHit[] = [];

  for (const entry of searchIndex) {
    if (!passesFilters(entry, filter)) {
      continue;
    }
    const hit = scoreEntry(entry, normalizedQuery, tokens, synonyms);
    if (hit) {
      hits.push(hit);
    }
  }

  hits.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    if (b.matchedIn.length !== a.matchedIn.length) {
      return b.matchedIn.length - a.matchedIn.length;
    }
    return a.term.id.localeCompare(b.term.id);
  });

  return hits;
}
