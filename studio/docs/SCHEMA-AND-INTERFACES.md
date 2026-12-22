# Schema 与深度模块接口参考（Reference）

本文档只描述确定性契约：IR 数据结构、解析规则、4 个深度模块的公开入口签名，以及 `dependency-cruiser` 边界规则。设计背景见 [ARCHITECTURE.md](./ARCHITECTURE.md)。

---

## 1. `KB-IR` 数据契约（`studio/src/generated/kb-ir.json`）

`studio/scripts/build_kb_ir.py` 从根目录 Markdown 编译生成单文件 JSON。

### 1.1 顶层结构

```ts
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

export interface KBIR {
	schemaVersion: 1;
	contentHash: string; // 源 .md 内容的确定性 SHA-256 短哈希（无时间戳，保证构建零无效 diff）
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
	references: Record<string, ReferenceExcerpt>; // 归一化字典（key 为 ref-* 锚点），避免 56 词条重复内联大段 Markdown
	terms: TermRecord[];
	warzones: Array<{
		id: WarzoneId;
		label: string;
		file: string;
		baseCount: number;
		optionCount: number;
	}>;
}
```

### 1.2 词条实体（`TermRecord`）

```ts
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
	id: string; // 唯一主键：默认取 learn 锚点；若跨领域复用同一锚点（如 qa 行的 #state-feedback），自动生成 `${domain}-${anchor}`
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
	howToUse?: string; // 可选：learn/01..04（35 条）及 05..09 中 9 条无独立块；UI 缺失时展示 L3 发令卡或 L4 硬指标兜底
	benchmarkNote?: string;
	deepDive?: {
		summary: string;
		markdown: string;
	};
	prerequisites: string[]; // 仅收录正文指向其他 learn 词条的锚点（过滤 guides/ 与 reference/ 链接）
	guideWarzones: WarzoneId[];
	promptUsages: PromptUsage[];
	referenceAnchor?: string; // 指向 KBIR.references[anchor] 的外键（26 词条无直接参考锚点时省略）
}
```

### 1.3 源文档解析规则与 `--check` 断言

| 源文件 | 解析目标 | `--check` 失败条件 |
| :--- | :--- | :--- |
| `GLOSSARY.md` | 提取全部 82 条术语（对应 81 个唯一 `learn` 锚点，其中 `qa` 行与 `perf` 行共用 `#state-feedback`，生成 `qa-state-feedback`）；**必须解析链接 `href` 而非显示文本**（因第 83–119 行显示文本写为 `learn/05#...`） | 解析条数 `< 82` 或规范化后仍存在重复 `id` |
| `learn/01..04` | 按 `<a id="...">` 切片；提取 `**不加它会怎么[丑/卡/坏/崩/翻车/限制]**`（`symptom`）、`**日常比喻**`（`metaphor`）、实测 `>` 块（`benchmarkNote`）、`<details>`（`deepDive`）与指向其他 `learn` 锚点的内链（`prerequisites`） | 任一词条缺失锚点、`symptom` 为空或 `metaphor` 为空 |
| `learn/05..09` | 按 `<a id="...">` 切片；提取 `* **没有它会怎么翻车**`（`symptom`）、`* **大白话与比喻**`（`metaphor`）、可选 `* **怎么用才对 / 它解锁了什么 / 可验证的同步闭环写法**`（`howToUse`）、`<details>`（`deepDive`）与指向其他 `learn` 锚点的内链（`prerequisites`） | 任一词条缺失锚点、`symptom` 为空或 `metaphor` 为空 |
| `reference/01..03` | 按 `<a id="ref-...">` 切片（终止于下一个 `<a id="ref-...">` 或文件末尾），去重写入顶层 `KBIR.references` | `GLOSSARY.md` 中声明的 `ref-*` 锚点在 `reference/` 中未命中 |
| `guides/01..05` | 第 2 节链接映射 `guideWarzones`；第 `4.1`/`4.2` 节发令卡行结合 `build_kb_ir.py` 内置显式别名表（`TERM_ALIASES`）与中英文词干反链到 `promptUsages` | 任一战区 `4.1` 公共底座行数为 0，或与 `scripts/sync_picker.py` 解析行数不一致 |

