# 设计系统统一元数据契约（Schema）

本文件定义本仓库跨 `openwiki`（OKF v0.3）、`knowledge-base-management`、`icm-architect` 与 `qmd` 共享的 YAML Frontmatter 与目录写入契约。

## 1. 统一 YAML Frontmatter 字段（对齐 OKF v0.3）

```yaml
---
type: concept                 # concept | learn | guide | reference | glossary | redirect | source | claim | index | note | Attested Computation
title: 留白与垂直节律           # 人类可读标题，与正文首个 # 标题对齐
summary: 用间距节律区分层级与可读性的一句话摘要。 # KB 现行摘要字段；OKF v0.3 标准别名 description 在 openwiki/ 与校验器中等效支持
tags: [whitespace, layout]    # 稳定英文 kebab-case 标签，供检索与聚类
domain: visual                # 10 域之一：visual|3d|motion|perf|web|world|film|deck|game|qa（跨领域填 cross）
status: draft                 # draft | verified | external-inference | not-checked | needs-human | archived
evidence: empirical           # empirical | external-inference | rule | synthesis | material | mixed
generated:
  by: "repo:kb-migration-2026-12" # 生成/最近实质修改的执行者（agent:* / repo:* / human:*）
  at: "2026-12-29T00:00:00Z"      # RFC 3339 UTC 时间戳
verified:                         # 可选；仅在完成独立核验时填写，未核验/推断/待确认文档省略此字段
  - by: "repo:baseline-2026-12"
    at: "2026-12-29T00:00:00Z"
stale_after: "2027-03-28T00:00:00Z" # 可选；绝对复核日期（RFC 3339 UTC）
superseded_by: /learn/new.md        # 可选；status: deprecated/archived 时指向后继 bundle-root 路径
sources:
  - id: repo-baseline-2026-12       # 稳定小写 kebab-case ID（可对应 _meta/sources.txt）
    resource: /_sources/raw/repo-baseline-2026-12.md # 前导 / = 仓库根路径；无前导 / = 文件相对路径；禁越出仓库根
    locator: full                   # 可选；页码、时间戳或章节号
qmd:
  metadata:
    lang: zh-CN               # zh-CN | en
    collection: kb            # kb | openwiki | sources | templates
---
```

核心 OKF v0.3 规则：

- **单一 `sources` 形状**：知识库、`_sources/raw/`、`_sources/claims/`、`_sources/computations/` 与 `_sources/methods/methods.json`（`design-system/methods-v2`）统一使用 `{ id, resource }`（方法卡额外包含 `locator` 与 `quote`），废除裸路径字符串、`key:` 与 `sourceIds:` 混用。
- **路径解析与越界禁令**：前导 `/` 表示仓库 bundle 根目录（如 `/_sources/raw/repo-baseline-2026-12.md`），无前导 `/` 表示相对当前文件目录；严禁任何 `..` 越出仓库根。
- **信任层级与时间戳铁律**：仅当 `verified[].at >= generated.at` 时才计入有效核验；任何文档若直接引用 `status` 为 `not-checked`、`external-inference`、`needs-human` 或 `draft` 的本地 `sources[].resource`，**禁止**整篇声明 `status: verified`。
- **YAML 体积与安全**：Frontmatter 须 `<= 16 KiB`，且禁止使用 YAML 锚点/别名（`&` / `*`）。
- **索引与变更日志**：
  - 根入口 `00-从这里开始.md` 声明 `okf_version: "0.3"`；工具生成的 `_index.md` 保持无 Frontmatter。
  - PR 级演进历史以追加写入的 `studio/docs/decisions.tsv` 作为等效账本，**不**在根目录再建手工双轨 `log.md`。
- **`openwiki/` 边界**：OpenWiki 页面使用 `type`、`title`、`description`、`tags`，由工具托管侧车文件，严禁手造 `.claims`/`.run.json`/`.last-update.json`。

## 2. 命名规则

- **有序文档**：`learn/`、`guides/`、`reference/` 使用两位数字前缀 + 中文主题名（如 `01-视觉排版与色彩秩序.md`）。
- **稳定标识符与模板产出**：锚点 ID（`<a id="slug"></a>`）、术语 ID、来源键（`sources.txt`）、方法卡 ID 与 `_sources/`、`openwiki/` 下的概念/来源/主张/计算文件名统一使用小写 `kebab-case`。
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

- **零裸美元符号**：活跃 Markdown 全文（含 Frontmatter）严禁出现字面量美元符号（ASCII `0x24`），防止被解析为数学公式并触发 `check_docs.py` 失败。需要表达时用“美元符号”或 `USD` 代替。
- **表格 Wikilink 管道符铁律**：Markdown 表格内如使用 wikilink 别名，严禁转义管道符（用 `[[Target|Alias]]`，禁用 `[[Target\|Alias]]`）。
- **首标题规则**：Frontmatter 闭合 `---` 之后，正文第一个非空行必须是一级标题 `# `。
- **敏感信息隔离**：真实 API Key、Token、私钥及保密原文一律不得入库，泄露扫描规则见 `_meta/keep-out.txt`。

## 5. 与校验及编译脚本的交互

- `scripts/check_docs.py`：在链接、锚点与标题提取阶段**会剥离** YAML Frontmatter（`strip_frontmatter()`），但裸美元符号检查仍覆盖全文（含 Frontmatter），因此 Frontmatter 内禁止出现裸美元符号。
- `_tools/check_frontmatter.py`：解析嵌套 YAML（拒绝 `&`/`*` 锚点并限制 `<= 16 KiB`），校必填键、枚举值、OKF v0.3 `{ id, resource }` 存在性与越界、`verified[].at >= generated.at`、`stale_after`、跨文件证据传播以及表格 wikilink 管道符铁律；覆盖 22 个活跃 KB 文档、`_sources/raw/`、`_sources/claims/` 与 `_sources/computations/`。
- `studio/scripts/build_kb_ir.py`：剥离 Frontmatter 提取正文并单源编译 `studio/src/generated/kb-ir.json` 与 `_sources/ledgers/unit-dependency-map.json`，同时将规范化后的 `docMeta`（`status`、`evidence`、`sources`、`generated`、`verified`、`staleAfter`、`supersededBy`）透传进 `kb-ir.json`，供 `studio/src/packages/kb-catalog/` 暴露只读溯源查询。
- `_meta/schemas/*.schema.json`：约束 `kb-ir.json`、`methods.json`、`unit-dependency-map.json` 与 `factory.yaml`（仓库本地轻量超集）的边界结构。
