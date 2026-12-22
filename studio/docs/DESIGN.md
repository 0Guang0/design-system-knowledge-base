# 设计系统交互工作台 · 产品范围与演进路线

> **文档分工**：本文档只定义产品目标、已锁定范围、视觉体验标准与 Phase 1–3 路线图。架构选型见 [ARCHITECTURE.md](./ARCHITECTURE.md)，精确 Schema 与模块接口见 [SCHEMA-AND-INTERFACES.md](./SCHEMA-AND-INTERFACES.md)，开发与验证命令见 [DEVELOPMENT.md](./DEVELOPMENT.md)。

---

## 1. 产品定位与核心闭环

面向 3 人小团队与零基础创作者的 **可探索式设计系统工作台**，在不改动根目录 22 篇 `.md` 知识库的前提下，解决人类阅读、查找与进阶学习的 4 个核心痛点：

1. **找得到**：支持按翻车症状（如“卡片粘连”“死黑塑料盒”“横向溢出”）、大白话小名、中英规范词与 5 大战区快速定位术语。
2. **看得懂**：点开任意词条，在单屏四层穿透抽屉中依次展开 **L1 活体交互沙盒与直觉 → L2 底层原理与实测 → L3 实战发令卡反链 → L4 硬指标与互斥红线**。
3. **用得上**：在 L3 直接查看该术语在 `guides/01..05` 中的真实发令行并一键复制（Phase 2 接入工作台内增强版发令卡拼装台与词片联动）。
4. **用得好**：本地记录三态掌握度（`未了解 / 已懂概念 / 已实战用过`）并支持 JSON 导入导出，方便 3 人团队跨设备迁移与独立打卡（Phase 3 接入挑刺训练与 5 阶段验收单）。

---

## 2. 已锁定的 10 项核心决策

| 编号 | 决策主题 | 已确认方案 | 对应记录 |
| :--- | :--- | :--- | :--- |
| D1 | 仓库隔离与文档安放 | 全部收敛进 `studio/`（含 `studio/docs/`），仅在 `scripts/check_docs.py` 与 `.gitignore` 排除 `studio/` | [ADR-0001](./adr/ADR-0001-ssot-and-studio-isolation.md) |
| D2 | 原 `发令卡拼装页.html` 关系 | 根目录原文件保持零改动；`studio/` Phase 2 内置增强版词片联动拼装台 | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| D3 | 构建与运行形态 | 标准 Vite 静态 Web 为主，同步支持 `vite-plugin-singlefile` 离线单文件导出 | [DEVELOPMENT.md](./DEVELOPMENT.md) |
| D4 | Phase 1 范围策略 | 深度优先：82 词条单源解析 + 症状反查 + 四层穿透抽屉 + 8 个精品沙盒 | 本文档第 4 节 |
| D5 | 首批 8 个沙盒选品 | 跨领域高反差 8 项（纯 CSS / SVG / Canvas 2D），通过 `relatedAspects` 覆盖 21 个高频词条 | [SCHEMA-AND-INTERFACES.md](./SCHEMA-AND-INTERFACES.md) |
| D6 | 工作台视觉主题 | 双主题切换（默认 Editorial Paper 暖纸浅色 + 一键切 Precision Dark 精密暗色） | 本文档第 3 节 |
| D7 | 进度存储与团队迁移 | `localStorage` 记录三态掌握度 + 一键导出/导入 JSON 备份（含合并与覆盖） | [SCHEMA-AND-INTERFACES.md](./SCHEMA-AND-INTERFACES.md) |
| D8 | 编译脚本与验证刹车 | `studio/scripts/build_kb_ir.py` 挂入 `dev`/`build` 前置，`npm run verify` 一键全检 | [DEVELOPMENT.md](./DEVELOPMENT.md) |
| D9 | 3 人团队 Git 分发 | 将离线单文件 `studio/release/设计系统工作台.html` 提交进 Git，队友拉取后免环境双击即用 | [ADR-0001](./adr/ADR-0001-ssot-and-studio-isolation.md) |
| D10 | 工程边界护栏 | 采用 `src/packages/` 深度模块结构 + `dependency-cruiser`（3 条错误规则 + 1 条孤儿告警） | [ADR-0002](./adr/ADR-0002-deep-modules-and-demo-seam.md) |

---

## 3. 工作台自身视觉与交互红线（吃自己的狗粮）

工作台界面必须逐条通过本知识库 [reference/01-视觉布局与无障碍硬指标.md](../../reference/01-视觉布局与无障碍硬指标.md) 的验收标准：

* **双主题令牌**：
  * 默认 `Editorial Paper`：底色 `#F7F5F0`、表面 `#FFFFFF`、主墨黑 `#141413`、强调陶土红 `#C84B31`；
  * 切换 `Precision Dark`：底色 `#0E0F12`、表面 `#16181D`、主文 `#F4F4F5`、强调琥珀金 `#E5A93C`、`1px` 细边与 `0.02` 静态颗粒。
* **布局与格式塔**：主容器 `max-width: 1240px`，卡片 `padding <= 20px` 严格小于网格 `gap >= 32px`；`1440×900` 与 `390×844` 双视口零横向溢出（`scrollWidth <= innerWidth`）。
* **字体与离线自足**：使用本地系统字体栈（无外链 CDN 字体），`kb-ir.json` 通过静态 ES `import` 打包内联（禁用 `fetch()`），确保 `file://` 完全离线零报错；`index.html` 内联首屏前主题初始化脚本，避免深色模式闪烁（FOUC）。
* **无障碍与动效**：正文对比度 `>= 4.5:1`，可点击控件 `>= 44×44px`，保留显式 `:focus-visible` 焦点环；抽屉与卡片动效只使用 `transform` / `opacity` 并响应 `prefers-reduced-motion`。

---

## 4. 分期演进路线图

* **Phase 1（当前待执行）**：落地 `studio/` 脚手架与 `dependency-cruiser` 护栏、实现 `build_kb_ir.py` 编译全部 82 词条、完成症状反查 + 四层穿透抽屉 + 8 个跨领域沙盒 + 三态进度导入导出 + 离线发行版构建 + `npm run verify` 全绿。
* **Phase 2（边用边学闭环）**：在 `studio/` 内构建增强版发令卡拼装台，自动将发令卡中的术语高亮为可点击词片并滑出四层抽屉；新增基于 `prerequisites` 依赖边的交互式技能树视图。
* **Phase 3（用好术语训练）**：新增“AI 常见翻车挑刺实验室”（识别坏页面与冲突 Prompt 并实时演示修复对比）与 5 阶段交互式项目验收单。
