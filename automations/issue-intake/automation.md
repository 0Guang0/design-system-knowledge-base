---
id: issue-intake
kind: automation
task: intake-triage
enabled: true
orchestrator: github-actions
workflow: .github/workflows/kb-intake.yml
runner: runners/ci-linux.yaml
worker: workers/intake-triage/worker.md
stage: stages/01-triage.md
triggers:
  - type: ticket-label
    event: issues.labeled
    labels: [intake:triage, kb:ready, studio:ready]
  - type: manual
    event: workflow_dispatch
    inputs: [issue_number]
retryCap: 1
throttle:
  mode: label-gated
  note: 仅对人工或表单打标以及手动派发触发，避免未经筛选的自动爆发
concurrency:
  group: kb-intake-per-ticket
  cancelInProgress: true
services:
  ticketTracker: github-issues
  ticketSource: github-issue-forms (.github/ISSUE_TEMPLATE/01-term-gap.yml, 02-benchmark-update.yml)
  gitHost: github
  orchestrator: github-actions
  observabilityPlatform: none
secrets: []
permissions:
  contents: read
  issues: write
---

# issue-intake — 需求分拣自动化任务

## 设计目标

将来自 `.github/ISSUE_TEMPLATE/` 或人工建单的术语缺口与基准变更工单，经由零外部密钥的 GitHub Actions 流水线完成确定性体检、查重与证据核验，输出结构化分拣交接评论。

## 五个核心任务问题（software-factory 契约）

1. **Trigger（是什么触发它？）**
   - Ticket tracker（GitHub Issues）发生 `issues.labeled` 事件，且标签属于 `intake:triage`、`kb:ready` 或 `studio:ready`。
   - 或人工在 Orchestrator（GitHub Actions）上执行 `workflow_dispatch`（可选传入 `issue_number`）。
2. **Work & Services（它做什么，读写哪些服务？）**
   - 在一次性 Runner（`runners/ci-linux.yaml`）上运行确定性检查：`_tools/check_ofs.py` 与 `_tools/check_secrets.py`。
   - 读取 Ticket tracker 中的目标工单标题、正文、标签及现有 open 工单列表，以及 Git host 中的只读仓库内容。
   - 检查正文是否提供来源链接（`https://` 或 `_sources/`）或证据类型（`empirical` / `external-inference` / `rule` / `synthesis`）。
   - 向 Ticket tracker 幂等创建或更新带 `<!-- kb-intake-triage -->` 标记的结构化分拣交接评论（指向 `stages/01-triage.md` → 人工门禁 1 `scope-approval` → `kb-author` 或 `studio-engineer`）；手动派发且未传 `issue_number` 时仅输出体检摘要，不写评论。
   - 全程不写入 Git host 分支，不调用付费外部 LLM API。
3. **Next Trigger（它接下来触发什么？）**
   - Run 完成后立即结束，绝不在 Run 内挂起等待人工。
   - 分拣评论列出后续目标标签（`kb:ready` 或 `studio:ready`）；当人类审批范围并修改标签或启动下游实施时，才会触发后续 Run。
4. **Human Re-entry（人工在哪里重新介入？）**
   - **人工门禁 1（`scope-approval`）**：人类阅读分拣评论中的查重结果、证据状态与建议归属（SSOT vs `studio/`），决定关闭重复工单、补充证据或打上实施标签放行。
5. **Duplicate Run Prevention（什么阻止两个 Run 做同一件事？）**
   - Orchestrator 层使用每工单独立的 `concurrency.group`（基于工单号或 `run_id`）并开启 `cancel-in-progress: true`，确保同一工单短时间多次打标只保留最新 Run。
   - Ticket 查重层由 `actions/github-script@v7` 对所有 open 工单的归一化标题/slug 进行比对；命中疑似重复项时在评论中显式列出链接并建议合并，不重复创建工单。

## Ticket Source 防重说明

`.github/ISSUE_TEMPLATE/01-term-gap.yml` 与 `02-benchmark-update.yml` 属于人工提交的 Ticket source。提交前由模板提示检索既有工单；打标后的自动化 Run 再次执行归一化标题查重，双重拦截重复建单。
