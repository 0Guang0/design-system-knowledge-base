import type { RefObject } from 'react';
import type { DomainId, KBIR, WarzoneId } from '../packages/kb-catalog';
import type { MasteryLevel } from '../packages/mastery';
import { MASTERY_ORDER, MASTERY_LABELS } from './masteryLabels';

export type MasteryFilter = 'all' | MasteryLevel;

export interface SearchHeroProps {
  inputRef?: RefObject<HTMLInputElement | null>;
  query: string;
  onQueryChange: (q: string) => void;
  domain: DomainId | 'all';
  onDomainChange: (d: DomainId | 'all') => void;
  warzone: WarzoneId | 'all';
  onWarzoneChange: (w: WarzoneId | 'all') => void;
  masteryFilter: MasteryFilter;
  onMasteryFilterChange: (m: MasteryFilter) => void;
  onlyWithDemo: boolean;
  onOnlyWithDemoChange: (v: boolean) => void;
  domains: KBIR['domains'];
  warzones: KBIR['warzones'];
  totalTerms: number;
  demoCoveredCount: number;
}

const QUICK_SYMPTOMS: readonly string[] = [
  '卡片粘连',
  '死黑塑料盒',
  '跳过头冤死',
  '按钮被挤跑',
  '字号扁平',
];

export function SearchHero({
  inputRef,
  query,
  onQueryChange,
  domain,
  onDomainChange,
  warzone,
  onWarzoneChange,
  masteryFilter,
  onMasteryFilterChange,
  onlyWithDemo,
  onOnlyWithDemoChange,
  domains,
  warzones,
  totalTerms,
  demoCoveredCount,
}: SearchHeroProps) {
  return (
    <section className="search-hero" aria-label="症状检索与筛选">
      <div className="container">
        <div className="hero-lead">
          <h2 className="hero-heading">先说页面哪里翻车，再把术语拽出来</h2>
          <p className="hero-sub">
            支持大白话症状、昵称、中英规范词与发令卡反查；点开任意词条进入四层穿透抽屉。
          </p>
        </div>

        <div className="search-row">
          <div className="search-input-wrap">
            <label htmlFor="kb-search-input" className="sr-only">
              搜索翻车症状、大白话小名或中英文术语
            </label>
            <input
              ref={inputRef}
              id="kb-search-input"
              type="text"
              inputMode="search"
              className="search-input"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="输入翻车症状，例如：卡片粘连、死黑塑料盒、跳过头冤死..."
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  onQueryChange('');
                  inputRef?.current?.focus();
                }}
              >
                清空
              </button>
            ) : null}
          </div>
        </div>

        <div className="quick-chips-row" aria-label="常用症状快查">
          <span className="quick-label">症状快查：</span>
          {QUICK_SYMPTOMS.map((symptom) => {
            const active = query === symptom;
            return (
              <button
                key={symptom}
                type="button"
                className={
                  active ? 'chip chip-active' : 'chip chip-symptom'
                }
                aria-pressed={active}
                onClick={() => onQueryChange(active ? '' : symptom)}
              >
                {symptom}
              </button>
            );
          })}
        </div>

        <div className="filter-groups">
          <div className="filter-row" role="group" aria-label="按领域筛选">
            <span className="filter-row-label">领域</span>
            <button
              type="button"
              className={domain === 'all' ? 'chip chip-active' : 'chip'}
              aria-pressed={domain === 'all'}
              onClick={() => onDomainChange('all')}
            >
              全部 <span className="chip-count">{totalTerms}</span>
            </button>
            {domains.map((item) => {
              const active = domain === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={active ? 'chip chip-active' : 'chip'}
                  aria-pressed={active}
                  onClick={() => onDomainChange(item.id)}
                >
                  {item.label}{' '}
                  <span className="chip-count">{item.count}</span>
                </button>
              );
            })}
          </div>

          <div className="filter-row" role="group" aria-label="按战区筛选">
            <span className="filter-row-label">战区</span>
            <button
              type="button"
              className={warzone === 'all' ? 'chip chip-active' : 'chip'}
              aria-pressed={warzone === 'all'}
              onClick={() => onWarzoneChange('all')}
            >
              全部
            </button>
            {warzones.map((item) => {
              const active = warzone === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={active ? 'chip chip-active' : 'chip'}
                  aria-pressed={active}
                  onClick={() => onWarzoneChange(item.id)}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="filter-row" role="group" aria-label="按掌握度与沙盒筛选">
            <span className="filter-row-label">状态</span>
            <button
              type="button"
              className={masteryFilter === 'all' ? 'chip chip-active' : 'chip'}
              aria-pressed={masteryFilter === 'all'}
              onClick={() => onMasteryFilterChange('all')}
            >
              全部
            </button>
            {MASTERY_ORDER.map((level) => {
              const active = masteryFilter === level;
              return (
                <button
                  key={level}
                  type="button"
                  className={active ? 'chip chip-active' : 'chip'}
                  aria-pressed={active}
                  onClick={() => onMasteryFilterChange(level)}
                >
                  {MASTERY_LABELS[level]}
                </button>
              );
            })}
            <button
              type="button"
              className={
                onlyWithDemo
                  ? 'chip chip-demo-toggle chip-active'
                  : 'chip chip-demo-toggle'
              }
              aria-pressed={onlyWithDemo}
              onClick={() => onOnlyWithDemoChange(!onlyWithDemo)}
            >
              仅看含互动沙盒 ({demoCoveredCount})
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