---

## 2. 深度模块公共接口（`studio/src/packages/`）

调用方与测试文件只允许导入各包根目录文件，禁止导入 `lib/` 下任何路径。

### 2.1 `src/packages/kb-catalog/`

* **状态归属**：只读知识图谱与检索索引。
* **公开入口**：`index.ts`

```ts
export interface SearchFilter {
	query: string;
	domain?: DomainId | 'all';
	warzone?: WarzoneId | 'all';
	onlyWithDemo?: boolean;
	allowedIds?: ReadonlySet<string>; // 由调用方按掌握度等外部状态预过滤，保持 kb-catalog 与 mastery 零耦合
}

export interface SearchHit {
	term: TermRecord;
	score: number;
	matchedIn: Array<'nickname' | 'symptom' | 'name' | 'oneLiner' | 'prompt'>;
}

export function getCatalog(): KBIR;
export function getTermById(id: string): TermRecord | undefined;
export function getReferenceByAnchor(anchor: string): ReferenceExcerpt | undefined;
export function searchTerms(
	filter: SearchFilter,
	options?: {
		demoTermIds?: ReadonlySet<string>;
	}
): SearchHit[];
export function getPrerequisiteTerms(id: string): TermRecord[];
export function getDependentTerms(id: string): TermRecord[];
```

* **检索权重与中文模糊匹配约定（隐藏于 `lib/`）**：
  * 精确命中 `nickname`（大白话小名）与 `symptom`（翻车症状）权重最高；
  * 当完整子串未命中时，自动回退到 **中文二字切分（CJK Bigram）+ 常见口语同义词归一**（如“跳过头冤死”切分命中“冤死 / 宽限”），确保口语化盲测查询稳定召回目标词条。

### 2.2 `src/packages/mastery/`

* **状态归属**：学习掌握度三态数据（唯一写入方）。
* **公开入口**：`index.ts`

```ts
export type MasteryLevel = 'unseen' | 'understood' | 'practiced';

export interface MasteryExportV1 {
	schemaVersion: 1;
	exportedAt: string;
	records: Record<string, MasteryLevel>;
}

export interface StorageAdapter {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

export interface ImportResult {
	ok: boolean;
	records: Record<string, MasteryLevel>;
	importedCount: number;
	ignoredUnknownIds: string[];
	error?: string;
}

export const STORAGE_KEY = 'dsk_studio_mastery_v1';

export function loadMastery(storage?: StorageAdapter): Record<string, MasteryLevel>;
export function setTermMastery(
	current: Record<string, MasteryLevel>,
	termId: string,
	level: MasteryLevel,
	storage?: StorageAdapter
): Record<string, MasteryLevel>;
export function exportMasteryJson(records: Record<string, MasteryLevel>): string;
export function importMasteryJson(
	rawJson: string,
	validTermIds: ReadonlySet<string>,
	mode: 'merge' | 'replace',
	current: Record<string, MasteryLevel>,
	storage?: StorageAdapter
): ImportResult;
export function summarizeMastery(
	records: Record<string, MasteryLevel>,
	totalTerms: number
): { unseen: number; understood: number; practiced: number };
```

* **导入与降级不变量（隐藏于 `lib/`）**：
  * `mode === 'merge'` 时采用**最高熟练度胜出**（`unseen < understood < practiced`），避免跨设备合并时把已实战词条降级；
  * 遇到非 `schemaVersion: 1`、非法 JSON 或非法枚举值时返回 `{ ok: false, error }` 且不修改现有存储；未知 `termId` 自动忽略并记录在 `ignoredUnknownIds`；
  * `localStorage` 不可用（如严格 `file://` 隐私模式）时自动静默降级为内存状态，不抛出未捕获异常。

### 2.3 `src/packages/theme/`

* **状态归属**：双主题配置与 `document.documentElement[data-theme]` 同步。
* **公开入口**：`index.ts`

```ts
export type ThemeMode = 'editorial' | 'precision-dark';

export const THEME_STORAGE_KEY = 'dsk_studio_theme_v1';

export function loadTheme(storage?: { getItem(k: string): string | null }): ThemeMode;
export function applyTheme(
	mode: ThemeMode,
	storage?: { setItem(k: string, v: string): void }
): void;
```

