---
type: glossary
title: 全库术语中英对照词典（GLOSSARY）
summary: 收录全库中英规范术语、大白话解释及 Learn 详解老家与 Reference 硬指标跳转索引。
tags: [glossary, terminology, bilingual, anchor-index]
domain: cross
status: external-inference
evidence: synthesis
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
    type: glossary
    domain: cross
    evidence: synthesis
    status: external-inference
    tier: reference
    lang: zh-CN
    collection: kb
---

# 全库术语中英对照词典（GLOSSARY）

> **用法**：遇到看不懂的英文缩写或行业名词时按分类在此检索。每个词条只给出**大白话直译 + 唯一详解章节（Learn）+ 对应工程硬标准（Reference）**。

---

## 一、 平面视觉、排版与色彩（对应 Learn 01 & Ref 01）

| 大白话小名 | 规范术语（中 / 英） | 一句话大白话解释 | 详解老家 (`Learn`) | 硬指标 (`Reference`) |
| :--- | :--- | :--- | :--- | :--- |
| 呼吸空白 | **留白与垂直节律** / `Whitespace & Vertical Rhythm` | 板块之间与文字四周刻意留出的空地，靠间距节奏区分“高级画册”与“街头小广告” | [learn/01#whitespace](./learn/01-视觉排版与色彩秩序.md#whitespace) | [ref/01#ref-spacing](./reference/01-视觉布局与无障碍硬指标.md#ref-spacing) |
| 对齐骨架 | **12 列栅格与零溢出** / `12-Column Grid & Zero Overflow` | 像报纸隐形格子一样把板块边缘对齐，并且小屏手机上不出现左右拖动的滚动条 | [learn/01#grid-overflow](./learn/01-视觉排版与色彩秩序.md#grid-overflow) | [ref/01#ref-spacing](./reference/01-视觉布局与无障碍硬指标.md#ref-spacing) |
| 主次大小差 | **视觉层级与字号阶梯** / `Visual Hierarchy & Type Scale` | 用明确的字号倍率、粗细和明暗差，让观众一眼先看标题、再看正文、最后看小注 | [learn/01#hierarchy-scale](./learn/01-视觉排版与色彩秩序.md#hierarchy-scale) | [ref/01#ref-tokens](./reference/01-视觉布局与无障碍硬指标.md#ref-tokens) |
| 拼盘卡片墙 | **便当盒布局** / `Bento Grid` | 像日式便当格一样把大小不一的功能方块严丝合缝拼在一起的展示版式 | [learn/01#bento](./learn/01-视觉排版与色彩秩序.md#bento) | [ref/01#ref-spacing](./reference/01-视觉布局与无障碍硬指标.md#ref-spacing) |
| 内窄外宽铁律 | **格式塔亲密性** / `Gestalt Proximity` | 同一张卡片里面的空隙必须小于卡片与卡片之间的空隙，不然卡片会粘连糊成一团 | [learn/01#gestalt](./learn/01-视觉排版与色彩秩序.md#gestalt) | [ref/01#ref-spacing](./reference/01-视觉布局与无障碍硬指标.md#ref-spacing) |
| 打破居中死板 | **非对称张力与角色圆角** / `Asymmetric Tension & Role-Based Radius` | 不要整页都死板居中对称，按“标签/按钮/大卡片”不同身份分配小中大圆角 | [learn/01#asymmetric-radius](./learn/01-视觉排版与色彩秩序.md#asymmetric-radius) | [ref/01#ref-tokens](./reference/01-视觉布局与无障碍硬指标.md#ref-tokens) |
| 配色比例与冷暖偏移 | **60-30-10 法则与色相偏移** / `60-30-10 & Hue-Rotation` | 底色占六成、容器占三成、亮色点缀只占一成；调明暗时微偏冷暖色相，不掺死黑死白 | [learn/01#color-603010](./learn/01-视觉排版与色彩秩序.md#color-603010) | [ref/01#ref-tokens](./reference/01-视觉布局与无障碍硬指标.md#ref-tokens) |
| 全篇明暗曲线 | **色彩情绪脚本** / `Color Script` | 提前定好从头到尾每一幕或每一屏什么时候压暗聚光、什么时候提亮对比 | [learn/01#color-script](./learn/01-视觉排版与色彩秩序.md#color-script) | — |
| 深灰分层与发丝边 | **灰阶海拔与极细边框** / `Tonal Elevation & Hairline Border` | 用几档带微冷调的深灰区分前后遮挡，并用半透明细白线勾出卡片边 | [learn/01#tonal-hairline](./learn/01-视觉排版与色彩秩序.md#tonal-hairline) | [ref/01#ref-tokens](./reference/01-视觉布局与无障碍硬指标.md#ref-tokens) |
| 磨砂玻璃与印刷质感 | **玻璃拟态与静态颗粒** / `Glassmorphism & Film Grain` | 半透明模糊面板叠加微弱静态颗粒层，去掉纯色网页的廉价电子屏幕塑料感 | [learn/01#glass-grain](./learn/01-视觉排版与色彩秩序.md#glass-grain) | [ref/01#ref-contrast](./reference/01-视觉布局与无障碍硬指标.md#ref-contrast) |
| 字体与四大画风 | **字族搭配与风格流派** / `Typography & Style Genres` | 无衬线、衬线、等宽对齐数字，以及极简暗黑、杂志编辑、极简浅色、新粗野四大画风 | [learn/01#typography-styles](./learn/01-视觉排版与色彩秩序.md#typography-styles) | [ref/01#ref-tokens](./reference/01-视觉布局与无障碍硬指标.md#ref-tokens) |
| 颜色变量表与清晰度 | **设计令牌、WCAG 对比度与完整状态** / `Design Tokens, WCAG & Interactive States` | 集中定义的颜色圆角变量、保障看清字的前后景反差比，以及悬停/焦点/加载/错误全状态 | [learn/01#tokens-wcag-states](./learn/01-视觉排版与色彩秩序.md#tokens-wcag-states) | [ref/01#ref-contrast](./reference/01-视觉布局与无障碍硬指标.md#ref-contrast) |

---

## 二、 三维造型、材质与光影（对应 Learn 02 & Ref 02）

| 大白话小名 | 规范术语（中 / 英） | 一句话大白话解释 | 详解老家 (`Learn`) | 硬指标 (`Reference`) |
| :--- | :--- | :--- | :--- | :--- |
| 边缘抓高光圆弧 | **微倒角** / `Bevel / Chamfer` | 把刀片般尖锐的 90 度直角磨出一丝微小圆角，让边缘能吃住光线亮出一道白边 | [learn/02#bevel](./learn/02-三维物体与光影质感.md#bevel) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| 布线规整与面朝外 | **干净拓扑与法线校准** / `Clean Topology & Normals` | 模型表面网格排得像渔网一样齐整且全部朝外，避免曲面反光黑斑 | [learn/02#topology-normals](./learn/02-三维物体与光影质感.md#topology-normals) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| 贴纸共面不闪雪花 | **深度缓冲闪烁防御** / `Z-fighting` | 防止两块表面贴死重合让显卡分不清谁遮住谁，需留至少 2 毫米偏移 | [learn/02#z-fighting](./learn/02-三维物体与光影质感.md#z-fighting) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| 按真实米尺建模型 | **真实物理尺度与纹素密度** / `Real-World Scale & Texel Density` | 按现实 1 单位等于 1 米建模并保持贴图缩放比例一致，景深与雾气才不失真 | [learn/02#real-scale](./learn/02-三维物体与光影质感.md#real-scale) | — |
| 剪影、切开与零件分组 | **剪影细节、剖面与模块化** / `Silhouette, Cutaway & Modular Kit` | 靠外形起伏显细节、按需要半剖展示内部构造，并按零件编组方便单独调整 | [learn/02#silhouette-cutaway](./learn/02-三维物体与光影质感.md#silhouette-cutaway) | — |
| 打破光滑塑料味 | **PBR 与表面微瑕疵** / `PBR & Roughness Variation` | 结合金属度、环境反射与程序化细微划痕条纹图，让金属和哑光材料长出真实毛孔 | [learn/02#pbr-roughness](./learn/02-三维物体与光影质感.md#pbr-roughness) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| 透光温润与玻璃弯折 | **次表面散射与物理折射** / `SSS & Transmission / IOR / Fresnel` | 模拟皮肤叶片内部透光晕开，以及水/玻璃按真实折射率和斜角产生镜面反光 | [learn/02#sss-refraction](./learn/02-三维物体与光影质感.md#sss-refraction) | — |
| 显卡逐像素手写特效 | **自定义着色器** / `Custom Shader (GLSL / WGSL / TSL)` | 直接写给 GPU 运行的材质小程序，用来造水墨晕染、能量波纹或全息网格 | [learn/02#custom-shader](./learn/02-三维物体与光影质感.md#custom-shader) | [ref/02#ref-webgl-vs-webgpu](./reference/02-Three.js实时3D与性能规范.md#ref-webgl-vs-webgpu) |
| 虚拟摄影棚环绕光 | **全局光照与环境贴图** / `GI, IBL / RoomEnvironment & HDRI` | 在四周支起看不见的全景柔光棚（`RoomEnvironment` 或全景图），配主/辅/轮廓三点光 | [learn/02#ibl-three-point](./learn/02-三维物体与光影质感.md#ibl-three-point) | [ref/02#ref-tier-budget](./reference/02-Three.js实时3D与性能规范.md#ref-tier-budget) |
| 防斑马影子与防过曝 | **接触阴影、偏移与色调映射** / `Contact Shadows, PCFShadowMap & ACES` | 校准阴影偏移消除条纹、禁用已删除旧参数，并用 ACES 防止亮光处白成死块 | [learn/02#shadow-aces](./learn/02-三维物体与光影质感.md#shadow-aces) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| 提前算好光影与防卡分档 | **光影烘焙与后处理预算分级** / `Light/AO Baking & RenderPipeline / EffectComposer` | 静态光影离线算进贴图，实时网页慎开全套 SSAO/DoF/体积光以免帧率雪崩 | [learn/02#baking-post-budget](./learn/02-三维物体与光影质感.md#baking-post-budget) | [ref/02#ref-tier-budget](./reference/02-Three.js实时3D与性能规范.md#ref-tier-budget) |
| 动态吃光与反射探针 | **光照探针与反射探针** / `Light Probes & Reflection Probes` | 在房间内布设光影与环境反射探针网格，让漂浮或移动物体也能吃到真实的间接反弹色与局部倒影 | [learn/02#light-reflection-probes](./learn/02-三维物体与光影质感.md#light-reflection-probes) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| 手电筒实时单次弹射光 | **动静混合实时单次弹射光** / `Hybrid Baked + Dynamic 1-Bounce GI` | 太阳等静光离线烘焙多轮弹射，手电筒等动光在 GPU 低开销估算 1 次彩色反弹并检测墙体遮挡 | [learn/02#hybrid-bounce-gi](./learn/02-三维物体与光影质感.md#hybrid-bounce-gi) | [ref/02#ref-tier-budget](./reference/02-Three.js实时3D与性能规范.md#ref-tier-budget) |
| 瞳孔明暗适应与原生 HDR | **自动曝光适应与原生 HDR 输出** / `Auto-Exposure / Eye Adaptation & WebGPU HDR` | 模拟人眼进出亮暗环境的曝光适应并发挥 HDR 高光宽容度，做 A/B 对比测试时必须锁定曝光 | [learn/02#auto-exposure-hdr](./learn/02-三维物体与光影质感.md#auto-exposure-hdr) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| 无光基色与程序化磨损 | **去高光基色贴图与程序化磨损遮罩** / `Delit Albedo Texture & Procedural Weathering Mask` | 基色图严禁自带高光阴影，把砖缝、雨痕、锈迹与粗糙度变化交给着色器按建筑结构程序化驱动 | [learn/02#delit-weathering](./learn/02-三维物体与光影质感.md#delit-weathering) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| 纯公式无网格光线步进 | **光线步进与有向距离场** / `Raymarching & Signed Distance Fields (SDF)` | 不存三角网格顶点，纯靠数学距离函数步进渲染无限光滑布尔融合、分形地形与光线弯曲特效 | [learn/02#raymarching-sdf](./learn/02-三维物体与光影质感.md#raymarching-sdf) | [ref/02#ref-webgl-vs-webgpu](./reference/02-Three.js实时3D与性能规范.md#ref-webgl-vs-webgpu) |

---

## 三、 动态、运镜与声画物理（对应 Learn 03 & Ref 01）

| 大白话小名 | 规范术语（中 / 英） | 一句话大白话解释 | 详解老家 (`Learn`) | 硬指标 (`Reference`) |
| :--- | :--- | :--- | :--- | :--- |
| 先快后稳刹与物理回弹 | **缓动曲线与弹簧物理** / `Cubic-Bezier & Spring Physics` | 拒绝机器人式死板匀速，用先急后缓数学曲线与高阻尼弹簧赋予物体重量感 | [learn/03#easing-spring](./learn/03-动态节奏与视听物理.md#easing-spring) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| 依次登场与微弹反馈 | **交错序列与微交互** / `Stagger & Micro-interaction` | 卡片像多米诺骨牌间隔几十毫秒相继浮现，点击有细微按压弹性 | [learn/03#stagger-micro](./learn/03-动态节奏与视听物理.md#stagger-micro) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| 动画不挤偏旁边排版 | **GPU 合成属性与零布局偏移** / `transform/opacity only & Zero CLS` | 动效只改位移缩放和透明度，绝不改宽高边距导致页面重排乱跳 | [learn/03#zero-cls](./learn/03-动态节奏与视听物理.md#zero-cls) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| 蓄力、惯性与踩实地面 | **预备动作、跟随重叠与反向动力学** / `Anticipation, Follow-through & IK/FK` | 起跳先蓄力、刹停后披风滞后飘动、双脚用 IK 钉死地面不滑冰 | [learn/03#character-motion](./learn/03-动态节奏与视听物理.md#character-motion) | — |
| 导演调度与镜头虚化 | **场面调度、运镜与对焦转移** / `Staging, Orbit/Dolly, DoF & Rack Focus` | 设计机位走线、推拉环绕与长焦虚化，主动把观众视线从前景拉向主角 | [learn/03#camera-staging](./learn/03-动态节奏与视听物理.md#camera-staging) | — |
| 微尘雨雪风场与飘动 | **粒子系统、风场与布料模拟** / `Particle System, Noise Wind & Cloth Sim` | 用单批微粒与数学噪声风场营造空气流动，带动衣物旗帜自然摆动 | [learn/03#fx-sim](./learn/03-动态节奏与视听物理.md#fx-sim) | — |
| 互动后才出声的立体音效 | **空间音频、拟音、底噪与避让** / `Web Audio, Foley, Room Tone & Ducking` | 纯代码合成三维方位音效和日常拟音，点击后才淡入且说话时自动压低背景乐 | [learn/03#audio-lifecycle](./learn/03-动态节奏与视听物理.md#audio-lifecycle) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| 胸挂镜畸变水滴与真实步幅晃动 | **实拍镜头光学瑕疵与位移耦合步幅** / `Body-Cam Optics & Collision-Coupled Head-Bob` | 加入微广角畸变、镜面水滴与呼吸感，并按碰撞后真实移动距离触发脚步声与落脚顿挫 | [learn/03#bodycam-optics](./learn/03-动态节奏与视听物理.md#bodycam-optics) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| 隔墙听声与动态分辨率自检 | **声学门洞与动态分辨率自检** / `Acoustic Portal, Room-to-Room Reverb & Dynamic Resolution` | 隔着门洞听见隔壁衰减声源并随房间切换混响，同时提供 4K 屏像素上限与动态分辨率档位 | [learn/03#acoustic-portal](./learn/03-动态节奏与视听物理.md#acoustic-portal) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |

---

## 四、 交互、性能预算与本地兼容（对应 Learn 04 & Ref 02）

| 大白话小名 | 规范术语（中 / 英） | 一句话大白话解释 | 详解老家 (`Learn`) | 硬指标 (`Reference`) |
| :--- | :--- | :--- | :--- | :--- |
| 状态不打架与百毫秒响应 | **用户旅程、可点暗示、状态机与即时反馈** / `Journey, Affordance, State Machine & 100ms Feedback` | 用严谨状态开关防狂点错乱，让按钮一眼看出能点且瞬间给出确认 | [learn/04#state-feedback](./learn/04-浏览器实时运行与性能原理.md#state-feedback) | — |
| 手机能点住与照顾不晕 3D | **多端输入映射、44px 热区、无障碍与减弱动态** / `Input Mapping, a11y & prefers-reduced-motion` | 适配键盘与拇指安全尺寸，允许关闭剧烈晃动并保证 `Tab` 键全站通行 | [learn/04#mobile-a11y](./learn/04-浏览器实时运行与性能原理.md#mobile-a11y) | [ref/01#ref-contrast](./reference/01-视觉布局与无障碍硬指标.md#ref-contrast) |
| 显卡点名次数与 60 帧红线 | **帧时间预算、Draw Calls 与实例化合批** / `16.7ms Budget, Draw Calls, InstancedMesh & LOD` | 几千棵树合并成一次向显卡点名绘制，让每一帧都死守 16.7 毫秒以内 | [learn/04#fps-drawcalls](./learn/04-浏览器实时运行与性能原理.md#fps-drawcalls) | [ref/02#ref-instancing](./reference/02-Three.js实时3D与性能规范.md#ref-instancing) |
| 矢量图、统计假象与开场加载 | **SVG vs Canvas 2D、`autoReset` 剖析陷阱与预加载** / `SVG/Canvas, renderer.info & Preloader` | 海量微粒走 Canvas、多通道后处理关闭自动清零再测 Draw Calls、资产编好再揭幕 | [learn/04#svg-canvas-preloader](./learn/04-浏览器实时运行与性能原理.md#svg-canvas-preloader) | [ref/02#ref-tier-budget](./reference/02-Three.js实时3D与性能规范.md#ref-tier-budget) |
| 为什么双击网页会报错黑屏 | **跨源拦截、安全上下文与离线解码陷阱** / `file:// CORS, WebGPU isSecureContext & Draco/KTX2` | 解释为何双击单文件无法跑相对 `importmap`/WebGPU/未内置 `.wasm`，给出三条清晰打开方式 | [learn/04#delivery-cors](./learn/04-浏览器实时运行与性能原理.md#delivery-cors) | [ref/02#ref-delivery](./reference/02-Three.js实时3D与性能规范.md#ref-delivery) |
| 跨房门洞裁剪与百万碎屑剔除 | **门户可见性裁剪与层级距离剔除** / `Portal Culling (PVS) & Hierarchical Distance Culling` | 按房间门洞屏蔽不可见区域、按屏幕大小剔除远处微碎屑，并延伸反射门洞视锥防跨门槛闪烁 | [learn/04#portal-hierarchical-culling](./learn/04-浏览器实时运行与性能原理.md#portal-hierarchical-culling) | [ref/02#ref-instancing](./reference/02-Three.js实时3D与性能规范.md#ref-instancing) |

---

## 五、 五大战区专属核心词（对应 Learn 05 & Guides 01–05）

| 所属战区 | 大白话小名 | 规范术语（中 / 英） | 一句话大白话解释 | 详解老家 (`Learn`) | 硬指标 (`Reference`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **网页** | 全站一句话主旨 | **核心主张** / `Spine` | 观众看完必须记住的唯一核心定位句 | [learn/05#web-spine](./learn/05-网页专属概念详解.md#web-spine) | [ref/03#ref-formula](./reference/03-Prompt组装公式与十大红线.md#ref-formula) |
| **网页** | 第一眼门面与按钮 | **首屏视觉与行动号召** / `Hero Section & CTA` | 打开无需滚轮即可看清主标题与关键引导按钮 | [learn/05#web-hero-cta](./learn/05-网页专属概念详解.md#web-hero-cta) | [ref/01#ref-spacing](./reference/01-视觉布局与无障碍硬指标.md#ref-spacing) |
| **网页** | 分段节奏与说服链 | **叙事分段与证据链** / `Section Pacing & Proof Chain` | 主张→交互演示→指标背书→行动的推进逻辑 | [learn/05#web-pacing-proof](./learn/05-网页专属概念详解.md#web-pacing-proof) | [ref/03#ref-qa-rights](./reference/03-Prompt组装公式与十大红线.md#ref-qa-rights) |
| **网页** | 杜绝假字与虚高数字 | **真实内容约束** / `Literal Copy` | 用真实规格与显式示例替代 Lorem ipsum 与 99.9% 假数据 | [learn/05#web-literal-copy](./learn/05-网页专属概念详解.md#web-literal-copy) | [ref/03#ref-anti-slop](./reference/03-Prompt组装公式与十大红线.md#ref-anti-slop) |
| **网页** | 滚轮驱动 3D 拆解 | **滚动叙事与惯性同步** / `Scrollytelling (Lenis + GSAP Ticker)` | 让阻尼滚轮与 GSAP 动画共用一个时钟并关闭滞后平滑 | [learn/05#web-scrollytelling](./learn/05-网页专属概念详解.md#web-scrollytelling) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| **网页** | 前后景错速流动 | **视差滚动** / `Parallax Scrolling` | 用纯 GPU `translate3d` 让前景装饰与背景微错位 | [learn/05#web-parallax](./learn/05-网页专属概念详解.md#web-parallax) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| **网页** | 文字 HTML、特效 Canvas | **DOM 与 Canvas 混合架构** / `DOM + Canvas Hybrid` | 文字可复制读屏、3D 在底层或侧栏画布同步渲染 | [learn/05#web-dom-canvas](./learn/05-网页专属概念详解.md#web-dom-canvas) | [ref/01#ref-contrast](./reference/01-视觉布局与无障碍硬指标.md#ref-contrast) |
| **网页** | 鼠标聚光与微磁吸 | **光标聚光灯与磁吸按钮** / `Cursor Spotlight & Magnetic Button` | 卡片边缘跟鼠标微亮、主按钮克制微偏，保留原生光标 | [learn/05#web-spotlight-magnetic](./learn/05-网页专属概念详解.md#web-spotlight-magnetic) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| **网页** | 锁死数量不加戏 | **范围冻结与逐段精修** / `Scope Lock & Section-by-Section` | 先定死要做哪几屏与先出 5 行结构规划，逐块修改不重头推翻 | [learn/05#web-scope-lock](./learn/05-网页专属概念详解.md#web-scope-lock) | [ref/03#ref-formula](./reference/03-Prompt组装公式与十大红线.md#ref-formula) |
| **网页** | 零插件原生滚动动画与视图转场 | **原生视图过渡与 CSS 滚动驱动动画** / `View Transitions API & CSS Scroll-Driven Animations` | 用浏览器原生 `animation-timeline` 与 `startViewTransition` 在合成线程零插件跑丝滑转场与滚动动效 | [learn/05#web-native-scroll-vt](./learn/05-网页专属概念详解.md#web-native-scroll-vt) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| **场景** | 算法造地形山脉 | **程序化与 FBM 高度图** / `Procedural FBM/Simplex Heightmap` | 叠加多层噪声生成起伏山地并按坡度用实例散播树木 | [learn/05#world-terrain](./learn/06-三维场景专属概念详解.md#world-terrain) | [ref/02#ref-instancing](./reference/02-Three.js实时3D与性能规范.md#ref-instancing) |
| **场景** | 远近层次与道路视线 | **前中远景与视线引导** / `F/M/B Layers & Leading Lines` | 布置近景框景、中景建筑与远山雾化，用光/路引视线到主角 | [learn/05#world-fmb-leading](./learn/06-三维场景专属概念详解.md#world-fmb-leading) | — |
| **场景** | 杂物磨损与真实生活感 | **环境叙事与场景布景** / `Environmental Storytelling & Set Dressing` | 墙角青苔水渍与按米制比例摆设的街头细节 | [learn/05#world-set-dressing](./learn/06-三维场景专属概念详解.md#world-set-dressing) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| **场景** | 天色大气与远山空气雾 | **大气散射天空与指数雾** / `Sky vs SkyMesh & FogExp2` | WebGL2 用 Sky、WebGPU 用 SkyMesh，配低浓度雾过渡地平线 | [learn/05#world-sky-fog](./learn/06-三维场景专属概念详解.md#world-sky-fog) | [ref/02#ref-webgl-vs-webgpu](./reference/02-Three.js实时3D与性能规范.md#ref-webgl-vs-webgpu) |
| **场景** | 动态水波与雨滴涟漪 | **动态水体与涟漪** / `Water vs WaterMesh & Rain Ripples` | 法线波纹配天光倒影，WebGL2 与 WebGPU 类严格隔离 | [learn/05#world-water](./learn/06-三维场景专属概念详解.md#world-water) | [ref/02#ref-webgl-vs-webgpu](./reference/02-Three.js实时3D与性能规范.md#ref-webgl-vs-webgpu) |
| **场景** | 水墨、卡通与低多边形 | **风格化渲染** / `Stylized (Toon / Ink-wash / Low-Poly)` | 简化明暗阶梯或墨迹描边，禁止写实贴图与纯平卡通混搭 | [learn/05#world-stylized](./learn/06-三维场景专属概念详解.md#world-stylized) | [ref/03#ref-conflicts](./reference/03-Prompt组装公式与十大红线.md#ref-conflicts) |
| **场景** | 导览与自由飞行双模式 | **巡航/漫游切换与声景** / `Cruise / Free Roam & Ambient Soundscape` | 自动轨道观景或切换 WASD 漫游，配环境风/雨空间音频 | [learn/05#world-cruise-audio](./learn/06-三维场景专属概念详解.md#world-cruise-audio) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| **场景** | 彩窗投影、水底焦散与参数化实体 | **透光投影遮罩、水底焦散与参数化 CAD** / `Gobo Projection, Caustics & Parametric CAD / CSG` | 用同源图案驱动彩绘玻璃透光投影与水底折射光斑，或以参数化 CSG 产出精确可打印流形实体 | [learn/06#world-gobo-caustics-cad](./learn/06-三维场景专属概念详解.md#world-gobo-caustics-cad) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| **短片** | 故事线与逐镜清单 | **叙事弧、节拍与分镜表** / `Narrative Arc, Beat Sheet & Shot List` | 开工前先拆清每镜时长、机位、主体和简短字幕 | [learn/05#film-arc-shotlist](./learn/07-影视短片专属概念详解.md#film-arc-shotlist) | [ref/03#ref-formula](./reference/03-Prompt组装公式与十大红线.md#ref-formula) |
| **短片** | 低清草图先对节奏 | **动态分镜预演** / `Animatic & Previs` | 用低采样快渲或灰盒提前核对镜头切换时长，省算力防返工 | [learn/05#film-animatic](./learn/07-影视短片专属概念详解.md#film-animatic) | [ref/03#ref-formula](./reference/03-Prompt组装公式与十大红线.md#ref-formula) |
| **短片** | 远景建世界、特写看材质 | **景别递进** / `Shot Progression (Establishing Shot / Medium / Close-up)` | 定场远景 → 中景交互 → 大特写交替推进，避免单一机位 | [learn/05#film-shot-progression](./learn/07-影视短片专属概念详解.md#film-shot-progression) | — |
| **短片** | 形状接镜与声音先入 | **匹配剪辑、J/L-cut 与叠化** / `Match Cut, J-cut / L-cut & Cross Dissolve` | 靠相似轮廓接两镜，或让下段声效提前 0.4s 牵引切镜 | [learn/05#film-match-jlcut](./learn/07-影视短片专属概念详解.md#film-match-jlcut) | — |
| **短片** | 院线黑边电影画幅 | **电影画幅比** / `Cinema Aspect Ratio (2.39:1 / 16:9)` | 宽银幕 2.39:1 或标准 16:9 锁定构图安全区 | [learn/05#film-aspect-ratio](./learn/07-影视短片专属概念详解.md#film-aspect-ratio) | — |
| **短片** | 护住亮部不过曝 | **电影色彩管理** / `AgX / ACES` | 让高饱和强光自然滚降成柔和乳白，不死白断层 | [learn/05#film-agx-aces](./learn/07-影视短片专属概念详解.md#film-agx-aces) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| **短片** | 统一全片胶片情绪色调 | **一二级调色与查找表** / `Primary & Secondary Color Grading & LUT` | 先拉全局暗/亮对比，再局部护肤色或调天色 | [learn/05#film-grading-lut](./learn/07-影视短片专属概念详解.md#film-grading-lut) | — |
| **短片** | 光雾景深分层微调 | **分层合成与渲染通道** / `Compositing & Render Passes` | 导出 Z Depth / Mist / Glossy 等通道后期调光，免重渲全片 | [learn/05#film-compositing](./learn/07-影视短片专属概念详解.md#film-compositing) | — |
| **短片** | 纯代码写 MG 踩点短片 | **动态图形与节奏卡点** / `Motion Graphics (Remotion / Manim) & Beat Sync` | 按精确帧号渲染 React 或数学公式动画，字幕踩鼓点 | [learn/05#film-mg-beatsync](./learn/07-影视短片专属概念详解.md#film-mg-beatsync) | [ref/03#ref-astra-opus](./reference/03-Prompt组装公式与十大红线.md#ref-astra-opus) |
| **短片** | 标准 MP4 与抽帧防穿帮 | **交付规格与抽帧自检** / `Render Spec (H.264 yuv420p) & Frame-Sampling Audit` | 封装全平台播得动的 yuv420p MP4 并等间隔抽帧自查穿模 | [learn/05#film-render-spec](./learn/07-影视短片专属概念详解.md#film-render-spec) | — |
| **短片** | 听旋律自动切多机位与原生音视频理解 | **原生音视频感知与多机位旋律剪辑** / `Native Audio-Video Understanding & Multicam Melody Cut` | 直接以音视频 token 听出主旋律、口型与背景音，驱动代码按乐器段落自动切换多机位 | [learn/07#film-native-av-multicam](./learn/07-影视短片专属概念详解.md#film-native-av-multicam) | [ref/03#ref-astra-opus](./reference/03-Prompt组装公式与十大红线.md#ref-astra-opus) |
| **短片** | 一条表演曲线同时驱动画面与拟音 | **单一表演曲线烘焙与帧锁定声画同步** / `Single Baked Performance Track (Frame-Locked Audio/Video)` | 提前烘焙眼位、焦距与步态为唯一轨迹文件，画面渲染与代码拟音共用同源数据实现零漂移踩帧 | [learn/07#film-baked-performance](./learn/07-影视短片专属概念详解.md#film-baked-performance) | [ref/03#ref-astra-opus](./reference/03-Prompt组装公式与十大红线.md#ref-astra-opus) |
| **短片** | 重特效卡顿时的确定性逐帧录母带 | **确定性离线逐帧捕获转成片** / `Offline Deterministic Frame-Stepping Capture` | 重度着色器实时掉帧时不靠录屏，改按固定步长逐帧离线渲染再由 FFmpeg 封装稳定 60fps 成片 | [learn/07#film-offline-capture](./learn/07-影视短片专属概念详解.md#film-offline-capture) | [ref/02#ref-delivery](./reference/02-Three.js实时3D与性能规范.md#ref-delivery) |
| **短片** | 防闪烁路径降噪与防黑块分段重渲 | **路径时序降噪与分批渲染黑帧看门狗** / `Temporal Denoising & Chunked Render Watchdog` | 沿相机轨迹做时序降噪消油画闪烁，每 50 帧重启渲染进程并自动检出丢弃显存溢出黑帧 | [learn/07#film-temporal-watchdog](./learn/07-影视短片专属概念详解.md#film-temporal-watchdog) | [ref/03#ref-astra-opus](./reference/03-Prompt组装公式与十大红线.md#ref-astra-opus) |
| **短片** | 说哪词切哪帧、HTML视频与暗场底线 | **逐词时间戳对齐、HyperFrames 与暗场可读底线** / `Word-Level Forced Alignment, HyperFrames & Night Readability Floor` | 按口播逐词时间戳切画面、用 HyperFrames 渲染 HTML 视频，并写死夜景在手机端不黑糊的底线 | [learn/07#film-word-alignment-hyperframes](./learn/07-影视短片专属概念详解.md#film-word-alignment-hyperframes) | [ref/03#ref-astra-opus](./reference/03-Prompt组装公式与十大红线.md#ref-astra-opus) |
| **演示** | 演讲主心骨与隐藏备注 | **讲稿线与备注抽屉** / `Spine, Proof Chain & Talk Track` | 屏幕只放视觉证据，讲者逐字台词放 `N` 键备注栏 | [learn/05#deck-spine-talktrack](./learn/08-演示文稿专属概念详解.md#deck-spine-talktrack) | [ref/03#ref-qa-rights](./reference/03-Prompt组装公式与十大红线.md#ref-qa-rights) |
| **演示** | 一页只讲透一件事 | **一页一核心与结论标题** / `One Idea Per Slide & Action Title` | 顶部一句话直接说结论，正文限 <= 45 字拒绝 Bullet Points 墙 | [learn/05#deck-one-idea](./learn/08-演示文稿专属概念详解.md#deck-one-idea) | [ref/01#ref-spacing](./reference/01-视觉布局与无障碍硬指标.md#ref-spacing) |
| **演示** | 统一骨架与翻页呼吸 | **幻灯片母版与逐页节拍** / `Master Layout & Page Beat` | 复用 3~4 套母版对齐标题锚点，快节奏数据页与深挖页交替 | [learn/05#deck-master-beat](./learn/08-演示文稿专属概念详解.md#deck-master-beat) | [ref/01#ref-spacing](./reference/01-视觉布局与无障碍硬指标.md#ref-spacing) |
| **演示** | 复杂图分步剥开高亮 | **渐进式披露** / `Progressive Disclosure` | 先 30% 透明显全貌，按键逐个点亮当前逻辑步 | [learn/05#deck-progressive](./learn/08-演示文稿专属概念详解.md#deck-progressive) | — |
| **演示** | 大号指标与干净图表 | **数据焦点与图表降噪** / `Hero Metrics & Clean DataViz` | 超大等宽数字突出重点，剥除多余坐标轴与网格杂线 | [learn/05#deck-metrics-dataviz](./learn/08-演示文稿专属概念详解.md#deck-metrics-dataviz) | [ref/01#ref-tokens](./reference/01-视觉布局与无障碍硬指标.md#ref-tokens) |
| **演示** | 上页元素丝滑变下页主角 | **神奇移动与空间变形** / `Magic Move / Spatial Morph` | 共用元素 ID 平滑缩放位移过渡，消除生硬黑切 | [learn/05#deck-magic-move](./learn/08-演示文稿专属概念详解.md#deck-magic-move) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| **演示** | 三维模型在空中层层拆开 | **3D 爆炸拆解图与悬浮标注** / `3D Exploded View & HTML Callouts` | 沿纵轴拉开结构层，DOM 标签投影对齐且永不模糊 | [learn/05#deck-exploded-view](./learn/08-演示文稿专属概念详解.md#deck-exploded-view) | [ref/02#ref-tier-budget](./reference/02-Three.js实时3D与性能规范.md#ref-tier-budget) |
| **演示** | 拖滑块亲眼看到公式变 | **交互式原理演练** / `Interactive Simulation / Explorable Explanation` | 提供 2~3 个参数滑块，右侧实时重绘物理/公式变化 | [learn/05#deck-explorable](./learn/08-演示文稿专属概念详解.md#deck-explorable) | — |
| **演示** | 键盘全控与网页/.pptx 选型 | **演讲者控制与交付载体** / `Presenter Controls & Web vs .pptx` | 方向键/`G`/`N`/`F` 快捷操控，分享文件选静态或 Web 现场直演 | [learn/05#deck-presenter-controls](./learn/08-演示文稿专属概念详解.md#deck-presenter-controls) | — |
| **演示** | 像电影自动演又可随时接管分支的PPT | **影院自动放映、交互接管与分支叙事状态机** / `Auto-Play Cinema Mode, Interactive Takeover & Branching State` | 平时像电影自动推进镜头，随时可点停接手操作，观众选择写入状态机改变后续幕内容与路由 | [learn/08#deck-cinema-branching](./learn/08-演示文稿专属概念详解.md#deck-cinema-branching) | [ref/03#ref-qa-rights](./reference/03-Prompt组装公式与十大红线.md#ref-qa-rights) |
| **演示** | 破墙跨尺度隐喻、双世界幕帘与舞台讲稿 | **跨尺度空间隐喻、双世界对比幕帘与同源 PDF 导出** / `Scale-Escalation Metaphor, Split-World Scrubber & Print-Safe Export` | 用破墙高塔/递增多米诺/拖拽对比幕帘讲透量级，讲稿带舞台停顿指令并配 `@media print` 静帧归档 | [learn/08#deck-spatial-metaphor-scrubber](./learn/08-演示文稿专属概念详解.md#deck-spatial-metaphor-scrubber) | [ref/01#ref-motion](./reference/01-视觉布局与无障碍硬指标.md#ref-motion) |
| **游戏** | 目标奖励与不刷新秒重开 | **核心循环与一键重开** / `Core Loop & Instant Restart` | 起终点闭环配不刷新重开，消灭只能原地瞎逛的空壳场景 | [learn/05#game-core-loop](./learn/09-游戏专属概念详解.md#game-core-loop) | — |
| **游戏** | 先跑灰盒关卡再穿皮肤 | **灰盒原型测试先行** / `Grayboxing First` | 纯灰方块验证跳跃距离与弯道通顺后再贴纹理特效 | [learn/05#game-grayboxing](./learn/09-游戏专属概念详解.md#game-grayboxing) | [ref/03#ref-formula](./reference/03-Prompt组装公式与十大红线.md#ref-formula) |
| **游戏** | 波浪节奏不劝退不无聊 | **难度曲线与数值平衡** / `Difficulty Curve & Balance` | 前 20 秒安全熟悉，随后波浪加压并保证视野反应距离 | [learn/05#game-difficulty](./learn/09-游戏专属概念详解.md#game-difficulty) | — |
| **游戏** | 击中手感与高速视野拉伸 | **打击感（顿帧/微震/动态 FOV）** / `Game Feel ("Juice"：Hitstop, Screen Shake, FOV)` | 40ms 顿帧、衰减震屏、火花与加速拉宽视角放大冲刺爽感 | [learn/05#game-feel](./learn/09-游戏专属概念详解.md#game-feel) | — |
| **游戏** | 过弯侧倾与防相机瞎晃 | **控制器调校与相机死区** / `Controller Tuning (Banking) & Camera Deadzone` | 转向压弯倾斜并让主角微动在死区内不触发全局相机抖动 | [learn/05#game-controller-deadzone](./learn/09-游戏专属概念详解.md#game-controller-deadzone) | — |
| **游戏** | 差半步不冤死与早按有效 | **土狼时间与输入缓冲** / `Coyote Time (100ms) & Input Buffering (120ms)` | 补偿人类神经延迟，悬崖边缘宽限与落地前提前按键缓存 | [learn/05#game-coyote-buffering](./learn/09-游戏专属概念详解.md#game-coyote-buffering) | — |
| **游戏** | 60Hz 与 144Hz 速度一致 | **钳位帧时间与固定物理步长** / `clamped deltaTime & Fixed Timestep (1/60s)` | 位移乘 `Math.min(dt, 0.05)`、物理走 1/60s 累加器防高刷加速 | [learn/05#game-timestep](./learn/09-游戏专属概念详解.md#game-timestep) | [ref/02#ref-instancing](./reference/02-Three.js实时3D与性能规范.md#ref-instancing) |
| **游戏** | 撞墙不穿模与真实物理倒塌 | **碰撞体与连续碰撞检测** / `Collider, Hitbox, Rapier & CCD` | 精确绑定碰撞盒并开启连续穿透预测（CCD）防止高速飞出墙外 | [learn/05#game-collider-ccd](./learn/09-游戏专属概念详解.md#game-collider-ccd) | — |
| **游戏** | 被撞闪烁保命不瞬间暴毙 | **无敌帧保护窗口** / `Invincibility Frames / i-frames (0.8s)` | 受击后半透明闪烁免疫连续每帧扣血，留出反应脱离时间 | [learn/05#game-iframes](./learn/09-游戏专属概念详解.md#game-iframes) | — |
| **游戏** | 怪物或 NPC 绕柱追人不卡墙 | **导航网格与转向避障** / `NavMesh & Steering` | 基于地图通行网格或射线避障寻路，不卡死在柱子角落 | [learn/05#game-navmesh-steering](./learn/09-游戏专属概念详解.md#game-navmesh-steering) | — |
| **游戏** | 不挡视野的仪表与地面提示 | **抬头显示与内嵌界面** / `HUD & Diegetic UI` | 等宽数字HUD 退守四角，状态尽量做进车尾灯与地面光圈 | [learn/05#game-hud-diegetic](./learn/09-游戏专属概念详解.md#game-hud-diegetic) | [ref/01#ref-contrast](./reference/01-视觉布局与无障碍硬指标.md#ref-contrast) |
| **游戏** | 枪模独立防穿墙渲染层 | **第一人称独立视图层与深度清空** / `Viewmodel Layer & Depth Clear` | 把第一人称手臂武器挂在独立相机与图层，渲染完世界清空深度缓冲再叠画，彻底防止贴墙穿模 | [learn/09#game-viewmodel-layer](./learn/09-游戏专属概念详解.md#game-viewmodel-layer) | [ref/02#ref-r187-api](./reference/02-Three.js实时3D与性能规范.md#ref-r187-api) |
| **游戏** | 世界冻结而主角满速的子弹时间 | **分层时间尺度与子弹时间** / `Multi-Timescale / Time Dilation` | 将全局时间拆分为环境 `worldDt` 与主角 `playerDt`，实现雨滴闪电冻结 2% 而玩家照常射击的奇观 | [learn/09#game-time-dilation](./learn/09-游戏专属概念详解.md#game-time-dilation) | [ref/02#ref-instancing](./reference/02-Three.js实时3D与性能规范.md#ref-instancing) |
| **游戏** | 零重引擎的平滑贴墙滑行碰撞 | **网格 BVH 加速与胶囊体扫掠碰撞** / `Mesh BVH & Capsule Sweep (three-mesh-bvh)` | 无需重型 WASM 物理引擎，用 `three-mesh-bvh` 对复杂建筑建加速树实现平滑贴墙滑行与材质射线 | [learn/09#game-bvh-capsule](./learn/09-游戏专属概念详解.md#game-bvh-capsule) | [ref/02#ref-instancing](./reference/02-Three.js实时3D与性能规范.md#ref-instancing) |
| **验收** | 上线前全按钮走一遍 | **冒烟测试、回归与设备矩阵** / `Smoke Test, Regression & Device Matrix` | 核对入口无报错、`1440×900` 与 `390×844` 无溢出且合规授权 | [learn/04#state-feedback](./learn/04-浏览器实时运行与性能原理.md#state-feedback) | [ref/03#ref-qa-rights](./reference/03-Prompt组装公式与十大红线.md#ref-qa-rights) |
| **验收** | 多智能体分工契约与不互相卡死的替身桩 | **多 Agent 接口契约与模块替身桩** / `Interface Contract & Module Stubs (?stub=...)` | 先写独占文件与事件总线契约并内置 `?stub=` 自动降级替身，多 Agent 并行开发互不阻塞 | [learn/04#qa-agent-contract-stubs](./learn/04-浏览器实时运行与性能原理.md#qa-agent-contract-stubs) | [ref/03#ref-astra-opus](./reference/03-Prompt组装公式与十大红线.md#ref-astra-opus) |
| **验收** | 固定步长拍图回归与参考图六视图锚定 | **确定性拍图测试台、像素差分回归与参考图/六视图锚定** / `Deterministic Shot Harness, Threshold Pixel-Diff & Reference Anchoring` | 用固定步长拍图脚本、门框 10 微米像素 diff 回归与参考图/六视图正交叠绘闭环根治闪烁与走形 | [learn/04#qa-shot-harness-ref-anchor](./learn/04-浏览器实时运行与性能原理.md#qa-shot-harness-ref-anchor) | [ref/03#ref-qa-rights](./reference/03-Prompt组装公式与十大红线.md#ref-qa-rights) |
