---
type: claim
title: 待核验主张清单
summary: 概念与规范所依赖的数值或一般性结论、核验方式及可安全引用的表述。
tags: [claim-card, verification]
domain: qa
status: not-checked
evidence: material
generated:
  by: "agent:kb-author"
  at: "2026-12-29T00:00:00Z"
stale_after: "2027-03-28T00:00:00Z"
sources:
  - id: source-key
    resource: /_sources/raw/repo-baseline-2026-12.md
    locator: position
qmd:
  metadata:
    lang: zh-CN
    collection: sources
---

# {待核验主张清单标题}

**核验说明**：{核验日期、使用的工具与一手来源；搜索摘要只是线索，不算来源。}

**状态词定义**：
- `verified`：已指向一手来源或本地可复现实测。
- `external-inference`：基于外部资料或合理机制推导，尚未在本仓库实测。
- `not-checked`：尚未核验，禁止当作既定事实对外引用。
- `needs-human`：存在歧义、主观权衡或外部权限依赖，需人工确认。

## 1. {用几个字概括主张}

- "{逐字原话}" (`{key} {position}`)

**依赖概念**：[{概念名称}](../concepts/{slug}.md)  
**核验记录**：{核验方式、日期与对照来源；或写“未核验，原因：……”}  
**状态**：{verified | external-inference | not-checked | needs-human}  
**Safe version（安全表述）**：{可直接写入文档或脚本的保守准确说法。}
