---
id: retro-sample
kind: automation
task: retro-prompt-and-scorer-calibration
enabled: false
status: spec-only
orchestrator: github-actions
workflow: null
runner: runners/ci-linux.yaml
worker: workers/foreman/worker.md
scorers:
  - scorers/kb-quality/scorer.md
  - scorers/studio-depth/scorer.md
  - scorers/prompt-conflict/scorer.md
benchmarks:
  - benchmarks/kb-evolution/suite.yaml
triggers:
  - type: pull-request-merged
    branch: main
    sampleModulo: 10
    description: 每合并 10 个 PR 抽样 1 次（1-in-10），控制回顾成本与噪声
  - type: manual
    event: workflow_dispatch
retryCap: 1
throttle:
  mode: sample-1-in-10
  sampleRate: 0.1
  note: 低频起步策略；在 verify.yml 与周检稳定运行前保持 spec-only，不启用自动写入
concurrency:
  group: retro-sample
  cancelInProgress: false
services:
  ticketTracker: github-issues
  ticketSource: none
  gitHost: github
  orchestrator: github-actions
  observabilityPlatform: none
secrets: []
permissions:
  contents: read
  pullRequests: read
---

# retro-sample — 1-in-10 合并 PR 回顾与规则校准任务

## 设计目标

遵循 `software-factory` 的“从慢开始（Start slow）”原则，对每 10 个已合并 PR 抽样 1 次，回顾人类审查意见、返工原因与门禁漏检项，提出针对 `stages/`、`workers/` 或 `scorers/` 的最小改进建议 PR。本任务当前为 `status: spec-only`（无自动写权限工作流）。

## 五个核心任务问题（software-factory 契约）

1. **Trigger（是什么触发它？）**
   - `main` 分支每完成第 10 个已合并 PR（`pr_number % 10 == 0` 抽样触发），或人工 `workflow_dispatch`。
2. **Work & Services（它做什么，读写哪些服务？）**
   - 读取 Git host 中近 10 个已合并 PR 的审查评论、返工 commit 与 `studio/docs/decisions.tsv` 新增记录。
   - 读取现行 `scorers/*/scorer.md`、`stages/` 与 `benchmarks/kb-evolution/suite.yaml`，对照人类曾拦截但自动审查漏检的缺陷。
   - 若发现可结构化编码的重复教训（Encode Lessons in Structure），生成草案并在获准后向 Git host 提交一个仅修改 prompt / scorer / benchmark 的建议 PR；不修改 SSOT 正文或 `studio/` 业务代码。
3. **Next Trigger（它接下来触发什么？）**
   - 建议 PR 提交后自然触发 `automations/pr-review/automation.md`（`.github/workflows/verify.yml`）验证 YAML、密钥与文档链接。
   - 不会触发自动合并；当前 Run 在发出建议或记录“无须调整”后立即结束。
4. **Human Re-entry（人工在哪里重新介入？）**
   - **强制人工合并**：人类必须审阅每条 prompt/scorer 修改建议是否真能提升信噪比、是否会引入新冲突，并结合 `benchmarks/kb-evolution/suite.yaml` 回归结果决定是否合并或直接关闭 PR。
5. **Duplicate Run Prevention（什么阻止两个 Run 做同一件事？）**
   - 以全局单槽位 `concurrency.group: retro-sample`（`cancelInProgress: false`）串行执行，避免两个回顾 Run 同时打开重叠校准 PR。
   - 按抽样窗口标记（如 `retro-window: <start-pr>-<end-pr>`）校验 Git host 是否已存在对应 open/merged PR；已存在则跳过。

## 启用前前置条件

1. `.github/workflows/kb-intake.yml` 与 `.github/workflows/weekly-audit.yml` 在 `main` 稳定运行至少 4 周。
2. `benchmarks/kb-evolution/suite.yaml` 至少完成一次人工校准基线记录。
3. 需单独 PR 经人类批准后，才可创建对应工作流并把 `enabled` 切换为 `true`。
