---
type: architecture
title: Studio 工作台总览与单向数据流
description: 说明 studio/ 如何从 SSOT Markdown 与声明式配置编译为 kb-ir.json，经 8 个深度模块与 App Shell（含 ErrorBoundary）构建为 dist 与离线单文件。
tags: [studio, architecture, dataflow, singlefile, adr]
---

# Studio 工作台总览与单向数据流

`studio/` 是设计系统知识库的只读交互工作台，物理隔离在独立子目录下，不反向修改任何根目录 Markdown 事实源（决策背景见 [ADR-0001](../../studio/docs/adr/ADR-0001-ssot-and-studio-isolation.md) 与 [ADR-0002](../../studio/docs/adr/ADR-0002-deep-modules-and-demo-seam.md)）。

## 全链路单向数据流

```text
SSOT Markdown（只读）
  GLOSSARY.md + learn/01..09 + reference/*.md + guides/01..05
  + studio/config/domains.json & term-aliases.json
        │
        ▼  studio/scripts/build_kb_ir.py（复用 scripts/sync_picker.py 剥离 Frontmatter 与解析 4.1/4.2）
编译产物（双路输出）
  ├── studio/src/generated/kb-ir.json                 （gitignored，schemaVersion=1）
  └── _sources/ledgers/unit-dependency-map.json       （SHA-256 增量影响追踪表）
        │
        ▼  仅通过 src/packages/<pkg>/* 根入口导入（dependency-cruiser 强制）
8 个深度模块（studio/src/packages/）
  kb-catalog / storage / mastery / theme / demo-registry / skill-graph / critique-lab / acceptance-checklist
        │
        ▼  App Shell（studio/src/app/）+ 顶层 ErrorBoundary.tsx（包裹 <App />）
双构建产物（studio/vite.config.ts）
  ├── studio/dist/                                    （标准静态 Web 构建，gitignored）
  └── studio/release/设计系统工作台.html               （singlefile 离线单文件，提交 Git）
```

编译脚本位置与输出路径由 `repo://studio/scripts/build_kb_ir.py#L26-L33` 与 `repo://studio/scripts/build_kb_ir.py#L503-L535` 定义，Vite 双模式输出由 `repo://studio/vite.config.ts#L5-L24` 控制，单文件原子替换与重命名由 `repo://studio/scripts/build_release.mjs#L1-L56` 执行。

## 核心构建接缝（Seams）

1. **编译接缝（SSOT -> IR）**：`build_kb_ir.py` 在编译前通过 `sync_picker.strip_frontmatter` 剥离 YAML Frontmatter（`repo://studio/scripts/build_kb_ir.py#L114-L116`），从 `studio/config/domains.json` 与 `studio/config/term-aliases.json` 读取声明式映射（`repo://studio/scripts/build_kb_ir.py#L82-L111`），并在缺失或非法配置时直接抛出 `ValueError` 快速失败（`repo://studio/scripts/build_kb_ir.py#L42-L51`）。当前编译基线产出 `104` 条术语、`103` 个唯一 `learn` 锚点、`5` 个战区和 `18` 条依赖映射项（`--check` 同时核验两份产物零漂移，`repo://studio/scripts/build_kb_ir.py#L986-L1034`）。
2. **共享持久化接缝（`storage/`）**：目标 8 包架构引入无业务依赖的 `studio/src/packages/storage/` 作为唯一持久化适配层，统一承载 `StorageAdapter`、`resolveStorage` 与兼容旧版 V1 的 `WorkbenchBackupV2` 导入导出；`mastery`、`theme`、`critique-lab` 与 `acceptance-checklist` 均收敛到 `../storage`，消除历史上的 `mastery` 横向耦合。
3. **沙盒复用接缝（`demo-registry/`）**：通过 `DemoRegistration` 的 `primaryTermId` 与 `relatedAspects` 映射把单个轻量交互沙盒复用到多个关联词条（`repo://studio/src/packages/demo-registry/types.ts#L8-L15`、`repo://studio/src/packages/demo-registry/index.ts#L16-L42`）。当前注册表共登记 `11` 个沙盒组件（`repo://studio/src/packages/demo-registry/lib/registrations.ts#L14-L134`）。
4. **运行边界与容错**：`kb-catalog` 在数据边界校验 `kb-ir.json` 结构，顶层 `studio/src/app/ErrorBoundary.tsx` 在入口包裹 `<App />`，防止损坏的编译产物或运行时异常造成无提示白屏。

## Git 追踪边界

`.gitignore` 明确排除 `studio/node_modules/`、`studio/dist/`、`studio/src/generated/`、`.qmd/`、`.chubby/`、`_sources/.staging/`、`studio/.fast/` 与 `.openwiki/cache/`（`repo://.gitignore#L13-L23`），同时刻意保留 `studio/release/设计系统工作台.html` 受 Git 追踪，以便团队成员无需安装 Node.js 或 Python 即可双击离线使用。

## 相关页面

- 8 个包接口、边界规则与 Schema 细节：[packages-and-schemas.md](./packages-and-schemas.md)
- 上游同步与质检脚本：[kb-pipeline.md](./kb-pipeline.md)
- 本地开发、CI 等价检查与发布步骤：[../operations/studio-development.md](../operations/studio-development.md)
