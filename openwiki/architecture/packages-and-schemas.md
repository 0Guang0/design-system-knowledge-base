---
type: reference
title: Studio 深度模块、边界规则与 Schema 契约
description: 汇总 studio/src/packages/ 全部 8 个深度模块、dependency-cruiser 5 条规则、studio/config/ 映射配置以及 kb-ir.json 与 unit-dependency-map.json Schema 指针。
tags: [packages, schemas, dependency-cruiser, config, kb-ir]
---

# Studio 深度模块、边界规则与 Schema 契约

本页记录 `studio/src/packages/` 的目标 8 包结构、静态依赖门禁与跨平面 JSON 契约。高层数据流见 [studio-overview.md](./studio-overview.md)。

## 8 个扁平深度模块

每个包仅以根目录文件（如 `index.ts`、`types.ts`）作为唯一公共入口，私有实现置于 `lib/`，测试置于 `tests/` 且只能导入根入口。

| 包名 | 职责 | 关键约束 / 入口 |
| :--- | :--- | :--- |
| `kb-catalog` | 加载并校验 `kb-ir.json`，提供术语、依赖关系、参考摘录与加权搜索 | `repo://studio/src/packages/kb-catalog/index.ts#L1-L22` |
| `storage` | 共享持久化接缝：`StorageAdapter`、`resolveStorage` 与统一 `WorkbenchBackupV2`（兼容 V1 导入） | 零业务包依赖；统一服务下列 4 个带状态包 |
| `mastery` | 三态学习掌握度（`unseen`/`understood`/`practiced`）存储、汇总与 V1/V2 迁移 | 通过 `../storage` 持久化，不反向导出存储适配器 |
| `theme` | `Editorial Paper` / `Precision Dark` 双主题读写与 DOM `data-theme` 应用 | 通过 `../storage` 持久化，支持可注入适配器测试 |
| `demo-registry` | 沙盒适配器注册表（当前 `11` 个沙盒）与 `primaryTermId`/`relatedAspects` 唯一性校验 | `repo://studio/src/packages/demo-registry/index.ts#L1-L68`、`repo://studio/src/packages/demo-registry/lib/registrations.ts#L14-L134` |
| `skill-graph` | 基于 `kb-catalog` 术语前置关系构建确定性分层 DAG、学习链与推荐顺序 | `repo://studio/src/packages/skill-graph/index.ts#L1-L12` |
| `critique-lab` | 诊断题库评估与已解答进度记录 | 通过 `../storage` 持久化 |
| `acceptance-checklist` | 按战区分阶段的交付验收清单状态与 Markdown 导出 | 通过 `../storage` 持久化 |

`studio/src/app/` 包含视图壳层组件及顶层 `ErrorBoundary.tsx`；编译选项在 `repo://studio/tsconfig.json#L2-L16` 开启 `strict`、`noUncheckedIndexedAccess` 与 `isolatedModules`。

## `dependency-cruiser` 边界规则

`npm run lint:boundaries` 执行 `depcruise src --config .dependency-cruiser.cjs`（`repo://studio/package.json#L13`），配置文件共定义 5 条规则（`repo://studio/.dependency-cruiser.cjs#L3-L61`）：

| 规则名 | 级别 | 约束范围 |
| :--- | :--- | :--- |
| `no-deep-imports-from-app` | `error` | 禁止 `src/app/` 导入 `src/packages/<pkg>/<subfolder>/*` |
| `no-deep-imports-between-packages` | `error` | 禁止包间越过根入口直接导入他包 `lib/` 或子目录 |
| `tests-through-entrypoints` | `error` | 禁止 `src/packages/<pkg>/tests/` 导入任何 `lib/` 内部文件，只允许根入口与本包 `tests/` 夹具 |
| `no-circular` | `error` | 禁止 `src/` 下出现任意循环依赖 |
| `no-orphans-in-packages` | `warn` | 对 `src/packages/*/lib/` 下未被任何入口引用的孤儿模块发出告警 |

解析器读取 `tsconfig.json` 并启用 `tsPreCompilationDeps: true`（`repo://studio/.dependency-cruiser.cjs#L63-L70`），排除 `node_modules`。

## 声明式配置文件（`studio/config/`）

`build_kb_ir.py` 不再把领域映射和术语别名硬编码在脚本内，而是读取两份声明式 JSON（`repo://studio/scripts/build_kb_ir.py#L27-L29`、`repo://studio/scripts/build_kb_ir.py#L82-L111`）：

- **`studio/config/domains.json`**（`repo://studio/config/domains.json#L1-L88`）：
  - `domainSectionMap`：4 个基础底座前缀（`一、`..`四、`）映射到 `visual`、`3d`、`motion`、`perf`。
  - `warzoneDomainMap`：6 个战区关键词映射为 `web`、`world`、`film`、`deck`、`game`、`qa`。
  - `domainOrder`：固定 10 域展示顺序。
- **`studio/config/term-aliases.json`**（`repo://studio/config/term-aliases.json#L1-L80`，共 `104` 条键）：
  - 每个 `termId` 对应发令卡匹配别名列表，供 `compile_term_pattern` 与 `match_prompt_row` 反向抽取 `spans` 与 `termIds`（`repo://studio/scripts/build_kb_ir.py#L410-L456`）。

## JSON Schema 指针（`_meta/schemas/`）

仓库统一在 `_meta/schemas/` 下使用 Draft 2020-12 定义跨平面边界 Schema（`repo://_meta/schema.md#L31`、`repo://_meta/schema.md#L53`）：

| 产物 / 契约 | Schema 文件 | 核心字段与校验约束 |
| :--- | :--- | :--- |
| `studio/src/generated/kb-ir.json` | [_meta/schemas/kb-ir.schema.json](../../_meta/schemas/kb-ir.schema.json) | `schemaVersion: 1`、`contentHash`（16 位小写十六进制）、`stats`、`domains`、`docMeta`、`references`、`terms`、`warzones`（`repo://_meta/schemas/kb-ir.schema.json#L1-L60`） |
| `_sources/ledgers/unit-dependency-map.json` | [_meta/schemas/unit-dependency-map.schema.json](../../_meta/schemas/unit-dependency-map.schema.json) | `schemaVersion: "learn-from-materials/unit-dependency-map-v1"`、`pageId`、`entries[]`（含 64 位 SHA-256 `contentHash`、`unitIds`、`claimIds`、`derivedRefs`）（`repo://_meta/schemas/unit-dependency-map.schema.json#L1-L60`；生成逻辑见 `repo://studio/scripts/build_kb_ir.py#L872-L975`） |
| `_sources/methods/methods.json` | [_meta/schemas/methods.schema.json](../../_meta/schemas/methods.schema.json) | `schemaVersion: "design-system/methods-v2"`、`libraryId`、`methods[]` 严格字段约束（OKF v0.3 `{ id, resource, locator, quote }`）（`repo://_meta/schemas/methods.schema.json#L1-L60`） |
| `factory.yaml`（就绪后启用） | [_meta/schemas/ofs-factory.schema.json](../../_meta/schemas/ofs-factory.schema.json) | `schemaVersion`、`name`、`blueprint`（含 `start`、`stages`、`transitions`、`gates`），允许 `x-*` 扩展（`repo://_meta/schemas/ofs-factory.schema.json#L1-L119`） |

`build_kb_ir.py --check` 会验证 `kb-ir.json` 与 `unit-dependency-map.json` 均存在且与源 Markdown 的规范化 LF 输出逐字节一致，发生漂移时以退出码 `1` 失败且不覆写文件（`repo://studio/scripts/build_kb_ir.py#L999-L1028`）。
