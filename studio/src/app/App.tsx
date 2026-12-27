import { useCallback, useMemo, useRef, useState } from 'react';
import {
  listChecklistStages,
  loadChecklistState,
  saveChecklistState,
  type ChecklistState,
} from '../packages/acceptance-checklist';
import {
  listCritiqueCases,
  loadSolvedCaseIds,
  saveSolvedCaseIds,
} from '../packages/critique-lab';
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
  loadMastery,
  saveMastery,
  setTermMastery,
  summarizeMastery,
  type MasteryLevel,
} from '../packages/mastery';
import {
  exportWorkbenchBackupJson,
  importWorkbenchBackupJson,
  type BackupImportMode,
  type WorkbenchBackupImportResult,
} from '../packages/storage';
import { applyTheme, loadTheme, type ThemeMode } from '../packages/theme';
import { ChecklistView } from './ChecklistView';
import { CritiqueLabView } from './CritiqueLabView';
import { stripMarkdown } from './markdown';
import {
  createInitialPickerDraft,
  type PickerDraft,
} from './pickerModel';
import { PromptPickerView } from './PromptPickerView';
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
  const validCritiqueIds = useMemo(
    () => new Set(listCritiqueCases().map((c) => c.id)),
    []
  );
  const validChecklistItemIds = useMemo(
    () =>
      new Set(
        listChecklistStages().flatMap((stage) =>
          stage.items.map((item) => item.id)
        )
      ),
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
  const [critiqueSolvedIds, setCritiqueSolvedIds] = useState<
    ReadonlySet<string>
  >(() => loadSolvedCaseIds());
  const [checklistState, setChecklistState] = useState<ChecklistState>(() =>
    loadChecklistState()
  );

  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<DomainId | 'all'>('all');
  const [warzone, setWarzone] = useState<WarzoneId | 'all'>('all');
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>('all');
  const [onlyWithDemo, setOnlyWithDemo] = useState(false);
  const [drawer, setDrawer] = useState<readonly string[]>([]);
  const activeTermId = drawer.length > 0 ? drawer[drawer.length - 1] : null;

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
    () => (activeTermId ? getTermById(activeTermId) : undefined),
    [activeTermId]
  );

  const handleToggleTheme = useCallback(() => {
    const next: ThemeMode =
      theme === 'editorial' ? 'precision-dark' : 'editorial';
    applyTheme(next);
    setTheme(next);
  }, [theme]);

  const handleSetMastery = useCallback(
    (termId: string, level: MasteryLevel) => {
      const next = setTermMastery(masteryRecords, termId, level);
      setMasteryRecords(next);
    },
    [masteryRecords]
  );

  const handleExportJson = useCallback(
    () =>
      exportWorkbenchBackupJson({
        mastery: masteryRecords,
        critiqueSolvedIds: [...critiqueSolvedIds],
        checklist: checklistState,
      }),
    [masteryRecords, critiqueSolvedIds, checklistState]
  );

  const handleImportJson = useCallback(
    (rawJson: string, mode: BackupImportMode): WorkbenchBackupImportResult => {
      const result = importWorkbenchBackupJson(rawJson, {
        validTermIds,
        validCritiqueIds,
        validChecklistItemIds,
        mode,
        current: {
          mastery: masteryRecords,
          critiqueSolvedIds: [...critiqueSolvedIds],
          checklist: checklistState,
        },
      });
      if (result.ok) {
        const nextMastery = saveMastery(result.snapshot.mastery, validTermIds);
        setMasteryRecords(nextMastery);
        if (result.sourceVersion === 2) {
          const nextCritique = saveSolvedCaseIds(
            new Set(result.snapshot.critiqueSolvedIds)
          );
          const nextChecklist = saveChecklistState(result.snapshot.checklist);
          setCritiqueSolvedIds(nextCritique);
          setChecklistState(nextChecklist);
        }
      }
      return result;
    },
    [
      masteryRecords,
      critiqueSolvedIds,
      checklistState,
      validTermIds,
      validCritiqueIds,
      validChecklistItemIds,
    ]
  );

  const handleResetFilters = useCallback(() => {
    setQuery('');
    setDomain('all');
    setWarzone('all');
    setMasteryFilter('all');
    setOnlyWithDemo(false);
  }, []);

  const handleOpenTerm = useCallback((termId: string) => {
    setDrawer([termId]);
  }, []);

  const handleNavigateTerm = useCallback((termId: string) => {
    setDrawer((prev) =>
      prev[prev.length - 1] === termId ? prev : [...prev, termId]
    );
  }, []);

  const handleDrawerBack = useCallback(() => {
    setDrawer((prev) => (prev.length <= 1 ? prev : prev.slice(0, -1)));
  }, []);

  const handleViewChange = useCallback((view: WorkspaceView) => {
    setActiveView(view);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0 });
    }
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setDrawer([]);
  }, []);

  const hasActiveFilter =
    query.trim() !== '' ||
    domain !== 'all' ||
    warzone !== 'all' ||
    masteryFilter !== 'all' ||
    onlyWithDemo;

  function renderActiveView() {
    switch (activeView) {
      case 'explore':
        return (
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
        );
      case 'picker':
        return (
          <PromptPickerView
            warzones={catalog.warzones}
            masteryRecords={masteryRecords}
            termDisplayNames={termDisplayNames}
            draft={pickerDraft}
            onDraftChange={setPickerDraft}
            onSelectTerm={handleOpenTerm}
          />
        );
      case 'tree':
        return (
          <SkillTreeView
            terms={catalog.terms}
            domains={catalog.domains}
            warzones={catalog.warzones}
            masteryRecords={masteryRecords}
            demoTermIds={demoTermIds}
            termDisplayNames={termDisplayNames}
            onSelectTerm={handleOpenTerm}
          />
        );
      case 'critique':
        return (
          <CritiqueLabView
            masteryRecords={masteryRecords}
            termDisplayNames={termDisplayNames}
            onSelectTerm={handleOpenTerm}
            solvedIds={critiqueSolvedIds}
            onSolvedIdsChange={setCritiqueSolvedIds}
          />
        );
      case 'checklist':
        return (
          <ChecklistView
            masteryRecords={masteryRecords}
            termDisplayNames={termDisplayNames}
            onSelectTerm={handleOpenTerm}
            state={checklistState}
            onStateChange={setChecklistState}
          />
        );
      default: {
        const _exhaustive: never = activeView;
        return _exhaustive;
      }
    }
  }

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
        {renderActiveView()}
      </main>

      {activeTerm ? (
        <TermDrawer
          term={activeTerm}
          masteryLevel={masteryRecords[activeTerm.id] ?? 'unseen'}
          knownTermIds={validTermIds}
          canGoBack={drawer.length > 1}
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
