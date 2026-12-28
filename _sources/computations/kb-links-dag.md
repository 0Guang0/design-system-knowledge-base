---
type: Attested Computation
title: 知识库内部链接与 Learn DAG 无环性校验计算
summary: "记录 _tools/check_kb_links.py 验证 22 个活跃 KB 文件零断链与 Learn 概念前置图无环的可复现契约。"
tags: [attested-computation, dag, links, validation]
domain: qa
status: verified
evidence: rule
generated:
  by: "repo:okf-v03-hardening"
  at: "2026-12-29T00:00:00Z"
verified:
  - by: "tool:check_kb_links.py"
    at: "2026-12-29T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
    locator: §3
computation: /_tools/check_kb_links.py
executor:
  kind: cli
  resource: /_tools/check_kb_links.py
  command: "python _tools/check_kb_links.py"
attester:
  kind: deterministic-exit-code
  resource: /.github/workflows/verify.yml
  expectExitCode: 0
inputs:
  - /00-从这里开始.md
  - /README.md
  - /GLOSSARY.md
  - /REDIRECTS.md
  - /learn/
  - /guides/
  - /reference/
outputs: []
qmd:
  metadata:
    lang: zh-CN
    collection: sources
---

# 知识库内部链接与 Learn DAG 无环性校验计算

本条目遵循 OKF v0.3 `Attested Computation` 模式，记录零依赖图无环性与内部链接检查契约。

- **可复现命令**：`python _tools/check_kb_links.py`
- **检查不变量**：活跃 KB Markdown 零内部断链，`learn/` 概念前置 DAG 零环（当前基线 `103` 节点、`99` 边）。
- **判定器**：`.github/workflows/verify.yml` 退出码 `0`
