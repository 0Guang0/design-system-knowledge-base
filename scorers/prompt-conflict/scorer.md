---
id: prompt-conflict
kind: scorer
version: "1.0.0"
evaluatorType: hybrid
scale: [0, 1]
threshold: 0.90
appliesTo:
  - guides/01-*.md
  - guides/02-*.md
  - guides/03-*.md
  - guides/04-*.md
  - guides/05-*.md
  - 发令卡拼装页.html
  - reference/02-*.md
  - reference/03-*.md
deterministicPreChecks:
  - python scripts/sync_picker.py --check
  - python scripts/check_docs.py --check-manifest
  - python studio/scripts/build_kb_ir.py --check
weights:
  guides4142ZeroConflict: 0.40
  noDeprecatedRenderingApis: 0.30
  optionMetaParity: 0.30
vetoConditions:
  - "任意发令卡或代码块把已移除的 `PCFSoftShadowMap` 作为推荐/调用 API（仅允许在弃用警示语境中明确否定）"
  - "`guides/01..05` 4.2 选项标题与 `发令卡拼装页.html` 中 `OPTION_META` 键集失配"
  - "`scripts/sync_picker.py --check` 报出漂移或存在未关闭的互斥指令冲突"
---

# prompt-conflict — 发令卡冲突与 API 一致性评分器

## 用途

专门审查 `guides/01..05` 第 4 节发令卡与单源派生文件 `发令卡拼装页.html` 的互斥安全性、Three.js API 时效性及 `OPTION_META` 契约完整性。

## 评分维度（总分 1.0，通过阈值 0.90）

### 1. Guides 4.1 / 4.2 零冲突（`guides4142ZeroConflict`，权重 0.40）

- **1.0**：`4.1 公共底座发令卡` 内部完全无互斥指令，整段复制即可安全执行；`4.2 互斥单选追加行` 按组严格隔离互斥项（同一管线、色调映射、渲染后端或交互模式只在同组选 1 行），追加到 4.1 末尾不与公共底座语义打架。
- **0.5**：结构符合 4.1/4.2 分区，但个别文案表述含糊（如未明示“替换/覆盖”或存在重复约束），人工易误读。
- **0.0**：4.1 底座中夹带互斥项、4.2 不同组追加行互相否定，或同时混写 WebGL2（`EffectComposer` / `Sky` / `Water`）与 WebGPU（`RenderPipeline` / `three/tsl` / `SkyMesh` / `WaterMesh`）API。

### 2. 禁用已移除/弃用渲染 API（`noDeprecatedRenderingApis`，权重 0.30）

- **1.0**：全量使用当前有效 API（如 `THREE.PCFShadowMap` + 校准 `shadow.bias` / `shadow.normalBias`），未在代码块或正向发令词中推荐已移除的 `PCFSoftShadowMap` 或已弃用的 `PostProcessing`；若出现旧 API 名称，仅作为明确禁止/迁移对照（与 `reference/02`、`reference/03` 红线一致）。
- **0.5**：正向推荐均正确，但旧 API 警示语境缺少替代项或版本号说明。
- **0.0**：在发令卡、示例命令或代码块中调用或推荐 `PCFSoftShadowMap`，触发 `scripts/check_docs.py` `VOLATILE_TERMS` / 代码块禁令。

### 3. `OPTION_META` 单源契约一致（`optionMetaParity`，权重 0.30）

- **1.0**：`guides/01..05` 每一条 4.2 选项标题在 `发令卡拼装页.html` 的 `const OPTION_META = { ... };` 中都有唯一对应条目，无缺失键、无死键，`scripts/sync_picker.py --check` 与 `studio/scripts/build_kb_ir.py --check` 零漂移通过。
- **0.5**：无缺失键且检查通过，但存在说明过旧或与最新 `guides/` 文案轻微脱节的元数据条目。
- **0.0**：存在缺失键、未同步 HTML 或手动修改 `发令卡拼装页.html` 绕过 `guides/` 单一老家。

## 输出格式要求

评审报告必须逐项列出：`guides/01..05` 冲突核验结果、`PCFSoftShadowMap` 出现语境检查、`OPTION_META` 键集 diff、三维度得分、是否触发一票否决项、以及加权总分。
