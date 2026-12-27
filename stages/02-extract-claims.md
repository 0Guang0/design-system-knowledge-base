# Stage 02 — 原料登记与主张提炼（extract-claims）

- **阶段 ID**：`extract-claims`
- **执行 Worker**：`kb-author`（`workers/kb-author/worker.md`）
- **前置条件**：已通过人工门禁 `scope-approval`

## 输入

- `scoped-task-brief`
- `_sources/CONTEXT.md` 与 `_meta/schema.md`
- `_templates/source-note.md`、`_templates/claim-card.md`、`_templates/method-card.json`

## 动作

1. **原件只读落盘**：新外部原料写入 `_sources/raw/<kebab-case>.md`，计算 SHA-256 并在 `_meta/sources.txt` 登记来源键（严禁改写已有已登记原件）。
2. **主张卡片提炼**：在 `_sources/claims/` 创建或更新主张卡片，每条断言绑定来源键、定位符与 4 态证据标签（未本机复测的一律标 `external-inference` 或 `not-checked`）。
3. **方法与关系登记**：如涉及可复用流程或依赖变化，按 `_meta/schemas/methods.schema.json` 校验 `_sources/methods/methods.json`，并同步 `_sources/ledgers/relation-ledger.json`。
4. **重生成目录索引**：运行 `python _tools/gen_index.py _sources/raw _sources/claims`，禁止手改 `_index.md`。

## 输出

- 已登记的 `_sources/raw/*` 与 `_meta/sources.txt` 条目
- 带合法 YAML frontmatter 与证据状态的主张卡片（`_sources/claims/*`）
- 确定性生成的 `_sources/raw/_index.md` 与 `_sources/claims/_index.md`

## 通过 / 失败判据

- **通过**：
  - `python _tools/gen_index.py _sources/raw _sources/claims --check` 退出码 `0`
  - `python _tools/check_secrets.py` 退出码 `0`
  - `_sources/methods/methods.json`（若修改）通过 `_meta/schemas/methods.schema.json` 校验
  - 新增 Markdown 零裸美元符号、零断链
- **失败**：原地篡改已有 `_sources/raw/` 原件、手改 `_index.md`、把未测断言标为 `verified`、或漏登 `_meta/sources.txt`。
