---
type: reference
title: Reference 03 · Prompt 组装公式与十大红线
summary: 五件套组装公式、六大配方、跨文件冲突裁决、十大红线与 QA 合规验收清单。
tags: [reference, prompt-formula, conflicts, red-lines, qa-checklist]
domain: qa
status: external-inference
evidence: rule
generated:
  by: "repo:okf-v03-hardening"
  at: "2026-12-29T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
  - id: opus56-astra63-2026-12
    resource: /_sources/claims/opus56-astra63-2026-12.md
qmd:
  metadata:
    type: reference
    domain: qa
    evidence: rule
    status: external-inference
    tier: reference
    lang: zh-CN
    collection: kb
---

# Reference 03 · Prompt 组装公式与十大红线

> **定位**：把底座与战区硬指标组装为互不冲突、可测可控、面向高步数编码模型的提示词总装规范。操作流指引见 [Guides](../guides/01-制作高阶交互网页.md) 与 [总地图](../00-从这里开始.md)，底层概念见 [01](../learn/01-视觉排版与色彩秩序.md)·[02](../learn/02-三维物体与光影质感.md)·[03](../learn/03-动态节奏与视听物理.md)·[04](../learn/04-浏览器实时运行与性能原理.md) 底座与 [05 网页](../learn/05-网页专属概念详解.md)·[06 场景](../learn/06-三维场景专属概念详解.md)·[07 影视](../learn/07-影视短片专属概念详解.md)·[08 演示](../learn/08-演示文稿专属概念详解.md)·[09 游戏](../learn/09-游戏专属概念详解.md)，术语索引见 [GLOSSARY.md](../GLOSSARY.md)。

---

<a id="ref-formula"></a>
## 1. 五件套组装公式与五条上下文编排规则

