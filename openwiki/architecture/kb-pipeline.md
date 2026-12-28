---
type: architecture
title: 知识库流水线与门禁脚本体系
description: 梳理 scripts/sync_picker.py、scripts/check_docs.py 分区白名单与 manifest 校验、_tools/*.py 零依赖门禁脚本以及统一 YAML Frontmatter 契约。
tags: [pipeline, scripts, frontmatter, validation, gates]
---

# 知识库流水线与门禁脚本体系

知识库与工厂门禁全部采用 Python 3.10+ 零第三方依赖脚本实现，确保在无额外包安装的环境下即可在本地与 CI 运行一致校验。

## 单源同步：`scripts/sync_picker.py`

`sync_picker.py` 是 `guides/01..05` 第 `4.1`/`4.2` 节到离线单文件 `发令卡拼装页.html` 的单源同步器与漂移检查器（`repo://scripts/sync_picker.py#L1-L25`、`repo://scripts/sync_picker.py#L40-L107`）：

- **Frontmatter 剥离复用**：`strip_frontmatter()` 移除可选 UTF-8 BOM 与开头的 YAML Frontmatter 块，同时被 `studio/scripts/build_kb_ir.py` 直接导入复用（`repo://scripts/sync_picker.py#L40-L43`、`repo://studio/scripts/build_kb_ir.py#L114-L116`）。
- **组 ID 与选项契约**：`GROUP_ID_MAP` 稳定映射 8 类单选分组标签（`repo://scripts/sync_picker.py#L25-L34`）；`check_sync()` 校验 `发令卡拼装页.html` 中的 `const WARZONES = ...;` 片段与指南解析结果一致，并断言每个指南选项标题都在 `OPTION_META` 中有登记（`repo://scripts/sync_picker.py#L126-L169`）。
- **调用方式**：`python scripts/sync_picker.py` 执行幂等写入；`python scripts/sync_picker.py --check` 只读断言零漂移。

## 综合体检：`scripts/check_docs.py`

`check_docs.py` 采用分区白名单机制限定活跃知识库范围，不会把 `studio/`、`openwiki/` 或 `_sources/` 当作知识库正文误检：

- **分区白名单（`is_active_md`）**：仅纳入根目录 `00-从这里开始.md`、`README.md`、`GLOSSARY.md`、`REDIRECTS.md` 及 `learn/`、`guides/`、`reference/` 子目录（`repo://scripts/check_docs.py#L80-L81`、`repo://scripts/check_docs.py#L102-L106`）。
- **链接与锚点**：剥离 Frontmatter 后提取 HTML `<a id="...">` 与标题 slug，检查所有内部链接、重复锚点以及从 `00-从这里开始.md` 的可达性（`repo://scripts/check_docs.py#L152-L188`、`repo://scripts/check_docs.py#L420`）。
- **裸美元符号检测**：扫描原始文本（含 Frontmatter）中出现的任何字面量美元符号（`repo://scripts/check_docs.py#L190-L194`）。
- **重定向与 Manifest 校验**：核对 V1/V2 历史路径覆盖并校验 `REDIRECTS.md` 目标列真实存在（`repo://scripts/check_docs.py#L196-L238`）；默认只读 `--check-manifest` 对比 `scripts/url-manifest.txt`，移除条目必须能在 `REDIRECTS.md` 找到重定向登记，新增条目须显式执行 `--update-manifest`（`repo://scripts/check_docs.py#L139-L148`、`repo://scripts/check_docs.py#L240-L273`）。
- **代码示例检查与同步联动**：调用 `node --check` 校验 JS 代码块、检查 CSS 括号平衡与可选 Three.js 导出校验，并直接复用 `sync_picker.check_sync()` 完成单源联动检查（`repo://scripts/check_docs.py#L275-L300`、`repo://scripts/check_docs.py#L422-L429`）。

## 工厂与安全门禁（`_tools/*.py`）

| 脚本 | 职责 | 关键行为与跳过规则 |
| :--- | :--- | :--- |
| `_tools/check_secrets.py` | 扫描明文密钥与 `_meta/keep-out.txt` 字面/正则规则 | 跳过 `.git`、`node_modules`、`archive*`、`studio/release`、`studio/dist`、`studio/src/generated` 等目录，仅输出文件、行号与规则名，绝不打印命中值（`repo://_tools/check_secrets.py#L20-L46`、`repo://_tools/check_secrets.py#L101-L185`） |
| `_tools/check_frontmatter.py` | 校验知识库 YAML Frontmatter 必填键与首行一级标题 | 检查 9 个顶层必填键 + `qmd.metadata`，并断言正文首个非空行以 `# ` 开头；支持 `--mode warn`（退出码 `0`）与 `--mode strict`（违规退出码 `1`）（`repo://_tools/check_frontmatter.py#L26-L36`、`repo://_tools/check_frontmatter.py#L148-L194`） |
| `_tools/check_kb_links.py` | 校验 KB 内部链接与 `learn/` 概念前置 DAG 无环性 | 支持 `--graph-out` 导出 JSONL 节点与边，发现断链或环时退出码 `1`（`repo://_tools/check_kb_links.py#L1-L15`） |
| `_tools/check_ofs.py` | 校验 `factory.yaml` 与 OFS 目录结构及无明文密钥 | `factory.yaml` 不存在时输出 skip 提示并退出码 `0`；存在时校验必填键、阶段可达性、`foreman` 唯一性与敏感字段（`repo://_tools/check_ofs.py#L1-L13`、`repo://_tools/check_ofs.py#L188-L200`） |
| `_tools/gen_index.py` | 从 Frontmatter 生成确定性排序的 `_index.md` | 支持 `--check` 零漂移断言，跳过 `NOT_NOTES` 中列出的索引/上下文文件（`repo://_tools/gen_index.py#L18`、`repo://_tools/gen_index.py#L54-L99`） |
| `_tools/vault_health_check.py` | 全库健康检查（断链、孤儿笔记、重名/空目录、重复哈希） | 明确排除 `studio`、`openwiki`、`stages`、`workers`、`_meta`、`_tools`、`archive*` 等非笔记目录（`repo://_tools/vault_health_check.py#L27-L44`） |

## 统一 YAML Frontmatter 契约

`_meta/schema.md` 定义 SSOT 文档与 OpenWiki 文档各自的元数据边界（`repo://_meta/schema.md#L5-L27`）：

- **SSOT 活跃知识库文档（22 篇）与 `_sources/` 文档**：遵循 OKF v0.3，包含 `type`、`title`、`summary`（或 `description`）、`tags`、`domain`、`status`、`evidence`、`generated`（`{ by, at }`）、`sources`（`[{ id, resource }]`）与嵌套 `qmd.metadata`；`status: verified` 文档必须附 `verified[].at >= generated.at` 且不得引用未核验/推断来源；正文首个非空行必须为 `# ` 标题（`repo://_tools/check_frontmatter.py#L26-L36`）。
- **OpenWiki 页面（`openwiki/`）**：作者只填写 OKF 四字段 `type`、`title`、`description`、`tags`；禁止手写 `generated`、`verified`、`sources`、`timestamp` 或任何 `.claims`/`.run.json`/`.last-update.json` 控制侧车文件（`repo://_meta/schema.md#L27`）。

## 相关页面

- 整体路由与命令顺序：[../quickstart.md](../quickstart.md)
- `studio/` 编译器与 Schema 契约：[packages-and-schemas.md](./packages-and-schemas.md)
- CI 执行清单与本地开发：[../operations/studio-development.md](../operations/studio-development.md)
