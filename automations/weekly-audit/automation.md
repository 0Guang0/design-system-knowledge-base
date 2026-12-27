---
id: weekly-audit
kind: automation
task: scheduled-kb-audit
enabled: true
orchestrator: github-actions
workflow: .github/workflows/weekly-audit.yml
runner: runners/ci-linux.yaml
worker: workers/foreman/worker.md
triggers:
  - type: schedule
    cron: "0 2 * * 1"
    timezone: UTC
    description: 每周一 02:00 UTC 执行全仓确定性体检
  - type: manual
    event: workflow_dispatch
retryCap: 1
throttle:
  mode: cron-weekly
  note: 每周一次低频巡检，先靠确定性门禁积累信任再决定是否提频
concurrency:
  group: weekly-audit
  cancelInProgress: true
dedupeMarker: "[weekly-audit]"
services:
  ticketTracker: github-issues
  ticketSource: weekly-audit-cron
  gitHost: github
  orchestrator: github-actions
  observabilityPlatform: none
secrets: []
permissions:
  contents: read
  issues: write
---

# weekly-audit — 每周全仓确定性体检自动化任务

## 设计目标

每周一 02:00 UTC 对权威知识库、`_sources/`、OFS 规范与 KB-IR 一致性执行一次全量确定性体检，并把发现汇总到唯一的 open `[weekly-audit]` 工单中，避免定时巡检制造工单风暴。

## 五个核心任务问题（software-factory 契约）

1. **Trigger（是什么触发它？）**
   - Orchestrator（GitHub Actions）定时时钟：`0 2 * * 1`（每周一 02:00 UTC）。
   - 或人工在 Orchestrator 上触发 `workflow_dispatch`。
2. **Work & Services（它做什么，读写哪些服务？）**
   - 在一次性 Runner（`runners/ci-linux.yaml`）上只读检出仓库，依次执行全部确定性脚本（单项 `continue-on-error: true` 以收集完整报告）：
     - `python scripts/check_docs.py --check-manifest`
     - `python scripts/sync_picker.py --check`
     - `python _tools/check_secrets.py`
     - `python _tools/check_frontmatter.py --mode strict`
     - `python _tools/gen_index.py _sources/raw _sources/claims --check`
     - `python _tools/check_kb_links.py`
     - `python _tools/check_ofs.py`
     - `python _tools/vault_health_check.py --dir .`
     - `python studio/scripts/build_kb_ir.py --check`
   - 汇总各检查退出码为 Markdown 报告，读写 Ticket tracker（GitHub Issues）；若有任意检查失败，最后将 Run 置为失败状态。
3. **Next Trigger（它接下来触发什么？）**
   - Run 结束时不自动开分支或自动提 PR。
   - 若发现异常，人类审阅 `[weekly-audit]` 工单评论，拆分为独立修复工单并打上 `intake:triage` / `kb:ready` / `studio:ready` 触发实施。
4. **Human Re-entry（人工在哪里重新介入？）**
   - 人类每周查阅唯一的 open `[weekly-audit]` 工单，判断告警属于真实回归、外链失效还是证据状态过期，决定关闭或派单修复。
5. **Duplicate Run Prevention（什么阻止两个 Run 做同一件事？）**
   - Orchestrator 层设置全局单槽位 `concurrency.group: weekly-audit` 与 `cancel-in-progress: true`，同一时刻最多只有一个巡检 Run 在执行。

## Ticket Source 防重说明

`weekly-audit` 同时作为本仓库的定时 Ticket source。每次运行通过 `actions/github-script@v7` 检索标题包含 `[weekly-audit]` 的 open 工单：

- **已存在 open 工单**：只在其下追加最新巡检报告评论，绝不新建第二张工单。
- **不存在 open 工单**：仅在无活跃巡检单时创建一张标题带 `[weekly-audit]` 的新工单。
