# ADR-0002：采用 `src/packages/` 深度模块边界与轻量沙盒复用接缝

* **状态**：已采纳（2026-12-22）
* **决策者**：项目负责人与架构评审

## 背景

`studio/` 将承载 82 个术语的四层穿透视图、加权症状检索、三态掌握度与导入导出、双主题以及首批 8 个（后续持续扩展的）交互沙盒。如果按传统前端目录（`utils/`、`hooks/`、`components/`）松散组织，UI 层很快会与内部检索算法、存储键名和沙盒实现深度耦合。

## 决策

1. **深度模块包结构**：全部核心领域逻辑收敛在 `studio/src/packages/<name>/` 下（`kb-catalog`、`mastery`、`theme`、`demo-registry`），仅包根目录文件对外公开，内部实现藏于 `lib/`，测试置于 `tests/` 且只允许通过包根入口导入。
2. **机械化边界检查**：引入 `dependency-cruiser`（`.dependency-cruiser.cjs`），在 `npm run lint:boundaries` 与 `npm run verify` 中强制执行 3 条错误级规则（根入口边界、测试走入口、零循环依赖；包内自由互通作为豁免项）与 1 条孤儿告警。
3. **沙盒复用接缝（`relatedAspects`）**：`demo-registry` 支持单个沙盒绑定 1 个主 `termId` 与多个关联词条焦距预设（`relatedAspects`）。Phase 1 首批 8 个沙盒全部基于轻量 CSS / SVG / Canvas 2D 实现（不引入 Three.js 重包），通过焦距复用直接覆盖 21 个高频词条。

## 备选方案与否决原因

* **不做边界工具，靠人工 Code Review 约束**：AI 代理与多轮迭代极易引入跨目录深层导入，事后返工成本高。
* **Phase 1 引入 Three.js WebGL2 实现 3D 沙盒**：会使离线单文件包体增加 500KB+，拖慢 `file://` 离线加载且增加 WebGL 上下文兼容风险。

## 后果

* 正面：每个核心模块可通过公共接口独立单元测试；新增沙盒只需在 `demo-registry/lib/` 新增文件并注册一行，不修改任何页面壳代码。
* 约束：新增包时必须遵守 `src/packages/README.md` 约定，且禁止创建无意义的全量 re-export 大桶文件。
