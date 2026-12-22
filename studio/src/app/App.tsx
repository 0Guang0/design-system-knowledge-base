import { useCallback, useMemo, useState } from 'react';
import {
  getDemoCoveredTermIds,
  listRegisteredDemos,
} from '../packages/demo-registry';
import {
  getCatalog,
  getTermById,
  searchTerms,
  type DomainId,
  type WarzoneId,
} from '../packages/kb-catalog';
import {
  exportMasteryJson,
  importMasteryJson,
  loadMastery,
  setTermMastery,
  summarizeMastery,
  type MasteryLevel,
} from '../packages/mastery';
import { applyTheme, loadTheme, type ThemeMode } from '../packages/theme';
import { stripMarkdown } from './markdown';
import { SearchHero, type MasteryFilter } from './SearchHero';
import { TermCardGrid, type StrippedTermText } from './TermCardGrid';
import { TermDrawer } from './TermDrawer';
import { TopBar } from './TopBar';

export function App() {
  const catalog = useMemo(() => getCatalog(), []);
  const demoTermIds = useMemo(() => getDemoCoveredTermIds(), []);
  const registeredDemos = useMemo(() => listRegisteredDemos(), []);
  const validTermIds = useMemo(
    () => new Set(catalog.terms.map((t) => t.id)),
    [catalog]
  );
  const strippedTermText = useMemo(() => {
    const map = new Map<string, StrippedTermText>();
    for (const term of catalog.terms) {
      map.set(term.id, {
        zhName: stripMarkdown(term.zhName),
        symptom: stripMarkdown(term.symptom),
      });
    }
    return map;
  }, [catalog]);

  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [masteryRecords, setMasteryRecords] = useState<
    Record<string, MasteryLevel>
  >(() => loadMastery(undefined, validTermIds));

  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<DomainId | 'all'>('all');
  const [warzone, setWarzone] = useState<WarzoneId | 'all'>('all');
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>('all');
  const [onlyWithDemo, setOnlyWithDemo] = useState(false);
  const [activeTermId, setActiveTermId] = useState<string | null>(null);

  const summary = useMemo(
    () => summarizeMastery(masteryRecords, catalog.terms.length, validTermIds),
    [masteryRecords, catalog.terms.length, validTermIds]
  );

  const allowedIds = useMemo(() => {
    if (masteryFilter === 'all') {
      return undefined;
    }
    const set = new Set<string>();
    for (const term of catalog.terms) {
      const level = masteryRecords[term.id] ?? 'unseen';
      if (level === masteryFilter) {
        set.add(term.id);
      }
    }
    return set;
  }, [catalog.terms, masteryRecords, masteryFilter]);

  const hits = useMemo(
    () =>
      searchTerms(
        {
          query,
          domain,
          warzone,
          onlyWithDemo,
          allowedIds,
        },
        { demoTermIds }
      ),
    [query, domain, warzone, onlyWithDemo, allowedIds, demoTermIds]
  );

  const activeTerm = useMemo(
    () => (activeTermId ? getTermById(activeTermId) : undefined),
    [activeTermId]
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode =
        prev === 'editorial' ? 'precision-dark' : 'editorial';
      applyTheme(next);
      return next;
    });
  }, []);

  const handleSetMastery = useCallback(
    (termId: string, level: MasteryLevel) => {
      setMasteryRecords((prev) => setTermMastery(prev, termId, level));
    },
    []
  );

  const handleExportJson = useCallback(
    () => exportMasteryJson(masteryRecords),
    [masteryRecords]
  );

  const handleImportJson = useCallback(
    (rawJson: string, mode: 'merge' | 'replace') => {
      const result = importMasteryJson(
        rawJson,
        validTermIds,
        mode,
        masteryRecords
      );
      if (result.ok) {
        setMasteryRecords(result.records);
      }
      return result;
    },
    [masteryRecords, validTermIds]
  );

  const handleResetFilters = useCallback(() => {
    setQuery('');
    setDomain('all');
    setWarzone('all');
    setMasteryFilter('all');
    setOnlyWithDemo(false);
  }, []);

  const handleNavigateTerm = useCallback((termId: string) => {
    if (getTermById(termId)) {
      setActiveTermId(termId);
    }
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setActiveTermId(null);
  }, []);

  const hasActiveFilter =
    query.trim() !== '' ||
    domain !== 'all' ||
    warzone !== 'all' ||
    masteryFilter !== 'all' ||
    onlyWithDemo;

  return (
    <div className="app-shell">
      <TopBar
        totalTerms={catalog.stats.totalTerms}
        demoCount={registeredDemos.length}
        summary={summary}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
      />

      <main>
        <SearchHero
          query={query}
          onQueryChange={setQuery}
          domain={domain}
          onDomainChange={setDomain}
          warzone={warzone}
          onWarzoneChange={setWarzone}
          masteryFilter={masteryFilter}
          onMasteryFilterChange={setMasteryFilter}
          onlyWithDemo={onlyWithDemo}
          onOnlyWithDemoChange={setOnlyWithDemo}
          domains={catalog.domains}
          warzones={catalog.warzones}
          totalTerms={catalog.stats.totalTerms}
          demoCoveredCount={demoTermIds.size}
        />

        <TermCardGrid
          hits={hits}
          demoTermIds={demoTermIds}
          masteryRecords={masteryRecords}
          strippedText={strippedTermText}
          onSelectTerm={handleNavigateTerm}
          onResetFilters={handleResetFilters}
          hasActiveFilter={hasActiveFilter}
        />
      </main>

      {activeTerm ? (
        <TermDrawer
          key={activeTerm.id}
          term={activeTerm}
          masteryLevel={masteryRecords[activeTerm.id] ?? 'unseen'}
          knownTermIds={validTermIds}
          onClose={handleCloseDrawer}
          onSetMastery={handleSetMastery}
          onNavigateTerm={handleNavigateTerm}
        />
      ) : null}
    </div>
  );
}
