---
type: reference
title: Reference 02 · Three.js 实时 3D 与性能规范
summary: 基于 three@0.187.0 源码核实与 Chromium 153 实测的 3D API 边界、渲染预算、双引擎隔离与交付规范。
tags: [reference, threejs, webgl2, webgpu, performance-budget]
domain: 3d
status: external-inference
evidence: mixed
generated:
  by: "repo:okf-v03-hardening"
  at: "2026-12-29T00:00:00Z"
stale_after: "2027-03-28T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
  - id: opus56-astra63-2026-12
    resource: /_sources/claims/opus56-astra63-2026-12.md
  - id: three-r188-compat-note
    resource: /_sources/claims/three-r188-compat-note.md
qmd:
  metadata:
    type: reference
    domain: 3d
    evidence: mixed
    status: external-inference
    tier: reference
    lang: zh-CN
    collection: kb
---

# Reference 02 · Three.js 实时 3D 与性能规范

> **定位**：基于 `three@0.187.0` 源码核实与 `2026-12-18` Chromium 153 无头实测（实验 B / C），给出可执行的 3D API 边界、分级渲染预算、双引擎隔离表与交付环境规则。底层教学见 [Learn 02](../learn/02-三维物体与光影质感.md) 与 [Learn 04](../learn/04-浏览器实时运行与性能原理.md)，术语索引见 [GLOSSARY.md](../GLOSSARY.md)。

---

<a id="ref-r187-api"></a>
## 1. Three.js API 校准、物理尺度与防穿帮规范

> **版本核实声明**：**截至 `2026-12-18`（基于 `three@0.187.0` 源码核实）**。

