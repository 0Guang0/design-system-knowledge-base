export type { WarzoneId } from '../kb-catalog';
export type { StorageAdapter } from '../storage';
export type {
  CritiqueCase,
  CritiqueCategory,
  CritiqueMetric,
  CritiqueOption,
  CritiqueSceneType,
  PromptCritiqueSceneType,
  UiCritiqueSceneType,
} from './lib/cases';
export type { CritiqueEvaluation } from './lib/engine';
export {
  CRITIQUE_STORAGE_KEY,
  evaluateCritique,
  listCritiqueCases,
  loadSolvedCaseIds,
  markCaseSolved,
  resetCritiqueProgress,
  saveSolvedCaseIds,
} from './lib/engine';