### 2.4 `src/packages/demo-registry/`

* **状态归属**：交互沙盒适配器注册表与焦距解析。
* **公开入口**：`types.ts`、`index.ts`

```ts
// types.ts
import type { ComponentType } from 'react';

export interface DemoProps {
	focusAspect?: string;
	onInteracted?: () => void;
}

export interface DemoRegistration {
	demoId: string;
	title: string;
	subtitle: string;
	primaryTermId: string;
	relatedAspects?: Record<string, string>;
	component: ComponentType<DemoProps>;
}

// index.ts
export interface ResolvedDemo {
	registration: DemoRegistration;
	focusAspect?: string;
	isPrimary: boolean;
}

export function resolveDemoForTerm(termId: string): ResolvedDemo | undefined;
export function getDemoCoveredTermIds(): ReadonlySet<string>;
export function listRegisteredDemos(): readonly DemoRegistration[];
```

#### Phase 1 首批 8 个沙盒注册映射表

| `demoId` | `primaryTermId` | `relatedAspects` 映射 |
| :--- | :--- | :--- |
| `gestalt-lab` | `gestalt` | `{ bento: 'bento', whitespace: 'rhythm' }` |
| `type-scale-lab` | `hierarchy-scale` | `{ 'grid-overflow': 'mobile-overflow' }` |
| `style-genres-lab` | `typography-styles` | `{ 'color-603010': 'palette', 'asymmetric-radius': 'radius', 'tonal-hairline': 'elevation' }` |
| `wcag-glass-lab` | `tokens-wcag-states` | `{ 'glass-grain': 'glass', 'mobile-a11y': 'hit-target' }` |
| `easing-spring-lab` | `easing-spring` | `{ 'stagger-micro': 'stagger' }` |
| `zero-cls-lab` | `zero-cls` | `{}` |
| `coyote-time-lab` | `game-coyote-buffering` | `{ 'game-feel': 'juice' }` |
| `surface-light-lab` | `pbr-roughness` | `{ bevel: 'bevel', 'ibl-three-point': 'lighting', 'shadow-aces': 'aces' }` |

---

## 3. `dependency-cruiser` 边界规则参考（`studio/.dependency-cruiser.cjs`）

Phase 1 脚手架初始化时落地以下规则（`PACKAGES_ROOT = "src/packages"`；包内文件自由互通作为 `from/to` 组匹配豁免）：

1. **`no-deep-imports`（`error`）**：任何包外代码（`src/app/` 或其他包）不得导入 `src/packages/<pkg>/<subfolder>/*`，只能导入 `src/packages/<pkg>/*` 根入口文件。
2. **`tests-through-entrypoints`（`error`）**：`src/packages/<pkg>/tests/*` 只允许导入任意包的根入口文件及自身 `tests/` 下的夹具，禁止导入任何 `lib/` 内部文件（包括自身包的 `lib/`）。
3. **`no-circular`（`error`）**：`src/` 下禁止存在任何循环依赖。
4. **`no-orphans-in-packages`（`warn`）**：`src/packages/*/lib/` 中不被入口引用的孤儿模块发出告警。

## 4. `TermDrawer` 缺失字段与安全渲染约定

* **L1 无沙盒兜底**（61/82 词条）：展示“翻车症状 vs 日常比喻”双栏对照卡，不留空白区。
* **L2 无 `howToUse` 兜底**（44/82 词条）：省略该子区块，直接衔接 `<details>` 底层原理。
* **L4 无 `referenceAnchor` 兜底**（26/82 词条）：展示所属战区发令卡约束摘要或引导至 `reference/03` 通用红线。
* **Markdown 安全渲染**：`MarkdownView` 使用纯白名单轻量渲染器（解析标题、加粗、行内代码、代码块、列表、表格、内链跳转），**禁止 `dangerouslySetInnerHTML`**，剥离原始 `<a id>` 锚点标签，零 XSS 风险。

包内约定同步写入 `studio/src/packages/README.md`，并在 `studio/AGENTS.md` 中添加单行上下文指针，防止后续代理踩穿边界。