* **概念来源（Learn）**：[微倒角](../learn/02-三维物体与光影质感.md#bevel) · [干净拓扑与法线校准](../learn/02-三维物体与光影质感.md#topology-normals) · [深度缓冲闪烁防御](../learn/02-三维物体与光影质感.md#z-fighting) · [真实物理尺度与纹素密度](../learn/02-三维物体与光影质感.md#real-scale) · [PBR 与表面微瑕疵](../learn/02-三维物体与光影质感.md#pbr-roughness) · [次表面散射与物理折射](../learn/02-三维物体与光影质感.md#sss-refraction) · [全局光照与环境贴图](../learn/02-三维物体与光影质感.md#ibl-three-point) · [接触阴影、偏移与色调映射](../learn/02-三维物体与光影质感.md#shadow-aces) · [光照探针与反射探针](../learn/02-三维物体与光影质感.md#light-reflection-probes) · [自动曝光适应与原生 HDR](../learn/02-三维物体与光影质感.md#auto-exposure-hdr) · [去高光基色与程序化磨损](../learn/02-三维物体与光影质感.md#delit-weathering) · [透光投影、焦散与参数化 CAD](../learn/06-三维场景专属概念详解.md#world-gobo-caustics-cad) · [第一人称独立视图层](../learn/09-游戏专属概念详解.md#game-viewmodel-layer)

### 1.1 `three@0.187.0` 破坏性变更与废弃 API 对照

| 旧写法 / 误用 API | `three@0.187.0` 源码实况 | 唯一规范替代写法 |
| :--- | :--- | :--- |
| `THREE.PCFSoftShadowMap` | `src/constants.js` 标注 `@deprecated since r186`；`src/renderers/webgl/WebGLShadowMap.js` 运行时打印警告 `PCFSoftShadowMap has been removed. Using PCFShadowMap instead.` 并强制回写 | **`THREE.PCFShadowMap`** + 校准 `light.shadow.bias = -0.0005`、`light.shadow.normalBias = 0.02~0.025` |
| `THREE.PostProcessing` | `src/renderers/common/PostProcessing.js` 标注 `@deprecated since r183`，构造函数打印重命名警告并继承自 `RenderPipeline` | **`new THREE.RenderPipeline(renderer)`**（仅用于 `three/webgpu`） |

> **生态版本演进注记（`three@r188` + `three-mesh-bvh`）**：上述基线基于 `three@0.187.0` 源码实测；`2026-12` 标杆互动案例已演进采用 **`three@r188`** 搭配 **`three-mesh-bvh`** 实现轻量零 WASM 网格加速与胶囊体扫掠碰撞。核心 API 隔离规则（`PCFShadowMap`、`RenderPipeline`、`Sky / SkyMesh`、`Water / WaterMesh`）与 `r187` 保持一致。

### 1.2 几何细节、PBR 质感、IBL 与物理尺度规范

* **微倒角（Micro-Bevel）**：硬表面建筑与工业主体严禁裸用 `BoxGeometry`；必须使用 `RoundedBoxGeometry`（`three/addons/geometries/RoundedBoxGeometry.js`，分段 `3~4`，圆角半径 `0.02~0.06m`）或等价倒角几何以捕捉边缘高光。
* **深度缓冲防闪烁（Z-fighting）**：
  * 共面贴附物（门牌、贴纸、路面标线、窗框面板）必须保持 **`offset >= 0.002m`** 的法向偏移（或显式启用 `polygonOffset`）。
  * 透视相机近裁面 **`near >= 0.1`**（基准实验 `B` 取 `0.25`，`A2` 取 `0.2`），并严格控制视距比 **`far / near <= 2000`**。
* **真实物理尺度、`Texel Density` 与混合角色管线**：
  * 全场景统一 **`1 单位 = 1 米`**（标准门高 `2.1m`、桌高 `0.75m`），相邻物件须校准 **`Texel Density`**（纹素密度，保持贴图 `repeat` 与物理尺寸比例一致）。
  * Blender 导出 `.glb` 前必须执行 **`Apply Scale / Rotation`** 与 **`Recalculate Normals (Outside)`**，清理布尔运算造成的乱序三角面。
  * 复杂生物与写实/动漫角色走 **Tripo 混合管线**：先由 Tripo 等资产工具生成 `.glb / .vrm`，再在代码中完成骨骼绑定驱动、场景打光与物理装配。
* **PBR 微瑕疵、`MeshPhysicalMaterial` 与折射规范**：
  * **`Surface Imperfections`（表面微瑕疵）与 `Roughness Variation`**：严禁金属与漆面仅设置单一常数 `roughness`；单文件工程使用 `256×256` 程序化 `CanvasTexture` 绘制细微拉丝或噪点并开启 `RepeatWrapping` 接入 `roughnessMap`，需要真实几何凹凸时叠加 `Displacement`（置换贴图）。物理基准：金属 `metalness: 0.85~0.95`，非金属 `0.0~0.15`。
  * **`MeshPhysicalMaterial` 高阶光学参数**：
    * **`Subsurface Scattering`（`SSS` 次表面散射）**：皮肤、玉石与叶片使用 `MeshPhysicalMaterial` 的 `thickness` + `attenuationColor` + `transmission`（避免透光半径过大变蜡像）。
    * **`Transmission` 物理折射、`IOR` 与 `Fresnel`（菲涅尔反射）**：玻璃与水体使用 `MeshPhysicalMaterial`，设 `transmission: 0.85~1.0` 及真实折射率 **`ior`（水 `1.33` / 玻璃 `1.5`）**，引擎自动计算随掠射角增强的 `Fresnel` 反射；严禁只调 `opacity: 0.4` 假冒玻璃。
* **`Global Illumination`、三点布光、阴影精度与色调映射**：
  * **`Global Illumination`（全局光照）与 `Light Baking`（离线光影烘焙）**：默认内置 `RoomEnvironment`（`three/addons/environments/RoomEnvironment.js`）经 `PMREMGenerator.fromScene(env, 0.04).texture` 生成 `scene.environment`（`scene.environmentIntensity = 0.85`），生成后立即 `.dispose()` 释放临时资源；静态场景优先在 Blender 中烘焙间接光照与 AO 贴图（`Light Baking`）以零开销替换实时 SSAO。
  * **`Three-Point Lighting`（三点布光）**：暖色主光 **`Key Light`** + 冷色弱辅光 **`Fill Light`** + 强逆向轮廓光 **`Rim Light`**。
  * **阴影分辨率与视锥裁剪**：主光阴影分辨率 **`1024×1024`**（仅核心特写升至 **`2048×2048`**），严格**收紧阴影相机正交视锥（Shadow Camera Frustum）**贴合主体；使用 `THREE.PCFShadowMap` + `shadow.bias: -0.0005` + `shadow.normalBias: 0.02~0.025`。
  * **色调映射**：开启 `renderer.toneMapping = THREE.ACESFilmicToneMapping`，曝光度 `renderer.toneMappingExposure = 1.0~1.1`。
  * **高消耗氛围光效边界**：`Volumetric Fog`（体积雾）、`God Rays`（体积光柱）与 `Vignette`（暗角）不得在实时网页默认强开（详见下方 `tier4` 预算裁决），重度体积光效交由 Blender 离线合成或视频输出。
* **光照探针与反射探针（`Light Probes & Reflection Probes`）**：静态 `Lightmap` 仅覆盖不动的建筑外壳，动态漂浮或移动物体会出现“光影悬浮脱节”盲区；多房间或室外转室内场景须布设光照探针网格与局部环境反射探针（CubeCamera / 预烘焙盒投影），为动态主体实时补齐间接反弹色与局部倒影。
* **自动曝光适应与 WebGPU HDR 输出（`Auto-Exposure / Eye Adaptation & WebGPU HDR`）**：模拟人眼进出亮暗空间的平滑曝光适应可显著提升漫游沉浸感，WebGPU HDR 输出可释放高光宽容度；**验收铁律**：进行反弹光、材质或渲染开关的 **A/B 对比测试时必须锁定固定曝光值**，严防暗部被自动提亮掩盖真实光影差异。
* **去高光基色贴图与程序化磨损遮罩（`Delit Albedo Texture & Procedural Weathering Mask`）**：AI 生图或扫描制备基础纹理时，提示词与工艺必须严格要求**无高光、无定向阴影、无硬砖缝（Delit / Flat Albedo）**；砖缝凹槽、雨痕水渍、墙角青苔与边缘锈迹统一由 Shader 结合世界坐标、法线朝向与结构高度做程序化磨损遮罩驱动，防止接缝重复与“自带假光”穿帮。
* **透光投影遮罩、水底焦散与参数化 CAD（`Gobo Projection, Caustics & Parametric CAD / CSG / Manifold Mesh`）**：彩绘玻璃投影与树叶斑驳影通过灯光 `Gobo` 投影遮罩驱动，浅水底部折射亮斑（Caustics）与玻璃透光优先复用同源图案纹理或法线映射生成；机械结构、精密家具与可 3D 打印资产优先走参数化 CAD / CSG 布尔管线并校验封闭流形网格（Manifold Mesh），消除非流形破面与法线反转。
* **第一人称独立视图层与深度清空（`Viewmodel Layer & Depth Clear`）**：第一人称手臂、武器或手持手电筒必须挂载至独立 **`viewCamera` + `VIEW_LAYER`** 图层（仅 `viewCamera` 渲染该层，防主相机近裁面切断）；每帧先渲染世界场景，再执行 **`renderer.clearDepth()`** 并叠加渲染视图层，彻底消除贴墙转身时的手持物穿模。

---

<a id="ref-tier-budget"></a>
## 2. 五档渲染预算实测与剖析陷阱（Render Tier Budget & Profiling）

> **实测日期与环境**：**`2026-12-18` Chromium 153 实测**（`1440×900`、`dpr = 1`，样本 `B-3d-budget-bench.html`，数据记录 `telemetry_results.json`）。对比双后端：独立显卡 `RTX 4070 Ti D3D11` 与软件光栅兜底 `SwiftShader-SW`。

* **概念来源（Learn）**：[全局光照与环境贴图](../learn/02-三维物体与光影质感.md#ibl-three-point) · [光影烘焙与后处理预算分级](../learn/02-三维物体与光影质感.md#baking-post-budget) · [动静混合实时单次弹射光](../learn/02-三维物体与光影质感.md#hybrid-bounce-gi) · [SVG vs Canvas 2D、`autoReset` 剖析陷阱与预加载](../learn/04-浏览器实时运行与性能原理.md#svg-canvas-preloader)

### 2.1 五档性能消融实测表

| 档位标识（Preset） | 启用图形栈配置 | Draw Calls | 三角面数（Tris） | RTX 4070 Ti 实测 | SwiftShader SW 实测 | 工程定位与使用裁决 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`tier0_raw_pbr`** | 裸 `BoxGeometry` + 单平行光；无 IBL、`roughnessMap`、ACES | `77` | `13,120` | `60 FPS` (`16.67ms`, CPU `1.03ms`) | **`27.5 FPS`** (`36.31ms`, p95 `50ms`, CPU `0.68ms`) | 反面对照组：金属暗部死黑、边缘无高光、塑料感重 |
| **`tier1_ibl_aces`**（**默认推荐档**） | `RoomEnvironment` PMREM + 三点光 + `RoundedBoxGeometry` + `CanvasTexture` `roughnessMap` + `PCFShadowMap` (`1024`) + `ACESFilmicToneMapping`（**零 `EffectComposer`**） | **`77`** | **`54,592`** | **`60 FPS`** (`16.67ms`, p95 `16.8ms`, CPU `1.05ms`) | **`7.9 FPS`** (`126.28ms`, p95 `133.4ms`, CPU `2.6ms`) | **全平台网页与实时交互唯一默认配置**：零 Pass 额外开销且保留原生 MSAA |
| **`tier2_ibl_bloom`** | `tier1` + `EffectComposer`（`HalfFloatType`, `samples: 4`）+ `UnrealBloomPass`（`threshold: 0.92`）+ `OutputPass` | `91` | `54,606` | `59.5 FPS` (`16.81ms`, CPU `1.36ms`) | **`3.1 FPS`** (`318.32ms`, p95 `400ms`, CPU `8.75ms`) | 仅限桌面需自发光溢出的展示页，且须提供关闭开关 |
| **`tier3_ssao512_bloom`** | `tier1` + `EffectComposer` + `SSAOPass(512×512, 16)` + `UnrealBloomPass` + `OutputPass` | `171` | `109,201` | `60 FPS` (`16.67ms`, CPU `1.8ms`) | **`3.4 FPS`** (`298.33ms`, p95 `350.1ms`, CPU `9.42ms`) | 几何重绘翻倍，弱 GPU 不可用；静态场景改走 Blender AO 烘焙 |
| **`tier4_full_ssao_dof_volumetric`**（**禁止默认**） | `tier1` + 全分辨率 `SSAOPass(w, h, 32)` + `UnrealBloomPass` + `BokehPass` + 4 组体积光锥 + `FogExp2` + `2048` 阴影 | **`265`** (`3.44x`) | **`164,306`** (`3.01x`) | `60 FPS` (`16.67ms`, CPU `2.37ms`) | **`1.8 FPS`** (`553.3ms`, p95 `600ms`, **JS 耗时 `19.89ms`**) | **严禁作为浏览器默认栈**：单 JS 提交即超时 16.7ms 红线，光锥易穿模且 DoF 糊掉硬表面边缘；此类效果留给 Blender 离线渲染 |

> **动静混合实时单次弹射光（`Hybrid Baked + Dynamic 1-Bounce GI`）预算边界**：静态主光源保持离线多轮烘焙；手电筒、提灯等移动光源可在 GPU 端做低分辨率单次彩色弹射采样（RSM / VPL 思路）并附带简易墙体遮挡检查以防止隔墙漏光。该特性**不列入 `tier1_ibl_aces` 默认开启项**，须作为可选增强档位预留画质开关，并在弱 GPU / 软件光栅下自动旁路。

### 2.2 Multi-Pass 性能剖析陷阱：`renderer.info.autoReset = false`

`WebGLRenderer` 默认 **`renderer.info.autoReset = true`**，每次执行 `render()` 都会清零 `render.calls`。接入 `EffectComposer` 时，最终的 `OutputPass` 全屏四边形会清掉前序 `RenderPass` / `SSAOPass` / `UnrealBloomPass` 的提交计数，导致监控端读出虚假的 **`drawCalls: 1`**（例如实验样本 `A3` 未关闭 `autoReset` 即只读出 `drawCalls: 1`）。

```javascript
// 初始化时关闭自动清零，每帧组合渲染前手动复位
renderer.info.autoReset = false;

function renderFrame() {
  renderer.info.reset();
  if (composer) composer.render();
  else renderer.render(scene, camera);
  const totalDrawCalls = renderer.info.render.calls;
  const totalTriangles = renderer.info.render.triangles;
}
```

---

<a id="ref-webgl-vs-webgpu"></a>
## 3. WebGL2 与 WebGPU/TSL 引擎接口隔离与降级（API Isolation & Fallback）

* **概念来源（Learn）**：[自定义着色器](../learn/02-三维物体与光影质感.md#custom-shader) · [光线步进与有向距离场](../learn/02-三维物体与光影质感.md#raymarching-sdf) · [光影烘焙与后处理预算分级](../learn/02-三维物体与光影质感.md#baking-post-budget) · [大气散射、水体与风格化](../learn/06-三维场景专属概念详解.md#world-sky-fog) · [动态水体](../learn/06-三维场景专属概念详解.md#world-water)

### 3.1 严格接口隔离对照表（严禁跨引擎混写）

| 功能模块 | WebGL2 路线（`three`） | WebGPU + TSL 路线（`three/webgpu` + `three/tsl`） |
| :--- | :--- | :--- |
| **核心导入** | `import * as THREE from 'three';` | `import * as THREE from 'three/webgpu';`<br>`import { pass, mrt, output, emissive, normalView } from 'three/tsl';` |
| **渲染器实例** | `new THREE.WebGLRenderer({ antialias: true })` | `const renderer = new THREE.WebGPURenderer({ antialias: true });`<br>`await renderer.init();` |
| **后处理管线** | `EffectComposer` + `RenderPass` + `OutputPass`<br>（`three/addons/postprocessing/...`） | **`new THREE.RenderPipeline(renderer)`** + `pass(scene, camera)` + `mrt({ output, emissive, normal: normalView })`（禁用已弃用的 `PostProcessing`） |
| **TSL / Pass 节点** | `UnrealBloomPass` / `SSAOPass` / `BokehPass` | `bloom`（`tsl/display/BloomNode.js`）<br>`ssao`（`tsl/display/SSAONode.js`，默认 **`resolutionScale = 0.5`**，乘以 `.r` 通道：`scenePassColor.mul(aoPass.r)`）<br>`ao`（`GTAONode.js`） / `dof`（`DepthOfFieldNode.js`） |
| **天空与水体** | `Sky`（`three/addons/objects/Sky.js`）<br>`Water`（`three/addons/objects/Water.js`） | `SkyMesh`（`three/addons/objects/SkyMesh.js`）<br>`WaterMesh`（`three/addons/objects/WaterMesh.js`） |
| **自定义着色器** | `ShaderMaterial` / `onBeforeCompile`（GLSL） | `NodeMaterial` `.colorNode` / `.positionNode`（TSL） |

> **光线步进与有向距离场（`Raymarching & SDF`）边界注记**：无三角网格的纯数学 `Raymarching / SDF` 适用于有机融合造型、分形几何、引力弯曲等极小体量特效；其像素着色器计算开销随屏幕面积与步进次数剧增。一旦在目标硬件上实测帧耗 **`> 16.7ms`**（掉破 `60 FPS`），严禁强推给实时网页观众，应缩减最大步进/分辨率或改走下方“确定性离线逐帧捕获”产出稳定视频。

### 3.2 `dxil.dll` 与无适配器 WebGL2 回退实测（实验 `C2`，`2026-12-18`）

* **驱动与环境失败原因**：在 RTX 4070 Ti Windows 实测（`C2_http_webgpu_rtx`）中，Chromium 153 因 **`DynamicLib.Open: dxil.dll Windows Error: 87`**（`EnsureDXCLibraries`）未能初始化 D3D12 WebGPU 适配器；在软件环境（`C2_http_webgpu_fallback`）中报错 `No available adapters.`。两种情况均自动回退至 WebGL2 后端并输出警告：`THREE.WebGPURenderer: WebGPU is not available, running under WebGL2 backend.`。
* **回退性能悬崖**：当 `WebGPURenderer` 落入 `SwiftShader-SW` 回退态运行带 `bloom` 的 `RenderPipeline`（仅 `14` Draw Calls）时，实测帧耗时暴涨至 **`151.82ms`**（p95 `350ms`，仅 **`6.6 FPS`**）；RTX 4070 Ti 回退态维持 `60 FPS`（`16.67ms`）。
* **强制降级逻辑**：`await renderer.init()` 后必须判断 **`const isWebGPU = Boolean(renderer.backend?.isWebGPUBackend)`**；若 `isWebGPU === false`，自动缩减粒子密度、降低半分辨率模糊或旁路 `RenderPipeline` 重节点以守住 `<= 16.7ms` 帧预算。

---

<a id="ref-delivery"></a>
## 4. 三类交付环境兼容与实验 C 错误实录（Delivery Environments）

> **实测日期**：**`2026-12-18` 实验 C 实测**（`1440×900`）。

* **概念来源（Learn）**：[跨源拦截、安全上下文与离线解码陷阱](../learn/04-浏览器实时运行与性能原理.md#delivery-cors) · [确定性离线逐帧捕获](../learn/07-影视短片专属概念详解.md#film-offline-capture)

### 4.1 三条独立交付路线对比

| 交付形态 | 协议与安全上下文 | 允许技术栈 | 严禁混入依赖 |
| :--- | :--- | :--- | :--- |
| **1. 真单文件双击离线** | `file://` 协议<br>`origin: 'null'`<br>`isSecureContext === false` | 全量内联 `<script>` + 内联 WebGL2 / 打包单一内联代码 + 程序化几何 + `CanvasTexture` | **严禁 `<script type="importmap">` 相对路径、`WebGPURenderer`、任何外部 `.glb/.drc/.ktx2/.wasm` 请求** |
| **2. 本地静态服务 / 构建部署** | `http://localhost` / Vite / `HTTPS` | ESM `importmap` 或 Vite 打包 + `WebGLRenderer` + 本地托管 `/draco/` 与 `/basis/` WASM 解码器（须调用 `ktx2Loader.detectSupport(renderer)` 并编写 `.catch()` 程序化兜底）；本地多模块并发实测推荐 Python **`ThreadingHTTPServer`** 或 `Vite`（避免单线程 `python -m http.server` 在并发拉取多模块与 `.wasm` 时阻塞卡顿） | 严禁省略本地解码器目录仅假设在线 CDN 永远可达 |
| **3. WebGPU + TSL 前沿渲染** | 强制 `http://localhost` 或 `HTTPS`（`window.isSecureContext === true`） | `three/webgpu` + `three/tsl` + `RenderPipeline` + `await renderer.init()` + `isWebGPUBackend` 降级保护 | 严禁用于 `file://` 双击离线分发 |

> **确定性离线逐帧捕获（`Offline Deterministic Frame-Stepping Capture`）**：当重度 3D 场景、光线步进着色器或高精光追画面在实时渲染下低于目标帧率（例如仅 `0.5~10 FPS`），却需要交付稳定 `30fps / 60fps` 演示成片时，**严禁依赖实时屏幕录制**（必然出现掉帧卡顿与音画漂移）；应切换为固定时间步长 `t = frame / fps` 确定性逐帧离线落盘为 PNG 序列，再交由 FFmpeg 封装为 `H.264 yuv420p` 成片。

### 4.2 实验 C 实测日志与报错统计表

| 测试用例 | 协议与配置 | Console 报错数 | 失败请求数 | 核心报错实录与运行时表现 |
| :--- | :--- | :--- | :--- | :--- |
| **`C1a_file_importmap`** | `file://` 下用相对 `importmap` | **`4` 条 Error** | **`2` 个** (`net::ERR_FAILED`) | `Access to script at '.../three.module.js' and '.../RoomEnvironment.js' from origin 'null' has been blocked by CORS policy` → `telemetry: null`（直接白屏） |
| **`C2_file_webgpu`** | `file://` 下用 `importmap` + WebGPU | **`6` 条 Error** | **`3` 个** (`net::ERR_FAILED`) | `three.webgpu.js` / `three.tsl.js` / `BloomNode.js` 全遭 CORS 拦截，且 `!navigator.gpu`（`isSecureContext === false`），`telemetry: null` |
| **`C3_http_draco_ktx2_missing`** | `http://127.0.0.1` 缺失 `.drc`/`.ktx2` 与解码器 | **`4` 条 Error** | `0`（XHR/Fetch 404） | `404 (File not found)` ×2 + `DRACO offline fail` + `KTX2 offline fail`；依赖 `.catch()` 程序化几何兜底保住 `60 FPS`，无兜底则模型丢失 |
| **`C1a_http_importmap`** | `http://127.0.0.1` + `importmap` + `RoomEnvironment` | **`0`** | **`0`** | `WebGL2-Procedural-ImportMap` 稳跑 **`60 FPS`**（`4ms` 平均帧耗时，`1` Draw Call） |
| **`C1b_file_inline_webgl2`** | `file://` 真单文件零依赖内联 WebGL2 | **`0`** | **`0`** | `Inline-WebGL2-ZeroDeps` 稳跑 **`60 FPS`**（`16.67ms`，`1` Draw Call） |

---

<a id="ref-instancing"></a>
## 5. 实例化合批、矢量分工与时间步长红线（Instancing & Runtime Budget）

* **概念来源（Learn）**：[帧时间预算、Draw Calls 与实例化合批](../learn/04-浏览器实时运行与性能原理.md#fps-drawcalls) · [门户可见性裁剪与层级距离剔除](../learn/04-浏览器实时运行与性能原理.md#portal-hierarchical-culling) · [SVG vs Canvas 2D、`autoReset` 剖析陷阱与预加载](../learn/04-浏览器实时运行与性能原理.md#svg-canvas-preloader) · [钳位时间步长与固定物理步长](../learn/09-游戏专属概念详解.md#game-timestep) · [网格 BVH 与胶囊体扫掠](../learn/09-游戏专属概念详解.md#game-bvh-capsule) · [分层时间尺度与子弹时间](../learn/09-游戏专属概念详解.md#game-time-dilation)

| 控制项 | 硬性工程规范 | 实测依据与边界值 |
| :--- | :--- | :--- |
| **帧时间预算** | 目标 **`Frame Time <= 16.7ms`**（对应 `60 FPS`） | 桌面游戏动态 Draw Calls 尽量压至 `<= 100` |
| **设备像素比钳位** | 强制 **`renderer.setPixelRatio(Math.min(window.devicePixelRatio \|\| 1, 2))`** | 防止 `3x~4x` 高分屏像素填充率暴涨导致掉帧 |
| **实例化合批（`InstancedMesh`）** | 同类重复网格数量 **`> 10`**（树木/路灯/柱子/石块/砖块）强制使用 `THREE.InstancedMesh` | 实验 `B` 中 `180` 根装饰柱合并后仅占 **`1` 个 Draw Call** |
| **多级细节（`LOD`）** | 远景建筑、山体与高面数道具使用 `THREE.LOD` 按相机距离切换低模几何体 | 避免远景亚像素三角面无效占用光栅化时间 |
| **SVG vs Canvas 2D / Points** | 图标、数据折线与 `stroke-dashoffset` 描边动效用 **`SVG`**；超过 **`200`** 个高频动态图形或粒子强制改用 **`Canvas 2D`** 或 **`THREE.Points` / `InstancedMesh`** | 规避海量 DOM/SVG 节点逐帧样式重算拖垮主线程 |
| **Preloader 预编译揭幕** | 资产装载后在隐藏遮罩下执行 **`renderer.compile(scene, camera)`** 提前编译着色器，就绪后再平滑揭幕 | 消除首次渲染或转场时 Shader 编译引起的瞬时卡顿 |
| **`deltaTime` 钳位与 `Fixed Timestep`** | 动画与位移使用钳位时间增量 **`const dt = Math.min(rawDt, 0.05)`**；物理及碰撞逻辑以固定步长 **`1/60s`** 累加器步进 | 严禁写每帧裸常数累加（如 `x += 5`），确保 `60Hz` 与 `144Hz` 高刷屏运行速度完全一致 |
| **门户裁剪与层级剔除（`Portal Culling / PVS & Hierarchical Distance Culling`）** | 多房间场景基于门洞连接关系裁剪不可见区域（PVS），远处微小碎屑与杂物按屏幕占空比/距离做层级剔除 | 含平面反射镜像相机时，须将门洞裁剪视锥向镜像方向**向下延伸覆盖边界**，严防跨门槛时反射突然闪黑 |
| **网格 BVH 与胶囊体扫掠（`three-mesh-bvh` + `moveCapsule`）** | 复杂建筑静模走 `three-mesh-bvh` 构建加速树实现零 WASM 胶囊体扫掠贴墙滑行与材质标签射线检测 | 免除重型物理 WASM 加载体积，适合脚步材质判断、斜坡楼梯攀爬与轻量第一人称漫游 |
| **分层时间尺度（`Multi-Timescale / Time Dilation`）** | 显式拆离环境时间增量 **`worldDt`** 与主角控制增量 **`playerDt`**，严禁全系统共用单一裸 `dt` | 支持雨滴、碎片与闪电冻结至 `2%` 慢放而主角转向、开火与 UI 保持满速实时响应 |

---

<a id="ref-defg-bench"></a>
## 6. 战区最小原型实测补充（实验 D / E / F / G 与拼装页，`2026-12-19`）

> **实测范围声明**：以下数据均于 **`2026-12-19`** 在本机实测产出（Chromium 153、`RTX 4070 Ti D3D11` / `SwiftShader-SW`、`ffmpeg-9.0-full_build`、`Blender 4.5.10 LTS` CLI 探测）。未实测项（Blender Cycles 长耗时成片、Remotion、Manim、Rapier WASM 刚体）均明确标注未跑端到端基准。

* **概念来源（Learn）**：[实例化合批与 Draw Calls](../learn/04-浏览器实时运行与性能原理.md#fps-drawcalls) · [MP4 `yuv420p` 交付与抽帧](../learn/07-影视短片专属概念详解.md#film-render-spec) · [交互演示与渐进披露](../learn/08-演示文稿专属概念详解.md#deck-explorable) · [固定物理步长与土狼时间](../learn/09-游戏专属概念详解.md#game-timestep)

| 实验样本 | 对照与验收指标 | 实测结果 | 发现与工程备注 |
| :--- | :--- | :--- | :--- |
| **[发令卡拼装页.html](../发令卡拼装页.html)**<br>（`file://` 离线单文件） | 5 大成品切换、互斥冲突计数、双视口溢出、Console 报错 | **`0` Error / `0` Warn**、`1440×900` 与 `390×844` **`overflow = 0`**、5 战区均 **`互斥冲突：0`** | 自动剔除 `[大白话作用]` 后输出 `13~17` 行纯净指令 |
| **`D-world-instancing`**<br>（`120` 棵树 + FBM 地形） | `InstancedMesh` vs 逐个 `Mesh`（`autoReset = false`） | GPU：合批 **`14 DC`**（`23,906` tris）vs 未合批 **`351 DC`**（降幅 **`96%`**），均 `60 FPS (16.67ms)`、`0` Error、`overflow = 0`；SW：`1.4` vs `1.9 FPS`（受首帧阴影/像素填充主导） | 视觉复核首轮抓出 6 块路径石板因未采样 `terrainHeight` 局部陷地，修复后贴合自然；无 `Z-fighting`（`decalOffset = 0.004m`） |
| **`E-film-ffmpeg.py`**<br>（3s `1280×720` `24fps`） | `libx264` + `yuv420p` + `loudnorm` + 6 帧拼图 + `Blender --version` | **`h264 / yuv420p`**、`72` 帧、**`-13.7 LUFS`**、`3×2` 拼图正常；本机探测到 **`Blender 4.5.10 LTS`**（未跑 Cycles 渲染） | Windows 无 `fontconfig` 时 `drawtext` 会报错中断；`loudnorm` 默认升频至 `96kHz`，需显式加 `-ar 48000` |
| **`F-interactive-deck`**<br>（`file://` 5 幕演示） | `←/→/N/G` 快捷键、渐进披露、滑块实时反馈、双视口溢出 | **`0` Error / `0` Warn**、桌面与 `390×844` **`overflow = 0`**、`N` 备注开关与 `3` 步渐进披露均通过 | 滑块实时判别 `padding < gap` 状态即时变色 |
| **`G-playable-game`**<br>（`file://` 灰盒平台关） | `60Hz/120Hz/20Hz` 确定性、`Coyote Time`、`Input Buffering`、一键 `Restart` | **`matched: true`**（三档均 `{x: 250, y: 282.667, jumps: 1}`）；`Coyote`/`Buffer`/`Restart` 全通过；`0` Error、`overflow = 0` | 首轮测试因按帧号而非墙钟触发跳键暴露出测试写法偏差，已校准并加 `FIXED_DT - 1e-9` 浮点容差 |

