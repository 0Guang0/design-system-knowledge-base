---
type: index
title: 设计系统知识库
summary: 仓库总览、目录结构说明、离线发令卡拼装台入口与常用校验命令。
tags: [readme, overview, directory-map, validation]
domain: cross
status: verified
evidence: synthesis
generated:
  by: "repo:okf-v03-hardening"
  at: "2026-12-24T00:00:00Z"
verified:
  - by: "repo:baseline-2026-12"
    at: "2026-12-24T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
qmd:
  metadata:
    type: index
    domain: cross
    evidence: synthesis
    status: verified
    tier: foundation
    lang: zh-CN
    collection: kb
---

# 设计系统知识库

面向零基础创作者的视觉、3D 场景、影视短片、交互演示文稿与浏览器小游戏 AI 协作知识库。按“**极速起步 → 先学明白 → 点选发令 → 查硬标准**”分层组织，附带可离线双击打开的零冲突发令卡拼装台与自动化校验脚本。

## 快速入口

- **总地图与阅读顺序**：[00-从这里开始.md](./00-从这里开始.md)
- **离线发令卡拼装台**：下载仓库后直接双击打开 [发令卡拼装页.html](./发令卡拼装页.html)（纯单文件 `file://` 可用，含 5 大成品活体样板、拿不准时的问 AI 选型提示与一键复制）
- **5 分钟跑通最小成品**：[guides/00-三种交付模式极速起步.md](./guides/00-三种交付模式极速起步.md)
- **全库中英术语词典**：[GLOSSARY.md](./GLOSSARY.md)
- **旧路径与锚点映射**：[REDIRECTS.md](./REDIRECTS.md)

## 目录结构

| 目录 / 文件 | 用途 |
| :--- | :--- |
| `00-从这里开始.md` | 全库阅读地图与 5 大成品分流表 |
| `发令卡拼装页.html` | 零依赖单文件配置器，自动拼出 0 冲突发令卡（由 `guides/01..05` 单源同步） |
| `learn/01`–`04` | 4 个跨领域底座课程（视觉排版、三维光影、动态视听、浏览器性能） |
| `learn/05`–`09` | 5 类成品专属概念详解（网页、3D 场景、影视短片、演示文稿、小游戏） |
| `guides/00`–`05` | 3 种交付模式起步与 5 套可直接复制的高信噪比发令剧本（单一数据源） |
| `reference/01`–`03` | 精确硬指标、Three.js `r187` 实测规范、Prompt 组装公式与十大红线 |
| `scripts/` | 单源同步脚本 `sync_picker.py`、全库体检脚本 `check_docs.py` 与 URL 清单 |

## 常用校验命令

修改 `guides/01..05` 中的发令卡后，运行以下零依赖 Python 脚本同步并体检：

```bash
# 将 guides/01..05 同步到 发令卡拼装页.html（可加 --check 只查不改）
python scripts/sync_picker.py

# 校验死链、代码语法、重定向、单源同步与锚点完整性
python scripts/check_docs.py
```

如需同时核对 `three@0.187.0` API 导出名，可按需设置环境变量 `THREE_MOD_DIR` 指向本地 `node_modules/three` 目录；未设置时自动跳过该项导出校验。

> 本仓库仅收录当前正式版本；历史备份目录（`archive*`）与本地日志已通过 `.gitignore` 排除。
