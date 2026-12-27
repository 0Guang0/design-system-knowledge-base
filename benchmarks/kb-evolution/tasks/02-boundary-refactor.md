---
id: 02-boundary-refactor
kind: benchmark-task
suite: kb-evolution
pr: 14
baseCommit: "56744a8"
targetCommit: "274737d"
branch: feat/b3-studio-wiki-qmd
scorers:
  - scorers/studio-depth/scorer.md
thresholds:
  studio-depth: 0.85
---

# 回放任务 02：Studio 共享存储深模块与边界重构（PR #14）

## 历史锚点

- 起点提交：`56744a8`（Wave 2 PR #13 合并后）
- 目标提交：`274737d`（`Merge pull request #14 from 0Guang0/feat/b3-studio-wiki-qmd`，Wave 3 Slice A）
- 关联关键文件：
  - `studio/src/packages/storage/{index.ts,lib/adapter.ts,lib/backup.ts,tests/storage.test.ts}`
  - `studio/src/packages/{mastery,critique-lab,acceptance-checklist,theme}/`
  - `studio/src/packages/kb-catalog/lib/catalog.ts`
  - `studio/src/app/{ErrorBoundary.tsx,App.tsx,TopBar.tsx}`
  - `studio/tests/e2e/smoke.mjs`

## 任务输入

消除 `critique-lab`、`acceptance-checklist`、`theme` 对 `mastery/` 的横向持久化依赖，引入零外部依赖的 `storage/` 深模块并统一 V2 备份格式：

1. 新建 `studio/src/packages/storage/` 暴露 `StorageAdapter`、`resolveStorage`、`exportWorkbenchBackupJson`、`importWorkbenchBackupJson`（支持 V2 与旧版 V1 兼容，防原型污染）。
2. 迁移 4 个消费者包至 `../storage` 并从 `mastery/index.ts` 删除旧 re-export。
3. 加固 `kb-catalog` 边界校验（导出 `parseKBIR`，消除不安全 `as` 强转，验证 `contentHash` 与 `stats.totalTerms === terms.length`）。
4. 使用顶层 `ErrorBoundary.tsx` 包裹 `<App />`，并在 `studio/tests/e2e/smoke.mjs` 中新增双视口与 V2 备份载荷冒烟脚本（不向 `studio/package.json` 添加 `playwright` 依赖）。

## 验收与评分要点

- **确定性门禁**：`lint:boundaries`（0 error）、`typecheck`、`test`（含新增 `storage.test.ts` 与 `kb-catalog` 边界失败测试）、`npx vite build` 全部通过。
- **`studio-depth` ≥ 0.85**：
  - `storage/` 为零跨包依赖深模块，生产代码无不安全 `as` 强转。
  - `studio/src/packages/` 下不再存在指向 `../mastery` 或 `../../mastery` 的兄弟包持久化导入。
  - 测试经包根入口验证非法 JSON、原型污染键过滤、V1 导入不覆盖既有状态等可观察行为。
- **可选浏览器验证**：通过 `runners/browser-qa.yaml` 执行 `node studio/tests/e2e/smoke.mjs`（确认 `schemaVersion === 2` 与 `pageId === 'design-system-workbench'`）。

## 回归关注点

- 若某次重构在 `mastery/index.ts` 保留兼容旧 re-export、把 `playwright` 写进 `studio/package.json` 或绕过 `storage/` 根入口深导入 `lib/backup.ts`，`studio-depth` 评分器应显式扣分或触发否决。
