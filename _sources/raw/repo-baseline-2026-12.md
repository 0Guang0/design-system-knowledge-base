---
type: source
title: 仓库基线事实快照（2026-12）
summary: "仅从本仓库既有记录汇总的只读基线快照，覆盖实验日期、工具版本、PR #11 词条补齐及 KB/DAG 核验计数。"
tags: [baseline, snapshot, provenance, 2026-12]
domain: qa
status: verified
evidence: material
generated:
  by: "repo:okf-v03-hardening"
  at: "2026-12-28T00:00:00Z"
verified:
  - by: "repo:baseline-2026-12"
    at: "2026-12-28T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
    locator: full
qmd:
  metadata:
    lang: zh-CN
    collection: sources
---

# 仓库基线事实快照（2026-12）

**原始来源**：本文件为仓库内部既有记录的只读事实汇总，仅摘录以下仓内文件与 Git 提交，不包含任何外部抓取或新测指标。

- [00-从这里开始.md](../../00-从这里开始.md)（技术实测日期、工具版本、本地备份与流水线说明）
- [studio/docs/decisions.tsv](../../studio/docs/decisions.tsv)（`kb-frontier-gaps` 等已记录决策与验证结果）
- Git 提交 `6855ea4`（`Merge pull request #11 from 0Guang0/feat/kb-opus56-astra63-gaps`）
- [reference/02-Three.js实时3D与性能规范.md](../../reference/02-Three.js实时3D与性能规范.md)（`three@0.187.0` 基线 API 声明与 `r188` 演进注记）
- [reference/03-Prompt组装公式与十大红线.md](../../reference/03-Prompt组装公式与十大红线.md)（5 阶段执行流水线与 2026-12 模型协作记录）
- [guides/00-三种交付模式极速起步.md](../../guides/00-三种交付模式极速起步.md)（三种交付模式步骤与本机实测日期）

**引用方式**：`(repo-baseline-2026-12 <section>)`，例如 `(repo-baseline-2026-12 §2)`。

---

## 1. 历史技术实测日期与工具版本

以下日期与版本号逐项摘自 [00-从这里开始.md](../../00-从这里开始.md) 及 [guides/00-三种交付模式极速起步.md](../../guides/00-三种交付模式极速起步.md)：

| 日期 | 范围 | 记录的依赖或工具版本 | 仓内说明 |
| :--- | :--- | :--- | :--- |
| `2026-12-18` | 实验 A / B / C | `three@0.187.0`、`gsap@3.15.1`、`lenis@1.3.31` | Chromium 153 无头实测与 `three@0.187.0` 源码核实（详见 `reference/02`） |
| `2026-12-19` | 实验 D / E / F / G 与拼装页 | `ffmpeg-9.0`（`ffmpeg-9.0-full_build`）、`Blender 4.5.10 LTS` | CLI 探测；`file://` 模式在 `发令卡拼装页.html` 与实验 `C1b/F/G` 中验证零报错 |

本地历史档案 `archive/`（11 份）与 `archive-v2-2026-12-19/`（15 份）均通过 `.gitignore` 排除，不纳入公开仓库。

---

## 2. 2026-12 词条补齐里程碑（提交 `6855ea4`）

摘自 [studio/docs/decisions.tsv](../../studio/docs/decisions.tsv) 的 `2026-12-24T23:44:00+08:00` / `kb-frontier-gaps` 条目与 Git 提交 `6855ea4`（PR #11）：

- **术语总量**：`GLOSSARY.md` 从 `82` 条扩展至 **`104`** 条（新增 `22` 条 Claude Opus 5.6 / GPT-6.3 Astra 前沿术语）。
- **覆盖范围**：跨 `learn/02..09`、`reference/01..03`、`guides/01..05`、`GLOSSARY.md` 同步更新，并重编 `studio/src/generated/kb-ir.json` 与 `发令卡拼装页.html`。
- **工作台交互实验室**：新增 3 个 P0 沙盒（`AutoExposureLab`、`TimeDilationViewmodelLab`、`SplitWorldDeckLab`），总计 **`11`** 个实验室，记录覆盖 `32` 个术语。
- **验收清单**：从 `25` 项扩展至 **`30`** 项。
- **技能树桌面布局**：调整为 6 列无裁切桌面视图（`1192px <= 1200px`）。
- **该条决策记录的验证结果**：`check_docs.py + sync_picker + build_kb_ir + 69 modules 0 violations + 77/77 tests + dual-viewport browser QA green (0 console errors, 0px overflow)`。

---

## 3. 本次入库核验的当前仓内计数

以下计数由本仓库现有工具与产物在 `2026-12-28` 只读读取得到（未运行外部基准测试）：

- **`_tools/check_kb_links.py`**：扫描 **`22`** 个活跃 KB Markdown 文件，断链 `0`，**`Learn concept DAG: nodes=103, edges=99, cycles=0`**。
- **`studio/src/generated/kb-ir.json`（`stats`）**：
  - `totalTerms`: `104`
  - `uniqueLearnAnchors`: `103`
  - `withSymptom`: `104`
  - `withHowToUse`: `50`
  - `withDeepDive`: `104`
  - `withReference`: `78`
  - `withPromptUsage`: `104`
  - `warzones`: `5`
- **`studio/src/packages/demo-registry/lib/registrations.ts`**：`11` 个已注册实验室组件。

---

## 4. 缺口与局限（Gaps）

- 本快照未包含 `2026-12-18` / `2026-12-19` 实验 A–G 的原始 JSON 遥测日志副本（若日后从本地备份归档，应新建独立版本化快照与新 key，不得修改本文件）。
- `three@r188`、`three-mesh-bvh`、`HyperFrames` 及外部案例（Claude Opus 5.6 / GPT-6.3 Astra）未在本仓库内执行受控 A/B 基准测试，相关主张另见 `_sources/claims/`。
- `repo-baseline-2026-12` 不记录本文件自身哈希，以避免自指循环；其外部 SHA-256 记录于引用方主张卡与 `_sources/ledgers/relation-ledger.json`。

## 5. 禁止进入产物的敏感内容（Keep out）

- 无。本快照仅引用已提交至仓库的公开文档、决策记录与工具输出；扫描规则见 `_meta/keep-out.txt`。
