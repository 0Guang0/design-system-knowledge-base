---
id: studio-depth
kind: scorer
version: "1.0.0"
evaluatorType: hybrid
scale: [0, 1]
threshold: 0.85
appliesTo:
  - studio/src/**
  - studio/scripts/**
  - studio/tests/**
deterministicPreChecks:
  - python studio/scripts/build_kb_ir.py --check
  - cd studio && npm run lint:boundaries
  - cd studio && npm run typecheck
  - cd studio && npm run test
  - cd studio && npx vite build
weights:
  deepModuleInterface: 0.35
  zeroHorizontalCoupling: 0.35
  behaviorFirstTests: 0.30
vetoConditions:
  - dependency-cruiser 报出任意 error（no-deep-imports-from-app / no-deep-imports-between-packages / tests-through-entrypoints / no-circular）
  - 新增生产代码使用不安全 `as` 强转掩盖外部输入校验缺失（`as const` 除外）
  - 任意 deterministicPreChecks 退出码非 0
---

# studio-depth — Studio 深度模块与测试质量评分器

## 用途

供 `workers/cold-reviewer/worker.md` 与 `benchmarks/kb-evolution/suite.yaml` 评估 `studio/` 工作台改动，聚焦模块接口深度、包间耦合边界与测试抗重构能力。

## 评分维度（总分 1.0，通过阈值 0.85）

### 1. 深度模块接口（`deepModuleInterface`，权重 0.35）

- **1.0**：每个 `studio/src/packages/<pkg>/` 包只通过根 `index.ts` 暴露极简、语义清晰、非法状态不可表示的公共 API（如 `storage/` 收拢适配器与 V2 备份校验，`kb-catalog/` 在边界处执行 `parseKBIR`）；隐藏内部实现，无单调用者浅包装层。
- **0.5**：主接口清晰，但存在少量可收拢的透传 re-export 或冗余可选字段。
- **0.0**：暴露 `lib/` 内部细节、散落重复边界校验逻辑，或引入只为绕过类型检查的万能垫片。

### 2. 零横向耦合（`zeroHorizontalCoupling`，权重 0.35）

- **1.0**：严格遵守 `studio/.dependency-cruiser.cjs` 全部规则；兄弟业务包不互相反向依赖（共享持久化统一走 `storage/`，共享领域标签走 `kb-catalog/`），`src/app/` 仅消费包根入口，无循环依赖或孤立 `lib/` 文件。
- **0.5**：通过 `dependency-cruiser` 静态校验，但 `src/app/` 承担了本应下沉到包内的状态迁移或校验分支。
- **0.0**：绕过根入口深导入其他包的 `lib/`，或让业务包重新依赖 `mastery/` 等同级模块。

### 3. 行为优先测试（`behaviorFirstTests`，权重 0.30）

- **1.0**：测试只通过包根入口或可观察 UI 行为进行断言（参考 `tests-through-entrypoints` 规则），覆盖正常路径、失败边界（非法 JSON、原型污染、配额超限、v1→v2 兼容迁移等），重构内部实现无需改写测试。
- **0.5**：主要测试面向行为，但遗漏关键错误分支或包含少量脆弱的 CSS 类名/硬编码总量断言。
- **0.0**：直接导入 `lib/` 测私有函数、只断言“未抛错”或 mock 掉被测核心逻辑本身。

## 输出格式要求

评审报告必须列出：5 项确定性预检通过状态、三维度得分与具体文件/行号证据、是否触发一票否决项、以及加权总分。
