# Stage 06 — 工程记忆与检索索引刷新（refresh-wiki-and-qmd）

- **阶段 ID**：`refresh-wiki-and-qmd`
- **执行 Worker**：`foreman`（`workers/foreman/worker.md`）
- **前置条件**：PR 已通过 `pr-merge-approval` 并合并至主分支

## 输入

- 已合并 PR 列表与变更路径摘要
- `.openwiki.json`、`.openwikiignore`、`.qmd.yml`
- 周度审计结果（`.github/workflows/weekly-audit.yml`）

## 动作

1. **判断记忆影响面**：仅当变更触及 `studio/`、`scripts/`、`_tools/`、`.github/` 或 OFS 规约时，更新对应的 `openwiki/` 工程记忆页面（绝不把 `learn/`、`guides/`、`reference/` 知识正文搬进 `openwiki/`）。
2. **刷新本地检索索引**（本机可执行环境）：按 `.qmd.yml` 声明执行 `qmd update` 与 `qmd embed`；确认 `.qmd/` 目录仍被 `.gitignore` 排除，不提交缓存文件。
3. **记录关键决策**：若 PR 涉及架构、契约或里程碑切换，在 `studio/docs/decisions.tsv` 末尾追加一行制表符记录（严禁修改或删除历史行）。
4. **复核周度审计单**：如 `.github/workflows/weekly-audit.yml` 报告异常，复用唯一的 open `[weekly-audit]` Issue 追加汇总，不重复开单。

## 输出

- 与最新主分支代码一致的 `openwiki/`（仅含 OKF frontmatter 与真实 `repo://` 行号引用）
- 已刷新的本地 `.qmd/` 索引（不入库）
- 必要的 `studio/docs/decisions.tsv` 追加行

## 通过 / 失败判据

- **通过**：`openwiki/` 页面通过 `yaml.safe_load` 校验、零裸美元符号、所有 `repo://` 路径真实存在；`python _tools/check_ofs.py` 与 `python _tools/check_secrets.py` 退出码 `0`。
- **失败**：手改 OpenWiki 托管的 `.claims` / `.run.json` / `.last-update.json`、将 `.qmd/` 误提交入库、或篡改 `studio/docs/decisions.tsv` 既有记录。
