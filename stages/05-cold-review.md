# Stage 05 — 冷审查与人工合并门禁（cold-review）

- **阶段 ID**：`cold-review`
- **执行 Worker**：`cold-reviewer`（`workers/cold-reviewer/worker.md`，严格只读、禁止推送）
- **绑定评分器**：`scorers/prompt-conflict/scorer.md`（并参考 `kb-quality`、`studio-depth`）
- **人工门禁**：`pr-merge-approval`（禁止 Agent 自动合并）

## 输入

- PR 完整 diff 与关联 Issue / `scoped-task-brief`
- `.github/workflows/verify.yml` 的确定性检查结果
- 评分标准：`scorers/kb-quality/scorer.md`、`scorers/studio-depth/scorer.md`、`scorers/prompt-conflict/scorer.md`

## 动作

1. **冷读 Diff**：不信任实现说明中的自评，逐项对照真实文件变更与 `CONTEXT.md`、`AGENTS.md` 硬边界核查。
2. **三类重点排查**：
   - **知识库一致性**：单一老家、前置概念顺序、4 态证据边界、零裸美元符号、`guides/01..05` 4.1/4.2 零互斥冲突。
   - **工作台边界**：8 个深度模块无水平耦合、无 unsafe 类型断言、`WorkbenchBackupV2` 向后兼容 v1、测试只走根入口且测行为。
   - **安全与卫生**：无明文密钥、无 `.mcp-trash/` / `debug.log` / `node_modules/.tmp` 混入、未触碰 `D:\素材库`。
3. **给出结论与回流路由**：输出结构化审查报告；若退回修改，明确路由回 `author-kb` 或 `sync-studio`（单轮循环上限 `maxIterations: 2`，超限转人工介入）。

## 输出

- `cold-review-report`（结论：`PASS` / `CHANGES_REQUESTED` / `BLOCKED`，每条发现附文件行号与证据）

## 通过 / 失败判据

- **通过**：所有确定性 CI 检查全绿、冷审查零阻断项，且维护者人工审批通过 `pr-merge-approval` 门禁并合并 PR。
- **失败**：存在断链/漂移/越界改动/密钥风险/证据伪造，或冷审查尝试直接修改代码或推送分支。
