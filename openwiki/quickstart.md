---
type: guide
title: OpenWiki 快速入口与任务路由
description: 设计系统仓库的工程记忆入口，涵盖五平面边界、studio/ 与校验流水线的任务路由、核心命令与跨页索引。
tags: [quickstart, routing, five-planes, studio, pipeline]
---

# OpenWiki 快速入口与任务路由

本目录只沉淀仓库的工程架构、流水线与研发约定（`studio/`、`scripts/`、`_tools/` 与工厂契约）。`learn/`、`guides/`、`reference/` 的设计知识正文属于单一事实源（SSOT），已通过 `.openwikiignore` 排除，避免双份漂移。

## 五平面职责地图

仓库遵循单向数据流，写入归属见 `repo://CONTEXT.md#L5-L11` 与 `repo://_meta/schema.md#L33-L41`：

| 平面 | 路径 | 角色与写入边界 |
| :--- | :--- | :--- |
| 原始素材 | `_sources/` | 不可变外部原件、抓取快照与待入库证据；暂存走 `_sources/.staging/`（已 gitignore） |
| 工厂流水线 | `factory.yaml` / `_tools/` / `scripts/` | 自动体检、密钥扫描、前导元信息校验与跨平面契约门禁 |
| 权威知识库（SSOT） | `learn/`、`guides/`、`reference/`、`GLOSSARY.md`、`REDIRECTS.md` | 唯一事实来源，单条规范只在一处定义 |
| 工作台与发布 | `studio/`、`发令卡拼装页.html` | 单源编译产物（`kb-ir.json`）、React 交互工作台与离线单文件发行版 |
| 记忆与检索 | `openwiki/`、`.qmd/` | 工程演进记忆与本地 Agent 语义检索索引（`.qmd/` 已 gitignore） |

核心仓库约束：活跃 Markdown 正文与发令卡禁止出现裸美元符号（ASCII `0x24`），防止数学公式误解析并触发门禁失败（`repo://_meta/schema.md#L45`、`repo://scripts/check_docs.py#L190-L194`）。

## 任务路由

| 要完成的任务 | 首读页面 | 关联权威文档 |
| :--- | :--- | :--- |
| 理解 `studio/` 数据流、构建接缝与离线发行架构 | [architecture/studio-overview.md](./architecture/studio-overview.md) | [studio/docs/README.md](../studio/docs/README.md) |
| 查阅 `studio/src/packages/` 8 个深度模块、边界规则与 Schema | [architecture/packages-and-schemas.md](./architecture/packages-and-schemas.md) | [studio/docs/README.md](../studio/docs/README.md) |
| 排查 `sync_picker.py`、`check_docs.py`、`_tools/*.py` 与 Frontmatter 规范 | [architecture/kb-pipeline.md](./architecture/kb-pipeline.md) | [_meta/schema.md](../_meta/schema.md) |
| 本地安装、跑通 CI 等价校验、处理 Windows esbuild 锁与新增沙盒 | [operations/studio-development.md](./operations/studio-development.md) | [.github/workflows/verify.yml](../.github/workflows/verify.yml) |

## 上游到下游验证顺序

按 `repo://CONTEXT.md#L13-L20` 与 `repo://.github/workflows/verify.yml#L35-L62` 的顺序执行，前序失败时不信任下游产物：

```bash
python scripts/check_docs.py --check-manifest
python scripts/sync_picker.py --check
python _tools/check_secrets.py
python _tools/check_frontmatter.py --mode strict
python _tools/gen_index.py _sources/raw _sources/claims --check
python _tools/check_kb_links.py
python _tools/check_ofs.py
python studio/scripts/build_kb_ir.py --check
cd studio && npm ci && npm run lint:boundaries && npm run typecheck && npm run test && npx vite build
```

## 证据状态词汇

版本、性能指标与外部接口断言统一采用 `verified`、`external-inference`、`not-checked`、`needs-human` 四档状态（`repo://CONTEXT.md#L22-L31`），严禁把未经本机复测的推断写成已验证结论。
