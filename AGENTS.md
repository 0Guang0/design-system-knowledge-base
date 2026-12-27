# AGENTS.md — 仓库 L0 路由索引

本仓库为「设计系统知识库」与 `studio/` 交互工作台。本文只做路由与边界声明，不承载具体业务规则或教程正文。

## 五平面地图

| 平面 | 路径 | 职责与写入边界 |
| :--- | :--- | :--- |
| 原始素材 | `_sources/` | 不可变外部原料、抓取快照与待入库原件 |
| 工厂流水线 | `factory.yaml` / `_tools/` | OFS 阶段编排、自动体检与跨平面校验脚本 |
| 权威知识库（SSOT） | `learn/`、`guides/`、`reference/`、`GLOSSARY.md` | 唯一事实来源；单条规范只在一个老家写透 |
| 工作台与发布 | `studio/`、`发令卡拼装页.html` | 交互工作台、KB-IR 编译产物与离线单文件 |
| 记忆与检索 | `openwiki/`、`.qmd/` | 代码/工厂演进记忆与本地 Agent 语义检索索引 |

## 按任务去哪里

- **查阅读地图与知识库结构**：[00-从这里开始.md](./00-从这里开始.md)、[README.md](./README.md)、[GLOSSARY.md](./GLOSSARY.md)
- **查五平面数据流与验证契约**：[CONTEXT.md](./CONTEXT.md)
- **改 `studio/` 工作台代码**：先读 [studio/AGENTS.md](./studio/AGENTS.md) 与 [studio/docs/README.md](./studio/docs/README.md)
- **查统一 frontmatter / Schema / 模板**：`_meta/`、`_templates/`（就绪后启用）
- **查流水线与门禁脚本**：`scripts/`、`_tools/`、`factory.yaml`（就绪后启用）
- **查原始素材与演进记忆**：`_sources/`、`openwiki/`（不可手改已登记原件）

## 校验命令

```bash
python scripts/sync_picker.py --check
python scripts/check_docs.py --check-manifest
python _tools/check_secrets.py
python _tools/check_frontmatter.py --mode warn
python _tools/check_kb_links.py
python _tools/check_ofs.py
python studio/scripts/build_kb_ir.py --check
cd studio && npm ci && npm run lint:boundaries && npm run typecheck && npm run test && npx vite build
```

## 硬边界

- **禁止裸美元符**：活跃 Markdown 正文与发令卡中严禁出现 LaTeX 裸美元符定界符。
- **禁区路径**：绝不修改或删除 `D:\素材库`。
- **禁止暂存垃圾与临时产物**：绝不 `git add` `.mcp-trash/`、`studio/node_modules/.tmp`、`debug.log` 或本机缓存目录。
- **单一老家**：每条规范只在一处定义，其余位置只放相对链接，避免双份漂移。
- **最小改动**：修改 `guides/01..05` 后运行 `python scripts/sync_picker.py` 同步 [发令卡拼装页.html](./发令卡拼装页.html)，并重编 `studio/scripts/build_kb_ir.py`。