* **概念来源（Learn）**：[用户旅程、可点暗示、状态机与即时反馈](../learn/04-浏览器实时运行与性能原理.md#state-feedback) · [跨源拦截、安全上下文与离线解码陷阱](../learn/04-浏览器实时运行与性能原理.md#delivery-cors) · [预备动作、跟随重叠与反向动力学](../learn/03-动态节奏与视听物理.md#character-motion) · [核心主张](../learn/05-网页专属概念详解.md#web-spine) · [范围冻结](../learn/05-网页专属概念详解.md#web-scope-lock)

### 1.1 万能 5 段式组装模板

```text
[1. 专家角色开关（限 1–2 个视角）]
+ [2. 战区目标与唯一交付环境（file:// 单文件内联 | localhost/Vite | Blender+FFmpeg 离线视频，三选一写死）]
+ [3. 对应战区 1 页高信噪比约束卡（含工程红线 + 单选 1 个风格开关）]
+ [4. 真实内容 Spine / 业务实值 / 数值锚点]
+ [5. 分阶段门禁（<= 5 行先期规划）与客观 QA 遥测验收清单]
```

### 1.2 上下文编排 5 项核心规则

1. **Front-Load（约束置顶）**：设计令牌、禁用清单、Three.js API 版本红线与交付路径必须放在 Prompt 最前 15 行；放在长文末尾会被模型默认先验概率覆盖。
2. **Scope Lock（范围冻结）**：明确锁定本次交付页面数、关卡数或镜头数，并要求先输出 **`<= 5 行`**结构/令牌规划或 `Shot List` 再动手编码，禁止模型擅自生成 10 个半成品页面。
3. **Skeleton Before Polish（先骨架后质感）**：网页先对栅格与 `< 768px` 单列断点，游戏先跑通 1 关灰盒 `Core Loop` 与 `Restart`，短片先跑低分辨率/低采样 `Animatic` 预演，最后再叠材质、粒子与 `Web Audio`。
4. **Objective Telemetry Check（客观遥测收尾）**：将“高级好看”替换为可测验收条件——`Console/Page` 报错为 `0`、`1440×900` 与 `390×844` `overflow === 0`、对比度 `>= 4.5:1`、累计 Draw Calls（设 `autoReset = false`）与帧时间 `<= 16.7ms`。
5. **Tripo Hybrid（复杂角色混合管线）**：纯代码仅负责规则几何体、建筑、程序化材质与粒子/着色彩效；若需写实人体或复杂动漫角色，先由 Tripo 等工具生成 `.glb / .vrm`，再交由代码模型完成骨骼驱动、打光与场景集成。

### 1.3 五阶段执行流水线（5-Stage Execution Pipeline）

1. **阶段 1 · 定义与范围冻结（Define & Scope Lock）**：确定全篇唯一 `Spine`、`Proof Chain`、`Color Script` 与 `Scope Lock`，编码前先输出 **`<= 5 行`**结构与令牌规划。
2. **阶段 2 · 低成本骨架与预演（Skeleton & Previs）**：网页先对 **`Wireframe`** 线框与 `< 768px` 断点，短片先跑低采样 **`Animatic`** 动态分镜，游戏先用 **`Grayboxing`** 灰盒跑通 1 关闭环。
3. **阶段 3 · 资产、尺度与光影（Assets, IBL & Baking）**：应用 `Bevel` 微倒角、PBR `roughnessMap`、**`Texel Density`** 纹素密度校准、**`Cutaway / Modular Kit`** 剖面与模块化编组、`RoomEnvironment` IBL，静态场景优先离线 **`Light Baking`**。
4. **阶段 4 · 动效、剪辑与混音（Motion, Editing & Audio）**：只动画 GPU 属性 `transform/opacity`，角色动作含 **`Anticipation / Follow-through / IK`**（骨骼权重 **`max 4 weights/vertex`**），短片衔接 `Match Cut` 与 `J/L-cut`，音频于用户手势后解锁 `Web Audio` 并设 `-14 LUFS` `Ducking`。
5. **阶段 5 · 客观验收与合规（QA Telemetry & Rights）**：执行 **`Smoke Test`** 冒烟测试、`1440×900` 与 `390×844` 零溢出、对比度 `>= 4.5:1`、`Frame Time <= 16.7ms` 剖析及 **`Rights`** 版权三查。

---

<a id="ref-recipes"></a>
## 2. 六大高频项目一键拼装配方（Recipes）

* **概念来源（Learn）**：[排版与色彩秩序](../learn/01-视觉排版与色彩秩序.md#whitespace) · [三维物体与光影质感](../learn/02-三维物体与光影质感.md#bevel) · [动态节奏与视听物理](../learn/03-动态节奏与视听物理.md#easing-spring) · [浏览器实时运行与性能原理](../learn/04-浏览器实时运行与性能原理.md#fps-drawcalls) · [五大成品专属概念详解](../learn/05-网页专属概念详解.md#web-concepts)

| 创作目标 | 推荐角色组合 | 实战操作指南 (`Guides`) | 必连底层概念 (`Learn`) | 高频翻车防御锚点 |
| :--- | :--- | :--- | :--- | :--- |
| **高阶交互网页 / 产品官网** | `Creative Developer + UI Director` | [guides/01-制作高阶交互网页.md](../guides/01-制作高阶交互网页.md) | [Gestalt](../learn/01-视觉排版与色彩秩序.md#gestalt) · [Zero CLS](../learn/03-动态节奏与视听物理.md#zero-cls) · [网页概念](../learn/05-网页专属概念详解.md#web-concepts) | `padding <= 20px < gap >= 32px`、`390×844` 零溢出、`Lenis + gsap.ticker` + `lagSmoothing(0)` |
| **高精度 3D 资产与质感展示** | `LookDev Artist + 3D Modeler` | [guides/01-制作高阶交互网页.md](../guides/01-制作高阶交互网页.md) | [微倒角](../learn/02-三维物体与光影质感.md#bevel) · [PBR 粗糙度](../learn/02-三维物体与光影质感.md#pbr-roughness) · [交付兼容](../learn/04-浏览器实时运行与性能原理.md#delivery-cors) | `RoundedBoxGeometry`、`CanvasTexture` `roughnessMap`、`RoomEnvironment` IBL、`THREE.PCFShadowMap` |
| **可漫游 3D 数字世界** | `Environment Artist + Technical Artist` | [guides/02-构建可漫游3D三维场景.md](../guides/02-构建可漫游3D三维场景.md) | [Z-fighting](../learn/02-三维物体与光影质感.md#z-fighting) · [合批](../learn/04-浏览器实时运行与性能原理.md#fps-drawcalls) · [场景概念](../learn/06-三维场景专属概念详解.md#world-concepts) | `>10` 物体强制 `InstancedMesh`、`>= 0.002m` 法向偏置、`Sky`/`SkyMesh` 与 `Water`/`WaterMesh` 隔离 |
| **影视短片 / 纯代码 MG 动画** | `CG Film Director + Motion Lead` | [guides/03-制作影视级大片与动态短片.md](../guides/03-制作影视级大片与动态短片.md) | [运镜调度](../learn/03-动态节奏与视听物理.md#camera-staging) · [音频周期](../learn/03-动态节奏与视听物理.md#audio-lifecycle) · [短片概念](../learn/07-影视短片专属概念详解.md#film-concepts) | 先 `Shot List` + 低采样 `Animatic`、`AgX/ACES`、`Match Cut` + `J/L-cut`、`yuv420p` MP4 + 抽帧自检 |
| **交互式演示文稿与科普** | `Presentation Designer + DataViz Engineer` | [guides/04-制作交互演示文稿与科普.md](../guides/04-制作交互演示文稿与科普.md) | [层级与尺度](../learn/01-视觉排版与色彩秩序.md#hierarchy-scale) · [交错序列](../learn/03-动态节奏与视听物理.md#stagger-micro) · [演示概念](../learn/08-演示文稿专属概念详解.md#deck-concepts) | `One Idea Per Slide`、`Talk Track` 放备注、`2~3` 参数滑块 + `←/→/G/N/F` 快捷键 |
| **浏览器可玩 3D / 物理小游戏** | `Indie Producer + Game Technical Artist` | [guides/05-开发浏览器可玩小游戏.md](../guides/05-开发浏览器可玩小游戏.md) | [帧预算](../learn/04-浏览器实时运行与性能原理.md#fps-drawcalls) · [多端无障碍](../learn/04-浏览器实时运行与性能原理.md#mobile-a11y) · [游戏概念](../learn/09-游戏专属概念详解.md#game-concepts) | 1 关灰盒闭环 + 一键 `Restart`、`clamped dt <= 0.05` + `1/60s` 固定步长、`100ms Coyote Time` |

---

<a id="ref-conflicts"></a>
## 3. 跨文件冲突裁决表（Conflict Adjudication）

* **概念来源（Learn）**：[光影烘焙与后处理预算分级](../learn/02-三维物体与光影质感.md#baking-post-budget) · [跨源拦截、安全上下文与离线解码陷阱](../learn/04-浏览器实时运行与性能原理.md#delivery-cors) · [字族搭配与风格流派](../learn/01-视觉排版与色彩秩序.md#typography-styles)

所有实测数据基于实验 A/B/C 共 **23 组实测**（浏览器遥测）校准，交叉索引自 [Ref 01](./01-视觉布局与无障碍硬指标.md#ref-spacing) 与 [Ref 02](./02-Three.js实时3D与性能规范.md#ref-tier-budget)。

| 潜在冲突点 | 错误叠法与实测后果 | 唯一裁决方案 |
| :--- | :--- | :--- |
| **后处理特效 vs `60 FPS`（`<= 16.7ms`）** | 浏览器默认同时开启全分辨率 `SSAOPass + BokehPass + UnrealBloomPass + 体积光锥`（Draw Calls 飙升 `3.44x` 至 `265`，SwiftShader 跌至 `1.8 FPS`、JS 提交 `19.89ms`） | 实时网页默认采用 **`tier1_ibl_aces`**（`RoomEnvironment` IBL + 三点光 + `ACES`，`77` DC、零 `EffectComposer`）；桌面需泛光按需加 `UnrealBloomPass`；重度 `SSAO/DoF/体积光` 移交 Blender 离线烘焙或导出 MP4 |
| **双击单文件便携 vs 外部压缩资产（`Draco/KTX2`）** | 既要求双击 HTML 离线秒开，又使用相对路径 `importmap` 与外部 `.drc/.ktx2/.wasm`（`file://` 下直接触发 `4~6` 条 CORS 报错白屏或 `404`） | **真单文件双击离线**：内联全部 JS 与程序化几何/`CanvasTexture`（`0` 报错 `60 FPS`）；**`Draco/KTX2/WebGPU`**：强制限定 `http://localhost` / `HTTPS` 服务并打包本地 `/draco/` 与 `/basis/` WASM 解码器及 `.catch()` 兜底 |
| **WebGL2 vs WebGPU API 混写** | 引入 `three/webgpu` 却传入 `EffectComposer` / `Sky` / `Water` / 已弃用 `PostProcessing` / 已移除 `PCFSoftShadowMap` | 严格隔离（见 [Ref 02 隔离表](./02-Three.js实时3D与性能规范.md#ref-webgl-vs-webgpu)）：WebGL2 用 `EffectComposer + OutputPass + Sky + Water + PCFShadowMap`；WebGPU 用 `RenderPipeline + three/tsl + SkyMesh + WaterMesh` 且必须加 `isWebGPUBackend` 降级 |
| **多风格流派混搭** | 同屏叠加 `Neubrutalism` 粗黑框硬阴影 + `Glassmorphism` 模糊 + 网格准星 + `8%` 重斜纹噪点（`A3` 实测正文对比度跌至 **`3.56:1`**） | 每次生成严格单选 1 个流派（见 [Ref 01 流派互斥表](./01-视觉布局与无障碍硬指标.md#ref-tokens)） |
| **自动曝光（`Auto-Exposure`）vs 光影 A/B 验收对比** | 开启自动曝光后直接截“开/关反弹光”对比图，暗部会被自动曝光算法偷偷拉亮，彻底掩盖真实光影增益或破绽 | 实游漫游默认可开启 `Auto-Exposure`，但自动化视觉回归与 A/B 对比截图**必须锁定固定曝光值**（如固定 `toneMappingExposure = 1.0`） |
| **动态单次弹射 / 平面反射 / 体积光束 vs 浏览器 `60 FPS`** | 网页默认把实时单次弹射、平面镜反射与体积光束全部强开，直接击穿 **`16.7ms`** 帧时间红线 | 默认画质档严格保持 **`tier1_ibl_aces`**，高阶光影以独立画质开关按需暴露；超重着色器与预告片统一改走确定性离线逐帧捕获 |

---

<a id="ref-astra-opus"></a>
## 4. 前沿编码模型协作规范（GPT-6.3 Astra & Claude Opus 5.6）

* **概念来源（Learn）**：[叙事弧、节拍与分镜表](../learn/07-影视短片专属概念详解.md#film-arc-shotlist) · [纯代码动态图形](../learn/07-影视短片专属概念详解.md#film-mg-beatsync) · [原生音视频感知与多机位旋律剪辑](../learn/07-影视短片专属概念详解.md#film-native-av-multicam) · [单一表演曲线烘焙](../learn/07-影视短片专属概念详解.md#film-baked-performance) · [路径时序降噪与黑帧看门狗](../learn/07-影视短片专属概念详解.md#film-temporal-watchdog) · [逐词时间戳对齐与 HyperFrames](../learn/07-影视短片专属概念详解.md#film-word-alignment-hyperframes) · [核心主张](../learn/05-网页专属概念详解.md#web-spine) · [多 Agent 接口契约与替身桩](../learn/04-浏览器实时运行与性能原理.md#qa-agent-contract-stubs) · [确定性拍图测试台与参考图锚定](../learn/04-浏览器实时运行与性能原理.md#qa-shot-harness-ref-anchor)

### 4.1 2026-12 实测模型能力侧重与步数预算分配

| 模型家族 | 2026-12 实测核心优势 | 推荐任务、关键技巧与注意点 |
| :--- | :--- | :--- |
| **GPT-6.3 Astra** | **原生音视频理解**（最高支持 `512MB` MP4/WebM，不依赖外挂字幕与人工抽帧，可直接听出乐器主旋律、声调起伏、口型同步与混音失衡，执行 **`Multicam Melody Cut`** 多机位旋律剪辑）+ **Persistent Mode** 长程迭代闭环 | 复杂多文件工程、音视频混剪、Blender + FFmpeg 短片流与游戏物理闭环启用 **`XHigh / Max`** 预算；造型要求高的资产优先配合**六视图正交叠绘参考建模**；结尾绑定客观退出口径（Console `0` 报错、零溢出、`<= 16.7ms`） |
| **Claude Opus 5.6** | **空间推理与纯代码视觉生成**：`Claude 3D Builds`（参数化 CAD/CSG）、**`HyperFrames`**（原生 HTML/CSS 视频渲染框架，与 `Remotion / Manim` 并列）、**`Single Baked Performance Track`**（单一表演曲线同源驱动画面与拟音实现帧同步）、**`Temporal Denoising & Chunked Render Watchdog`**（沿轨迹时序降噪，每 `50` 帧重启渲染进程防 Cycles 显存泄漏 + 自动检出并重渲黑帧）、**`Word-Level Forced Alignment`**（口播逐词时间戳精准切镜） | **关键限制与兜底**：无原生视频输入，审片须用 `ffmpeg` 按 **`2 fps`** 抽全尺寸静帧并附 `brief.txt + numbers.csv` 交只读审片；此外**夜景画面容易偏暗糊成一团**，Prompt 必须显式写死 **`Night Readability Floor`（暗场移动端可读底线）** |

### 4.2 `kureakurea01` 与 `Kensei` 实战提示词四步模式

提炼自高成功率开源实战提示词（`kureakurea01` / `Kensei` 模式）：

1. **Explicit Output Route（写死交付路径）**：开头即单选运行方式（真单文件内联 HTML / Vite 本地服务 / `FFmpeg H.264 yuv420p` 视频），不留二义性。
2. **Real Numbers Only（全部使用真实参数）**：用具体十六进制色值、像素/米制尺度、帧率、对比度阈值替代“炫酷/高级/精致”等空词。
3. **`<= 5 行` Plan Before Coding（编码前微规划）**：强制先输出不超过 5 行的 `Spine`、Tokens、目录/节点或 `Shot List` 规划，确认后再落代码。
4. **Adversarial Check（对抗式自检收尾）**：结尾命令模型按故障清单反向复核（检查 CORS、废弃 API、`Z-fighting`、`390×844` 溢出与对比度），发现违例立即原地修完再汇报。

### 4.3 多 Agent 工程契约与确定性可视化自检闭环

提炼自 **`Standing Rain`** 与 **`Afterlight`** 等多房间复杂工程实证的四板斧协作规范：

1. **`TEAM.md` Interface Contract（接口契约先行）**：并行派发多个 Agent 前，先锁定各成员**独占文件目录**、**共享事件总线 Schema**（事件名与字段类型）及**分模块帧预算上限**（例如渲染 / 物理 / 音频各自 ms 配额），严禁多人同时改写同一入口文件。
2. **`?stub=...` Module Stubs（模块替身桩）**：核心依赖模块必须内置 URL 参数替身桩（如 `?stub=audio` 或 `?stub=world`）自动降级为轻量空壳或测试盒，确保音频、关卡、UI 各路 Agent 并行开发验证时互不阻塞。
3. **`shot.mjs` Deterministic Shot Harness（确定性拍图测试台）**：构建统一拍图脚本，强制固定 `1/60s` 步长定位到指定坐标与机位角度拍图，并同屏采集 `Console Error`、Draw Calls、三角面数与当前曝光值；**跨阈值门框两侧 `10μm` 关闭噪点做双帧 `Threshold Pixel-Diff` 回归**，精准抓出跨房间反射闪黑、裁剪跳变与接缝漏光。
4. **Reference-Image Anchoring（参考图锚定）**：造型与美术对齐阶段同时挂载目标参考图或六视图正交叠绘底图（配合固定机位 `shot.mjs` 输出对照），避免模型在多轮迭代后逐步走形偏离原始设计。

---

<a id="ref-qa-rights"></a>
## 5. 开工定义三要素、QA 四重门与版权三查（Define, QA & Rights）

* **概念来源（Learn）**：[核心主张](../learn/05-网页专属概念详解.md#web-spine) · [叙事分段与证据链](../learn/05-网页专属概念详解.md#web-pacing-proof) · [范围冻结](../learn/05-网页专属概念详解.md#web-scope-lock) · [多端输入映射、44px 热区、无障碍与减弱动态](../learn/04-浏览器实时运行与性能原理.md#mobile-a11y) · [空间音频、拟音、底噪与避让](../learn/03-动态节奏与视听物理.md#audio-lifecycle)

### 5.1 Define 开工三要素

* **`Spine`（唯一核心主张）**：1 句话写清产品价值、主题立意或玩法核心。
* **`Proof Chain`（说服证据链）**：固定线性推进秩序：`Hero 主张 → 实时交互/结构演示 → 可测数据实证 → 行动号召`。
* **`Scope Lock`（边界冻结）**：开工即锁死页面数、幻灯片幕数、关卡数或短片总秒数/镜头数。

### 5.2 QA 四重验收门（Quality Gates）

| 验收门 | 核心核验项 | 通过判定标准 |
| :--- | :--- | :--- |
| **1. Smoke（冒烟测试）** | 按钮、3D 拆解/模式切换、一键 `Restart`、静音开关与快捷键均可触发 | `Console Error === 0`、`Page Error === 0`、无未捕获异步异常 |
| **2. Regression（回归检查）** | 对比度计算、`CLS`、`Lorem ipsum` 与虚假数据排查 | `< 18px` 正文/标注 `>= 4.5:1`，大字/控件 `>= 3.0:1`，`CLS === 0`，零占位假词 |
| **3. Device Matrix（设备矩阵）** | 桌面 `1440×900` 与移动 `390×844` 双视口实测 | `scrollWidth <= innerWidth`（`overflowPx === 0`），热区 `>= 44×44px`，支持 `:focus-visible` 与 `prefers-reduced-motion` |
| **4. Profiling（性能剖析）** | 帧时间、`dpr` 与组合渲染真实 Draw Calls | `Frame Time <= 16.7ms`（`60 FPS`），`dpr <= 2`；多 Pass 开启 `renderer.info.autoReset = false` 核验真实批次 |

> **长片 / 复杂演示 / 多房间 3D 增补验收门**：除以上四门外，必须补跑 **`shot.mjs` 确定性拍图**、跨门洞/跨状态阈值 **`10μm` 双帧像素 diff 回归**（排查闪黑与穿模）、**夜景手机端可读复核（`Night Readability Floor`）**，以及**原生音视频混音审查**（响度基准、声画帧同步与失衡检测；无原生视频能力模型改用 `ffmpeg` `2 fps` 全尺寸抽帧 + `brief.txt` + `numbers.csv` 复核）。

### 5.3 公开发布版权合规三查（Rights）

1. **模型、贴图与字体许可（CC0 / CC BY / Font）**：外部 3D 模型、HDRI、纹理及字体必须核实 `CC0`、`CC BY`（按条款署名）或 SIL OFL 等明确商用许可。
2. **音乐与同步权（Sync License / Web Audio）**：禁止擅用商业版权配乐规避 `Sync License` 风险；优先采用 `Web Audio API`、Python `scipy` 程序化合成音效或明确标注 `CC0` 的开源音源。
3. **肖像与商标权（Likeness & Trademarks）**：禁止未经授权生成或商用真实自然人肖像（`Likeness Rights`）与受保护品牌商标。

---

<a id="ref-anti-slop"></a>
## 6. AI 十大可测避坑红线（Anti-Slop Redlines）

* **概念来源（Learn）**：[格式塔亲密性](../learn/01-视觉排版与色彩秩序.md#gestalt) · [接触阴影、偏移与色调映射](../learn/02-三维物体与光影质感.md#shadow-aces) · [GPU 合成属性与零布局偏移](../learn/03-动态节奏与视听物理.md#zero-cls) · [帧时间预算、Draw Calls 与实例化合批](../learn/04-浏览器实时运行与性能原理.md#fps-drawcalls) · [跨源拦截、安全上下文与离线解码陷阱](../learn/04-浏览器实时运行与性能原理.md#delivery-cors)

可直接复制置顶粘贴于 Prompt 约束块：

1. **禁止未指明的紫蓝霓虹渐变与发光粗边框**：无明确题材要求时严禁使用紫蓝赛博霓虹渐变及 `2px` 以上发光描边。
2. **禁止纯黑 `#000000` 底配低对比灰字**：正文与辅助说明（`< 18px`）混合后对比度必须 **`>= 4.5:1`**，大字标题与 UI 控件 **`>= 3.0:1`**。
3. **禁止桌面写死固定宽度**：`< 768px` 必须折叠为单列，`1440×900` 与 `390×844` 下 `scrollWidth <= innerWidth`（`overflowPx === 0`）。
4. **禁止卡片内部 `padding >= gap`**：严格维持卡片内边距 **`<= 20px`**、网格间距 **`>= 32px`**，保证格式塔亲密性 `padding < gap`。
5. **禁止动画修改 `width / height / top / left / margin`**：动效属性严格限定 `transform` 与 `opacity`，确保 **`CLS === 0`**。
6. **禁止 3D 金属/漆面用纯常数 `roughness` 且无 `Bevel`、无 IBL**：必须使用 `RoundedBoxGeometry` 微倒角、程序化 `CanvasTexture` `roughnessMap`、`RoomEnvironment` PMREM 与 `ACESFilmicToneMapping`。
7. **禁止调用已移除的 `PCFSoftShadowMap`、已弃用的 `PostProcessing` 及混写 WebGL2/WebGPU API**：WebGL2 用 `THREE.PCFShadowMap` + `EffectComposer` + `Sky`/`Water`；WebGPU 用 `THREE.RenderPipeline` + `three/tsl` + `SkyMesh`/`WaterMesh`。
8. **禁止循环中创建超过 `10` 个独立相同 `Mesh`**：同构静态/重复体强制合批为 **`THREE.InstancedMesh`**；超过 **`200`** 个高频动态图形/粒子改走 **`Canvas 2D`** 或 **`THREE.Points`**。
9. **禁止共面几何体贴死无偏移**：贴花、标牌与标线相对底面必须保留 **`>= 0.002m`** 法向偏移（或启用 `polygonOffset`），相机 **`near >= 0.1`** 且 **`far / near <= 2000`**。
10. **禁止未交互自动播放音频，且禁止把相对 `importmap` 或未内置 `.wasm` 的外部资产宣称为可双击 `file://` 离线单文件**：`AudioContext` 必须绑定用户首次手势后淡入，右上角配 `>= 44×44px` 静音开关；双击 `file://` 版必须全量内联且零外部网络请求。
