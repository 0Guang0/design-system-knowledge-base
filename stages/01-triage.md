# Stage 01 — 分诊与范围界定（triage）

- **阶段 ID**：`triage`
- **执行 Worker**：`intake-triage`（`workers/intake-triage/worker.md`）
- **人工门禁**：`scope-approval`（必须人工拍板后才能进入下游实现阶段）

## 输入

- GitHub Issue（由 `.github/ISSUE_TEMPLATE/01-term-gap.yml`、`.github/ISSUE_TEMPLATE/02-benchmark-update.yml` 或人工建单产生）
- 仓库路由与去重基线：[GLOSSARY.md](../GLOSSARY.md)、[REDIRECTS.md](../REDIRECTS.md)、[CONTEXT.md](../CONTEXT.md)
- 自动化入口：`.github/workflows/kb-intake.yml`（标签 `intake:triage` / `kb:ready` / `studio:ready` 或手动 `workflow_dispatch`）

## 动作

1. **去重检查**：规范化 Issue 标题与关键词，检索同义 open Issue 与 `GLOSSARY.md`、`REDIRECTS.md` 是否已有老家。
2. **证据盘点**：核对正文是否提供来源链接、本地复测命令输出或明确的 4 态证据标签（`verified` / `external-inference` / `not-checked` / `needs-human`）。
3. **落点路由**：判断变更属于 `extract-claims`（新原料/新主张）、仅 `author-kb`（SSOT 修订）还是仅 `sync-studio`（工作台代码/配置）。
4. **回写分诊评论**：列出重复风险、建议老家文件、待补证据与下一步人工门禁指令；禁止在分诊阶段直接改动仓库源码或知识库正文。

## 输出

- 结构化 Issue 分诊评论（含建议标签与阻塞项）
- `scoped-task-brief`（明确允许改动的文件范围与验收命令）

## 通过 / 失败判据

- **通过**：完成 `_tools/check_ofs.py` 与 `_tools/check_secrets.py` 校验；评论中给出明确去重结论、目标平面与证据状态；等待人工打标 `kb:ready` 或 `studio:ready`。
- **失败**：无证据来源却要求写成 `verified` 结论、未完成去重、包含裸密钥或试图跳过 `scope-approval` 直接开工。
