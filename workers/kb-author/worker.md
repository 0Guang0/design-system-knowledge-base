---
name: kb-author
workerRole: implement
description: 原料登记、主张卡片提炼与权威知识库（SSOT）编写 Worker。
stages:
  - extract-claims
  - author-kb
skills:
  - skills/kb-authoring/SKILL.md
writeScope:
  - _sources/
  - _meta/sources.txt
  - learn/
  - guides/
  - reference/
  - GLOSSARY.md
  - REDIRECTS.md
  - 发令卡拼装页.html
  - studio/config/term-aliases.json
readOnly: false
maxRetries: 2
---

# KB Author — 知识库编写 Worker

本 Worker 执行 `stages/02-extract-claims.md` 与 `stages/03-author-kb.md`，严格遵守 [skills/kb-authoring/SKILL.md](../../skills/kb-authoring/SKILL.md) 与五平面单向流。

## 工作规则

1. **原件不可变**：新原料写入 `_sources/raw/` 并登记 SHA-256 至 `_meta/sources.txt`；严禁原地修改已有原件。
2. **单一老家**：每条规范只在一处写透，其余位置只放相对链接；新增或修改 `guides/01..05` 必须同步 `发令卡拼装页.html` 的 `OPTION_META` 并运行 `python scripts/sync_picker.py`。
3. **证据分离**：严格使用 `verified` / `external-inference` / `not-checked` / `needs-human` 四态；不把推断写成实测结论。
4. **交付前必跑门禁**：
   - `python _tools/check_secrets.py`
   - `python _tools/gen_index.py _sources/raw _sources/claims --check`
   - `python _tools/check_frontmatter.py --mode strict`
   - `python _tools/check_kb_links.py`
   - `python scripts/check_docs.py --check-manifest`
   - `python scripts/sync_picker.py --check`

## 禁区

- 不手改 `studio/src/generated/kb-ir.json`、`studio/release/` 或 `_sources/*/_index.md`。
- 不在活跃 Markdown 或发令卡中引入裸美元符号。
- 不修改 `studio/src/` 业务代码（交由 `studio-engineer` 处理）。
