# 架构说明（Architecture Explanation）

本文档说明 `studio/` 的系统边界、模块划分与选型依据。精确类型定义与字段规范见 [SCHEMA-AND-INTERFACES.md](./SCHEMA-AND-INTERFACES.md)，日常操作步骤见 [DEVELOPMENT.md](./DEVELOPMENT.md)。

---

## 1. 系统全链路追踪

改动触及四个系统层，数据只允许单向流动：

```text
[根目录真源层 · 只读，22 篇 Active .md 中的 18 篇核心内容]
  GLOSSARY.md + learn/01..09 + guides/01..05 + reference/01..03
  （其余 4 篇为导航与迁移文件：00-从这里开始.md / README.md / REDIRECTS.md / guides/00）
        │
        ▼  python studio/scripts/build_kb_ir.py（Seam 1：编译接缝）
[生成产物层 · .gitignore 排除]
  studio/src/generated/kb-ir.json
        │
        ▼  仅通过 src/packages/*/ 根入口文件导入（dependency-cruiser 强制）
[深度模块层 · studio/src/packages/]
  kb-catalog/   mastery/   theme/   demo-registry/
        │
        ▼
[展示壳层 · studio/src/app/]
  TopBar / SearchHero / TermCardGrid / TermDrawer / MarkdownView
        │
        ├──► studio/dist/                          (标准静态 Web 构建)
        └──► studio/release/设计系统工作台.html     (单文件离线发行版，提交 Git)
```

根目录仅在 [scripts/check_docs.py](../../scripts/check_docs.py) 与 [.gitignore](../../.gitignore) 增加 `studio/` 排除规则。原知识库 22 篇 `.md` 与 [发令卡拼装页.html](../../发令卡拼装页.html) 保持零改动。

---

## 2. 架构双方案对比（Design It Twice）

编码前对比两种 TypeScript 工程形态，以**单一状态归属**、**深度（leverage）**、**局部性（locality）**与**调用方最小认知成本**作为裁决标准。

### 方案 A：按技术角色分层（`modules/` + `components/` + `demos/`）

* **形态**：所有逻辑散落在 `src/modules/`、`src/types/`、`src/demos/`，任意文件可直接相互 `import` 内部辅助函数。
* **问题**：
  1. 缺少机械化边界约束，随着沙盒与检索逻辑增长，UI 文件容易直接导入内部排序权重、正则或存储键名，破坏局部性；
  2. 测试往往直接深入内部 helper，重构实现时测试大面积损坏；
  3. AI 代理扩展新功能时容易绕过公共接口，制造浅层透传模块。

### 方案 B：扁平深度模块包结构（`src/packages/<name>/` + `dependency-cruiser` 强护栏）

* **形态**：核心业务拆为 4 个扁平深度模块，位于 `studio/src/packages/<name>/`。每个包的根目录文件为唯一公共**接口（interface）**，`lib/` 隐藏全部实现，`tests/` 仅通过根入口测试：

```text
studio/src/packages/
├── kb-catalog/        # 知识图谱加载、加权症状检索、过滤与依赖查询
│   ├── index.ts       # 公共入口
│   ├── lib/           # 私有实现（索引构建、权重打分、过滤）
│   └── tests/         # 仅通过 ../index 测试
├── mastery/           # 三态掌握度持久化与 JSON 导入/导出校验
│   ├── index.ts
│   ├── lib/
│   └── tests/
├── theme/             # Editorial Paper / Precision Dark 双主题状态
│   ├── index.ts
│   ├── lib/
│   └── tests/
└── demo-registry/     # Seam 2：沙盒适配器注册表与 8 个轻量沙盒实现
    ├── index.ts
    ├── types.ts       # 独立轻量类型入口（避免大桶 re-export）
    ├── lib/           # 8 个沙盒私有实现
    └── tests/
```

* **裁决：采用方案 B**。
  * **单一状态归属**：学习进度只归 `mastery` 管，主题只归 `theme` 管，语料查询只归 `kb-catalog` 管，沙盒映射只归 `demo-registry` 管。
  * **机械化护栏**：`dependency-cruiser` 在 `npm run lint:boundaries` 中强制执行 3 条错误级规则（根入口边界、测试仅走入口、零循环依赖；包内自由互通作为豁免项）与 1 条孤儿告警，将架构约束编码进构建闸门而非口头约定。
  * **包间零横向耦合**：4 个包彼此独立，不产生包间循环或状态类型泄漏（例如 `kb-catalog` 不导入 `mastery` 的类型，筛选条件由调用方通过通用 `allowedIds` 集合传入）。
  * **拒绝大桶文件（No Barrel）**：允许包在根目录暴露少量语义清晰的独立入口（如 `index.ts`、`types.ts`），不把整棵子树无脑透传。

---

## 3. 核心接缝（Seams）设计

| 接缝位置 | 隐藏的复杂度 | 暴露的最小接口 | 变化轴（为什么是真实接缝） |
| :--- | :--- | :--- | :--- |
| **Seam 1**：`build_kb_ir.py` → `kb-ir.json` | 22 篇 `.md` 的双模板差异（`learn/01..04` 段落式 vs `05..09` 列表式）、锚点切片、`<details>` 提取、`guides` 4.1/4.2 反向匹配 | 强类型 `KBIR` JSON 文档 + `--check` 零漂移断言 | 语料增删改独立于前端演进；Phase 2 增强拼装台复用同一份 IR |
| **Seam 2**：`demo-registry` → 沙盒适配器 | 8 个独立交互实验的 Canvas 2D 渲染、滑块物理状态、碰撞计时器 | `DemoRegistration`（`primaryTermId`、`relatedAspects`、`component`）与 `resolveDemoForTerm(termId)` | 沙盒按期增量追加（Phase 1 为 8 个，后续可扩展至更多词条） |
| **Seam 3**：`mastery` / `theme` → 存储适配 | `localStorage` 在严格 `file://` 隐私模式下的异常降级、Schema 版本校验、导入合并/覆盖策略 | `loadMastery`、`setTermMastery`、`exportMasteryJson`、`importMasteryJson` 与 `loadTheme`、`applyTheme`（均可注入存储适配器） | 生产环境使用 `window.localStorage`（带 `try/catch` 内存降级），测试使用内存适配器 |

---

## 4. 关键取舍与刻意不做的事

1. **Phase 1 不引入 Three.js 运行时**：第 8 个 3D 质感沙盒用轻量 Canvas 2D 程序化着色实现微倒角、粗糙度与三点光对比，避免把单文件离线版体积拉高 500KB+，保证 3 人团队离线双击秒开。
2. **Phase 1 不重写发令卡拼装台**：根目录 [发令卡拼装页.html](../../发令卡拼装页.html) 保持原样可用；Phase 1 在四层穿透抽屉的 L3 直接提供“发令卡反链 + 一键复制单条约束”，Phase 2 再基于同一份 IR 在 `studio/` 内构建带术语词片联动的增强拼装台。
3. **离线发行版纳入 Git**：`studio/release/设计系统工作台.html` 提交进仓库，换取 3 人团队零环境依赖（无需装 Node 或 Python）即可直接双击使用。

相关承重决策记录见 [ADR-0001](./adr/ADR-0001-ssot-and-studio-isolation.md) 与 [ADR-0002](./adr/ADR-0002-deep-modules-and-demo-seam.md)。
