---
type: guide
title: 新增发令卡 4.2 互斥选项模板
summary: 向 guides/01..05 第 4.2 节新增单选发令项的复制模板与联动清单。
tags: [guide-option, prompt-card]
domain: web
status: draft
evidence: rule
generated:
  by: "agent:kb-author"
  at: "2026-12-29T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
qmd:
  metadata:
    lang: zh-CN
    collection: templates
---

# 新增 Guide 4.2 选项卡片模板

<!-- 将下方单选项复制到目标 guides/0X-*.md 的 `### 4.2 互斥单选追加行` 下对应分组。严禁出现字面量美元符号。 -->

* **OptionKey (Short Label / English Style)**：
  ```text
  [几选一：简述大白话作用，选此项时删掉同组其他行] OptionKey (Short Label): 具体的可测规格、参数阈值与明确禁令（禁止使用空泛形容词）。
  ```

## 新增后必须同步的联动清单

1. **同步拼装页摘要元数据**：在根目录 `发令卡拼装页.html` 的 `OPTION_META` 中为 `"OptionKey (Short Label / English Style)"` 新增 `sum` / `tag`（必要时含 `spec`）。
2. **同步术语别名映射**：检查新选项正文中出现的术语是否已覆盖；如需新增别名，更新 `studio/scripts/build_kb_ir.py` 中的 `TERM_ALIASES`（若已迁出为独立文件则同步更新 `term-aliases.json`）。
3. **核对互斥冲突**：若与已有画风/引擎/交付选项互斥，在 [跨文件冲突裁决表](../reference/03-Prompt组装公式与十大红线.md#ref-conflicts) 登记裁决。
4. **运行校验门禁**：
   - `python scripts/sync_picker.py --check`
   - `python studio/scripts/build_kb_ir.py`
   - `python scripts/check_docs.py --check-manifest`
