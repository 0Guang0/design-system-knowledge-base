import { useCallback, useMemo, useRef, useState } from 'react';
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
import {
  PromptPickerView,
  createInitialPickerDraft,
  type PickerDraft,
} from './PromptPickerView';
import { SearchHero, type MasteryFilter } from './SearchHero';
import { SkillTreeView } from './SkillTreeView';
import { TermCardGrid, type StrippedTermText } from './TermCardGrid';
import { TermDrawer } from './TermDrawer';
import { TopBar, type WorkspaceView } from './TopBar';

const catalog = getCatalog();

export function App() {
  const demoTermIds = useMemo(() => getDemoCoveredTermIds(), []);
  const registeredDemos = useMemo(() => listRegisteredDemos(), []);
  const validTermIds = useMemo(
    () => new Set(catalog.terms.map((t) => t.id)),
    []
  );
  const { strippedTermText, termDisplayNames } = useMemo(() => {
    const textMap = new Map<string, StrippedTermText>();
    const nameMap = new Map<string, string>();
    for (const term of catalog.terms) {
      const zhName = stripMarkdown(term.zhName);
      textMap.set(term.id, {
        zhName,
        symptom: stripMarkdown(term.symptom),
      });
      nameMap.set(term.id, zhName);
    }
    return { strippedTermText: textMap, termDisplayNames: nameMap };
  }, []);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [activeView, setActiveView] = useState<WorkspaceView>('explore');
  const [pickerDraft, setPickerDraft] = useState<PickerDraft>(() =>
    createInitialPickerDraft(catalog.warzones)
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [masteryRecords, setMasteryRecords] = useState<
    Record<string, MasteryLevel>
  >(() => loadMastery(validTermIds));

  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<DomainId | 'all'>('all');
  const [warzone, setWarzone] = useState<WarzoneId | 'all'>('all');
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>('all');
  const [onlyWithDemo, setOnlyWithDemo] = useState(false);
  const [drawer, setDrawer] = useState<{
    activeTermId: string | null;
    history: string[];
  }>({ activeTermId: null, history: [] });

  const summary = useMemo(
    () => summarizeMastery(masteryRecords, catalog.terms.length, validTermIds),
    [masteryRecords, validTermIds]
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
  }, [masteryRecords, masteryFilter]);

  const hits = useMemo(
    () =>
      searchTerms(
        onlyWithDemo
          ? {
              query,
              domain,
              warzone,
              onlyWithDemo: true,
              demoTermIds,
              allowedIds,
            }
          : {
              query,
              domain,
              warzone,
              onlyWithDemo: false,
              allowedIds,
            }
      ),
    [query, domain, warzone, onlyWithDemo, allowedIds, demoTermIds]
  );

  const activeTerm = useMemo(
    () => (drawer.activeTermId ? getTermById(drawer.activeTermId) : undefined),
    [drawer.activeTermId]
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

  const handleOpenTerm = useCallback((termId: string) => {
    setDrawer({ activeTermId: termId, history: [] });
  }, []);

  const handleNavigateTerm = useCallback((termId: string) => {
    setDrawer((prev) => {
      if (prev.activeTermId === termId) {
        return prev;
      }
      return {
        activeTermId: termId,
        history: prev.activeTermId
          ? [...prev.history, prev.activeTermId]
          : prev.history,
      };
    });
  }, []);

  const handleDrawerBack = useCallback(() => {
    setDrawer((prev) => {
      if (prev.history.length === 0) {
        return prev;
      }
      const previousTermId = prev.history[prev.history.length - 1] ?? null;
      return {
        activeTermId: previousTermId,
        history: prev.history.slice(0, -1),
      };
    });
  }, []);

  const handleViewChange = useCallback((view: WorkspaceView) => {
    setActiveView(view);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0 });
    }
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setDrawer({ activeTermId: null, history: [] });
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
        activeView={activeView}
        onViewChange={handleViewChange}
        onToggleTheme={handleToggleTheme}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
      />

      <main ref={mainRef} tabIndex={-1}>
        {activeView === 'explore' ? (
          <>
            <SearchHero
              inputRef={searchInputRef}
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
              onSelectTerm={handleOpenTerm}
              onResetFilters={handleResetFilters}
              hasActiveFilter={hasActiveFilter}
            />
          </>
        ) : activeView === 'picker' ? (
          <PromptPickerView
            warzones={catalog.warzones}
            masteryRecords={masteryRecords}
            termDisplayNames={termDisplayNames}
            draft={pickerDraft}
            onDraftChange={setPickerDraft}
            onSelectTerm={handleOpenTerm}
          />
        ) : (
          <SkillTreeView
            terms={catalog.terms}
            domains={catalog.domains}
            warzones={catalog.warzones}
            masteryRecords={masteryRecords}
            demoTermIds={demoTermIds}
            termDisplayNames={termDisplayNames}
            onSelectTerm={handleOpenTerm}
          />
        )}
      </main>

      {activeTerm ? (
        <TermDrawer
          term={activeTerm}
          masteryLevel={masteryRecords[activeTerm.id] ?? 'unseen'}
          knownTermIds={validTermIds}
          canGoBack={drawer.history.length > 0}
          onBack={handleDrawerBack}
          fallbackFocusRef={activeView === 'explore' ? searchInputRef : mainRef}
          onClose={handleCloseDrawer}
          onSetMastery={handleSetMastery}
          onNavigateTerm={handleNavigateTerm}
        />
      ) : null}
    </div>
  );
}
