# 设计系统统一元数据契约（Schema）

本文件定义本仓库跨 `openwiki`（OKF）、`knowledge-base-management`、`icm-architect` 与 `qmd` 共享的 YAML Frontmatter 与目录写入契约。

## 1. 统一 YAML Frontmatter 字段

```yaml
---
type: concept              # concept | reference | guide | source | claim | index | note
title: 留白与垂直节律        # 人类可读标题，与正文首个 # 标题对齐
summary: 用间距节律区分层级与可读性的一句话摘要。
tags: [whitespace, layout] # 稳定英文 kebab-case 标签，供检索与聚类
domain: visual             # 10 域之一：visual|3d|motion|perf|web|world|film|deck|game|qa
status: draft              # draft | verified | external-inference | not-checked | needs-human | archived
last_verified: 2026-12-28  # YYYY-MM-DD；未核验填 null
evidence: empirical        # empirical | external-inference | rule | synthesis | material
sources:
  - key: example-src       # 对应 _meta/sources.txt 中的键
    locator: p.12          # 页码、时间戳或章节号
qmd:
  metadata:
    lang: zh-CN            # zh-CN | en
    collection: kb         # kb | openwiki | sources | templates
---
```

兼容说明：`openwiki` 页面由工具自动写入 `generated`/`verified`/Claim 侧车字段，作者只填 `type`、`title`、`summary`（或 OKF 别名 `description`）、`tags`。

## 2. 命名规则

- **有序文档**：`learn/`、`guides/`、`reference/` 使用两位数字前缀 + 中文主题名（如 `01-视觉排版与色彩秩序.md`）。
- **稳定标识符与模板产出**：锚点 ID（`<a id="slug"></a>`）、术语 ID、来源键（`sources.txt`）、方法卡 ID 与 `_sources/`、`openwiki/` 下的概念/来源/主张文件名统一使用小写 `kebab-case`。
- **JSON Schema**：统一置于 `_meta/schemas/<name>.schema.json`，声明 Draft 2020-12。

## 3. 五平面写入归属

| 平面 | 路径 | 写入方 | 规则 |
| :--- | :--- | :--- | :--- |
| 原始素材 | `_sources/raw/` | 人工入库 | **只读不可变**；禁止 Agent 改写或删除原文 |
| 工厂编排 | `factory.yaml` / OFS stages | 工厂维护者 / 编排器 | 只读 `_sources/`，产物先经 gate 校验 |
| 单一事实源（SSOT） | `learn/`、`guides/`、`reference/`、`GLOSSARY.md` | 人工审定或受控 PR | 一事实一老家；禁止跨文件复制正文 |
| 工作台与发布 | `studio/`（含 `kb-ir.json`） | 编译器与前端流水线 | `kb-ir.json` 由 `build_kb_ir.py` 派生，禁手改 |
| 记忆与检索 | `openwiki/`、`.qmd/` | OpenWiki / qmd 工具 | 侧车、Claims 与缓存由工具托管，不回写 SSOT |

## 4. 正文硬约束

- **零裸美元符号**：活跃 Markdown 全文严禁出现字面量美元符号（ASCII `0x24`），防止被解析为数学公式并触发 `check_docs.py` 失败。需要表达时用“美元符号”或 `USD` 代替。
- **首标题规则**：Frontmatter 闭合 `---` 之后，正文第一个标题必须是一级标题 `# `。
- **敏感信息隔离**：真实 API Key、Token、私钥及保密原文一律不得入库，泄露扫描规则见 `_meta/keep-out.txt`。

## 5. 与校验及编译脚本的交互

- `scripts/check_docs.py`：扫描全部活跃 `.md` 的链接、锚点、代码块与裸美元符号，当前**不剥离** YAML Frontmatter。因此 Frontmatter 内禁止出现裸美元符号和失效 Markdown 链接。
- `studio/scripts/build_kb_ir.py`：解析 `GLOSSARY.md`、`learn/`、`reference/` 与 `guides/`（复用 `scripts/sync_picker.py`），按 `## ` / `### <a id="..."></a>` 提取词条并仅剥离段落末尾 `---` 分隔线。为现有 SSOT 文件补 Frontmatter 后，须重跑 `python scripts/check_docs.py --check-manifest` 与 `python studio/scripts/build_kb_ir.py --check` 验证零回归。
- `_meta/schemas/*.schema.json`：约束 `kb-ir.json`、`methods.json`、`unit-dependency-map.json` 与 `factory.yaml` 的边界结构。
