---
name: kb-authoring
description: 编写或修改设计系统权威知识库（learn/、guides/、reference/、GLOSSARY.md）与发令卡拼装页的仓库级技能规范。
---

# kb-authoring — 权威知识库编写与同步技能

本技能约束 `kb-author` 与相关评审者在 SSOT 平面内落盘内容时的格式、元数据与单源同步步骤。

## 1. 统一 YAML Frontmatter 契约

所有 `00-从这里开始.md`、`README.md`、`GLOSSARY.md`、`REDIRECTS.md`、`learn/*.md`、`guides/*.md`、`reference/*.md` 必须包含以下必填字段（参见 `_meta/schema.md` 与 `_tools/check_frontmatter.py`）：

- `type`、`title`、`summary`（或 OKF 别名 `description`）、`tags`、`domain`、`status`、`evidence`、`generated`（`{ by, at }`）、`sources`（OKF v0.3 `{ id, resource }`）、`qmd.metadata`
- 仅独立核验完成的文档可填写 `verified: [{ by, at }]`（须满足 `at >= generated.at`）；引用 `not-checked` / `external-inference` / `needs-human` 主张的文档不得整篇标为 `status: verified`。
- 易过期技术规范与断言填写 `stale_after`（RFC 3339 UTC）。
- Frontmatter 闭合 `---` 后的第一行非空正文必须是一级标题 `# `。
- 证据状态只使用 4 个枚举：`verified`、`external-inference`、`not-checked`、`needs-human`；`evidence` 字段支持 `empirical`、`external-inference`、`rule`、`synthesis`、`material`、`mixed`。

## 2. 双模板落盘规则

- **概念词条**：复制 `_templates/learn-concept.md`，写入 `learn/0X-*.md`，保留 `<a id="slug"></a>` 锚点、“不加它会怎么丑 / 怎么坏 → 日常比喻 → 怎么用 → 可折叠底层原理 → Reference / Guide 链接”结构。
- **发令卡选项**：复制 `_templates/guide-option.md`，写入 `guides/01..05` 的 `### 4.2` 互斥单选区；严禁使用空泛形容词，必须给出可测参数或明确禁令。
- **单一老家**：每条规范只在一处写透，其余文件仅使用相对 Markdown 链接引用，避免双份漂移。

## 3. 零裸美元符号硬规则

活跃 Markdown 正文、frontmatter 与发令卡代码块中**严禁出现字面量美元符号（ASCII 0x24）**，防止 Math/LaTeX 定界误解析并导致 `scripts/check_docs.py` 报错。需要表达货币或字符时使用“美元符号”或 `USD`。

## 4. `OPTION_META` 与 `sync_picker.py` 联动

凡修改 `guides/01..05` 第 4.1 基准行或第 4.2 互斥选项：

1. 在根目录 `发令卡拼装页.html` 的 `OPTION_META` 对象中同步增删改对应键名（`sum` / `tag` / `spec`）。
2. 如新增术语或英文别名，同步更新 `studio/config/term-aliases.json`。
3. 检查是否与既有选项冲突，必要时更新 `reference/03-Prompt组装公式与十大红线.md` 冲突裁决表。
4. 按顺序运行以下校验命令直到全部退出码 `0`：
   - `python scripts/sync_picker.py`
   - `python scripts/sync_picker.py --check`
   - `python _tools/check_secrets.py`
   - `python _tools/check_frontmatter.py --mode strict`
   - `python _tools/check_kb_links.py`
   - `python scripts/check_docs.py --check-manifest`
