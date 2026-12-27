---
id: 03-redirect-rename
kind: benchmark-task
suite: kb-evolution
pr: 14
baseCommit: "56744a8"
targetCommit: "274737d"
branch: feat/b3-studio-wiki-qmd
scorers:
  - scorers/kb-quality/scorer.md
thresholds:
  kb-quality: 0.90
---

# 回放任务 03：文档归档重命名与 `REDIRECTS.md` 重定向闭环（PR #14）

## 历史锚点

- 起点提交：`56744a8`（Wave 2 PR #13 合并后）
- 目标提交：`274737d`（`Merge pull request #14 from 0Guang0/feat/b3-studio-wiki-qmd`，Wave 3 Slice C）
- 关联关键迁移（`git mv` 零正文篡改）：
  - `studio/docs/ARCHITECTURE.md` → `studio/docs/_archive/ARCHITECTURE.md`
  - `studio/docs/SCHEMA-AND-INTERFACES.md` → `studio/docs/_archive/SCHEMA-AND-INTERFACES.md`
  - `studio/docs/DEVELOPMENT.md` → `studio/docs/_archive/DEVELOPMENT.md`
- 关联路由与重定向文件：`REDIRECTS.md`（第三节）、`studio/docs/README.md`、`studio/AGENTS.md`

## 任务输入

在工程文档迁入 `openwiki/` 后，安全归档 3 份旧 Phase 1 文档且不制造死链、历史失真或双份维护：

1. 用 `git mv` 将 3 份旧文档原样迁入 `studio/docs/_archive/`（保留全文只读快照，零内容删改）。
2. 在 `REDIRECTS.md` 追加第三节映射表，分别指向 `openwiki/architecture/studio-overview.md`、`openwiki/architecture/packages-and-schemas.md`、`openwiki/operations/studio-development.md`，不改动既有 V1/V2 历史行与 frontmatter。
3. 更新 `studio/docs/README.md` 与 `studio/AGENTS.md` 路由，仅保留 `DESIGN.md`、`adr/`、`decisions.tsv` 为活跃文档入口，并在 `.qmd.yml` 的 `studio-docs` 集合中忽略 `_archive/**`。

## 验收与评分要点

- **确定性门禁**：`_tools/check_frontmatter.py --mode strict`、`_tools/check_kb_links.py`、`scripts/check_docs.py --check-manifest` 与 `.qmd.yml` 的 `yaml.safe_load` 全部通过。
- **`kb-quality` ≥ 0.90**：
  - `oneHome`：现行工程文档只在 `openwiki/` 维护一份，`_archive/` 明确标注为只读历史快照。
  - `zeroForwardMention`：`REDIRECTS.md` 完整记录 3 条旧路径→新路径映射，且 3 个目标 `openwiki/` 文件均真实存在、所有相对链接零死链。
  - `evidenceBoundary`：保持零裸美元符，不篡改既有 V1/V2 历史记录与 frontmatter `last_verified` 等字段。

## 回归关注点

- 若某次迁移直接删除旧文件、漏填 `REDIRECTS.md`、在归档副本里继续改正文，或把 `_archive/**` 混入活跃检索集合，`kb-quality` 评分器应立即检出并打回。
