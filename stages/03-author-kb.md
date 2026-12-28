# Stage 03 — 权威知识库编写与单源同步（author-kb）

- **阶段 ID**：`author-kb`
- **执行 Worker**：`kb-author`（`workers/kb-author/worker.md`）
- **绑定评分器**：`scorers/kb-quality/scorer.md`
- **参考技能**：[skills/kb-authoring/SKILL.md](../skills/kb-authoring/SKILL.md)

## 输入

- `_sources/claims/` 中通过核验的主张卡片
- `_templates/learn-concept.md` 与 `_templates/guide-option.md`
- 既有权威文件：`learn/`、`guides/`、`reference/`、`GLOSSARY.md`、`REDIRECTS.md`

## 动作

1. **单一老家落盘**：新概念只写入 `learn/` 一个锚点，硬指标与冲突裁决只写入 `reference/`，可复制发令卡只写入 `guides/01..05`。
2. **统一元数据与双模板**：补齐 `type`、`title`、`summary`、`tags`、`domain`、`status`、`evidence`、`generated`、`sources`（OKF v0.3 `{ id, resource }`）、`qmd.metadata`（已核验文档附 `verified`）；闭合 `---` 后首行必须是一级标题 `# `。
3. **发令卡拼装页联动**：凡改动 `guides/01..05` 第 4.1 / 4.2 节，必须同步更新根目录 `发令卡拼装页.html` 的 `OPTION_META`，再运行 `python scripts/sync_picker.py`。
4. **术语别名核对**：如新增术语或英文别名，同步更新 `studio/config/term-aliases.json`（与 `GLOSSARY.md` 保持一致）。

## 输出

- 变更后的 `learn/`、`guides/`、`reference/`、`GLOSSARY.md`
- 与 `guides/01..05` 完全同步的 `发令卡拼装页.html`

## 通过 / 失败判据

- **通过**（按上游到下游顺序全绿）：
  - `python _tools/check_secrets.py`
  - `python _tools/check_frontmatter.py --mode strict`
  - `python _tools/check_kb_links.py`（零断链且 `learn/` 概念 DAG 零环）
  - `python scripts/check_docs.py --check-manifest`（零裸美元符号、代码块语法与清单通过）
  - `python scripts/sync_picker.py --check`（`WARZONES` 与 `OPTION_META` 零漂移）
- **失败**：任一门禁退出码非 `0`、跨文件复制正文形成双份事实源、出现裸美元符号或已淘汰参数（如 `PCFSoftShadowMap` 冒充推荐）。
