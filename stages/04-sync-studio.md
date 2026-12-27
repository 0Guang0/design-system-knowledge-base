# Stage 04 — 工作台同步与发布构建（sync-studio）

- **阶段 ID**：`sync-studio`
- **执行 Worker**：`studio-engineer`（`workers/studio-engineer/worker.md`）
- **绑定评分器**：`scorers/studio-depth/scorer.md`
- **参考技能**：[skills/studio-release/SKILL.md](../skills/studio-release/SKILL.md)

## 输入

- 通过 Stage 03 门禁的 SSOT 文件（`learn/`、`guides/`、`reference/`、`GLOSSARY.md`）
- `studio/config/domains.json`、`studio/config/term-aliases.json`
- `_meta/schemas/kb-ir.schema.json`、`_meta/schemas/unit-dependency-map.schema.json`

## 动作

1. **编译单源 IR 与依赖图**：运行 `python studio/scripts/build_kb_ir.py`，刷新 `studio/src/generated/kb-ir.json` 与 `_sources/ledgers/unit-dependency-map.json`（严禁手改生成产物）。
2. **遵守 8 模块边界**：修改 `studio/src/packages/` 时，持久化统一走 `storage/`，禁止从 `mastery/` 跨包导入适配器，禁止跨包深路径导入 `lib/`。
3. **验证确定性门禁**：在 `studio/` 执行边界检查、类型检查与全部行为测试（Windows 下须将 `TEMP`/`TMP` 指向 `studio/node_modules/.tmp` 以避免 esbuild 锁冲突）。
4. **重建发布单文件**：运行 `node scripts/build_release.mjs`（或 `npm run build:release`）更新 `studio/release/设计系统工作台.html`；可用时运行 `node tests/e2e/smoke.mjs` 做无头冒烟检查。

## 输出

- 确定性生成的 `studio/src/generated/kb-ir.json` 与 `_sources/ledgers/unit-dependency-map.json`
- 通过测试与类型检查的 `studio/src/` 变更
- 重新构建的 `studio/release/设计系统工作台.html`

## 通过 / 失败判据

- **通过**：
  - `python studio/scripts/build_kb_ir.py --check` 退出码 `0`
  - `npm run lint:boundaries` 报告 `0` 违规
  - `npm run typecheck` 报告 `0` 错误
  - `npm run test` 全部通过（Vitest）
  - `npx vite build` 与 `node scripts/build_release.mjs` 成功产出单文件
- **失败**：手改 `kb-ir.json`、出现循环依赖或深导入、测试失败、在 `studio/package.json` 引入未经评审的重依赖，或未在 `ErrorBoundary` / `kb-catalog` 边界校验非法数据。
