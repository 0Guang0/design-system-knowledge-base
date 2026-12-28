---
type: source
title: 来源名称
summary: 来源类型、时长或页数、获取日期与采集方式。
tags: [source-note]
domain: visual
status: not-checked
evidence: material
generated:
  by: "human:maintainer"
  at: "2026-12-29T00:00:00Z"
sources:
  - id: source-key
    resource: /_sources/raw/repo-baseline-2026-12.md
    locator: full
qmd:
  metadata:
    lang: zh-CN
    collection: sources
---

# {来源名称}

**原始文件**：{原始文件路径或 URL}。只读副本位于 `_sources/raw/{filename}`。  
**引用方式**：`({key} {position})`。`position` 为 {时间戳（取该段起始时间） | 页码 | 章节号}。

## 分段索引（Parts）

<!-- 概念桩文件建好后再补全此表，确保内部链接可解析。 -->

| 位置 | 覆盖主题 | 对应概念 |
| :--- | :--- | :--- |
| {position} | {主题} | [{概念名称}](../concepts/{slug}.md) |

## 待修正转写词（Words to fix）

| 原文/转写 | 规范写法 |
| :--- | :--- |
| {原始转写} | {正确术语} |

## 缺口与局限（Gaps）

- {记录来源缺失段落、音频中断、仅单方视角或版本未声明等情况；集中写在此处一次，其他页面链接过来。}

## 禁止进入产物的敏感内容（Keep out）

- {只写内容类型与所在位置，绝不抄录原文，例如：“26:11 处涉及客户合同条款”。具体匹配词或正则写入 `_meta/keep-out.txt`。}
