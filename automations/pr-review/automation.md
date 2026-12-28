---
id: pr-review
kind: automation
task: pr-verify-and-cold-review
enabled: true
executionMode: hybrid-ci-plus-manual-agent
orchestrator: github-actions
workflow: .github/workflows/verify.yml
runner: runners/ci-linux.yaml
optionalRunner: runners/browser-qa.yaml
worker: workers/cold-reviewer/worker.md
stage: stages/05-cold-review.md
note: CI（verify.yml）仅自动执行确定性检查；冷启动 LLM 审查由维护者按需手动触发只读 Agent，不在 CI 中调用外部付费密钥。
scorers:
  - scorers/kb-quality/scorer.md
  - scorers/studio-depth/scorer.md
  - scorers/prompt-conflict/scorer.md
triggers:
  - type: pull-request
    events: [opened, synchronize, reopened]
  - type: push
    branches: [main]
  - type: manual
    event: workflow_dispatch
retryCap: 2
throttle:
  mode: concurrency-cancel
  note: 同一分支/PR 的新提交立即取消旧的在途 Run
concurrency:
  group: verify-per-ref
  cancelInProgress: true
services:
  ticketTracker: github-issues
  ticketSource: none
  gitHost: github
  orchestrator: github-actions
  observabilityPlatform: none
secrets: []
permissions:
  contents: read
---

# pr-review — PR 确定性门禁与冷启动审查自动化任务

## 设计目标

在每个 PR 开启或更新时，先用确定性检查拦截结构、链接、密钥与构建问题，再按冷启动 Rubric 执行只读审查，防止作者上下文污染评审判断。

## 三道刹车位

1. **Automated checks**：由 `.github/workflows/verify.yml` 在 `runners/ci-linux.yaml` 执行全量 9 步门禁；涉及 `studio/release/设计系统工作台.html` 或 UI 改动时按需追加 `runners/browser-qa.yaml`。
2. **Automated review**：由只读 `workers/cold-reviewer/worker.md` 对照 diff、关联工单与三份 Scorer Rubric（`kb-quality`、`studio-depth`、`prompt-conflict`）独立评审，绝不推送提交。
3. **Human review**：人工门禁 2（`pr-merge-approval`）拥有唯一合并权。

## 五个核心任务问题（software-factory 契约）

1. **Trigger（是什么触发它？）**
   - Git host（GitHub）上的 `pull_request`（开启、更新提交、重开）事件。
   - `main` 分支的 `push` 事件，或 Orchestrator 上的 `workflow_dispatch`。
2. **Work & Services（它做什么，读写哪些服务？）**
   - 读取 Git host 的 PR diff、目标分支与关联工单描述。
   - 在 `runners/ci-linux.yaml` 运行 `verify.yml` 全部确定性校验：`check_docs.py --check-manifest`、`sync_picker.py --check`、`check_secrets.py`、`check_frontmatter.py --mode strict`、`gen_index.py --check`、`check_kb_links.py`、`check_ofs.py`、`build_kb_ir.py --check`，以及 `studio/` 下的 `lint:boundaries`、`typecheck`、`test`、`vite build`。
   - 冷启动审查仅拥有 `contents: read` 权限，输出评审意见与 Scorer 得分报告；不改写代码、不合并 PR。
3. **Next Trigger（它接下来触发什么？）**
   - 全部通过时等待人类合并；合并至 `main` 后可进入 `stages/06-refresh-wiki-and-qmd.md` 或抽样进入 `automations/retro-sample/automation.md`。
   - 失败或审查打回时结束当前 Run，作者修复并推送新提交触发新一轮 Run。
   - **重试上限（retryCap = 2）**：同一 PR 连续 2 次自动修复/复审仍未过闸时停止自动循环，标记需人工接管并结束。
4. **Human Re-entry（人工在哪里重新介入？）**
   - **人工门禁 2（`pr-merge-approval`）**：人类核验 CI 状态与冷审查发现后执行合并；或在超过 `retryCap: 2` 后接管设计/范围决策。
5. **Duplicate Run Prevention（什么阻止两个 Run 做同一件事？）**
   - `.github/workflows/verify.yml` 配置 `concurrency.group`（workflow + ref）与 `cancel-in-progress: true`；同一 PR 连续推送会立即取消前序过时 Run。
   - 冷审查以当前 PR head commit SHA 为幂等边界，同一 SHA 不重复写入评审结论。
