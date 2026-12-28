---
type: Attested Computation
title: KB-IR 与单元依赖图确定性编译计算
summary: "记录 studio/scripts/build_kb_ir.py 从 SSOT Markdown 单源确定性编译 kb-ir.json 与 unit-dependency-map.json 的可复现契约。"
tags: [attested-computation, kb-ir, deterministic, single-source]
domain: qa
status: verified
evidence: rule
generated:
  by: "repo:okf-v03-hardening"
  at: "2026-12-29T00:00:00Z"
verified:
  - by: "tool:build_kb_ir.py"
    at: "2026-12-29T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
    locator: §3
computation: /studio/scripts/build_kb_ir.py
executor:
  kind: cli
  resource: /studio/scripts/build_kb_ir.py
  command: "python studio/scripts/build_kb_ir.py --check"
attester:
  kind: deterministic-exit-code
  resource: /.github/workflows/verify.yml
  expectExitCode: 0
inputs:
  - /GLOSSARY.md
  - /learn/
  - /guides/
  - /reference/
  - /studio/config/domains.json
  - /studio/config/term-aliases.json
outputs:
  - /studio/src/generated/kb-ir.json
  - /_sources/ledgers/unit-dependency-map.json
qmd:
  metadata:
    lang: zh-CN
    collection: sources
---

# KB-IR 与单元依赖图确定性编译计算

本条目遵循 OKF v0.3 `Attested Computation` 模式，只声明确定性编译与校验契约（不包含签名私钥或运行时回执）。

- **可复现命令**：`python studio/scripts/build_kb_ir.py --check`
- **输入边界**：`GLOSSARY.md`、`learn/`、`guides/`、`reference/`、`studio/config/domains.json`、`studio/config/term-aliases.json`
- **输出产物**：`studio/src/generated/kb-ir.json`（含 `contentHash` 与 `docMeta`）及 `_sources/ledgers/unit-dependency-map.json`（含逐文件 SHA-256）
- **判定器**：`.github/workflows/verify.yml` 退出码 `0`
