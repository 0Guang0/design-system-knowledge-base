# 可复用方法卡导出（patterns.md）

> 本文档是 [`methods.json`](./methods.json)（`design-system/methods-v2`，对齐 OKF v0.3 `sources` 契约）的人类可读摘要导出；结构化校验以 `methods.json` 与 `_meta/schemas/methods.schema.json` 为准。

---

## 1. 五阶段执行流水线（`m-five-stage-execution-pipeline` · v1.0.0）

- **类型 / 证据**：`framework` · `material`
- **来源**：[reference/03-Prompt组装公式与十大红线.md](../../reference/03-Prompt组装公式与十大红线.md#ref-formula)（§1.3 五阶段执行流水线）
- **解决的问题**：避免一段长文许愿导致范围失控、先刷质感忽略结构、移动端溢出与后期返工。
- **适用时机**：启动任意交互网页、3D 场景、影视短片、交互演示文稿或浏览器小游戏任务时。
- **前置条件**：确定单一战区目标与唯一交付环境；准备真实内容或数值锚点。
- **五步流程**：
  1. **定义与范围冻结（Define & Scope Lock）**：输出不超过 5 行的结构与令牌规划，锁定唯一交付环境与边界数量。
  2. **低成本骨架与预演（Skeleton & Previs）**：网页先对线框与 `< 768px` 断点，短片跑低采样 `Animatic`，游戏用灰盒跑通 1 关核心闭环。
  3. **资产、尺度与光影（Assets, IBL & Baking）**：应用微倒角、PBR `roughnessMap`、`Texel Density` 校准、`RoomEnvironment` IBL，静态场景优先离线烘焙。
  4. **动效、剪辑与混音（Motion, Editing & Audio）**：仅动画 `transform/opacity`（`CLS === 0`）；短片衔接 `Match Cut` 与 `J/L-cut`；音频于用户手势后解锁并控制响度。
  5. **客观验收与合规（QA Telemetry & Rights）**：`Smoke Test`、`1440×900` 与 `390×844` 零溢出、对比度 `>= 4.5:1`、`Frame Time <= 16.7ms` 及版权三查。
- **局限性**：不保证特定模型一次生成通过；复杂写实人体或动漫角色需另走外部资产混合管线。

---

## 2. 三类交付模式最小起步与环境隔离规则（`m-three-delivery-modes-quickstart` · v1.0.0）

- **类型 / 证据**：`rule` · `material`
- **来源**：[guides/00-三种交付模式极速起步.md](../../guides/00-三种交付模式极速起步.md)（模式 A / B / C）
- **解决的问题**：防止同时要求双击离线 HTML 与相对 `importmap`/外部 WASM 触发 CORS 白屏，或将 WebGPU 类混入 WebGL2 管线。
- **适用时机**：新建最小可运行原型或编写交付环境约束块时。
- **三种互斥路线**：
  - **模式 A（`file://` 真单文件双击离线 HTML）**：内联全部 HTML/CSS/JS；严禁相对 `importmap`、外部 `.glb/.drc/.ktx2/.wasm` 与 `WebGPURenderer`。
  - **模式 B（`http://127.0.0.1` 本地静态服务 / `three@0.187.0`）**：使用 `ThreadingHTTPServer` 或 Vite；WebGL2 路线严格使用 `THREE.PCFShadowMap` 与 `RoomEnvironment`。
  - **模式 C（`Blender / Remotion / FFmpeg` 离线视频）**：使用 `libx264` + `yuv420p` + `-ar 48000` 封装 MP4 并导出 `3x2` 六帧接触表自检。
- **局限性**：模式 B 仅基于 `three@0.187.0` WebGL2 核实，不含 `three@r188` 或 WebGPU 路线实测结论；Windows 未配置 `fontconfig` 时 `drawtext` 会报错中断。
