import type { WarzoneId } from '../../kb-catalog';

export type CritiqueCategory = 'bad-ui' | 'conflict-prompt' | 'perf-delivery';

export type UiCritiqueSceneType =
  | 'ui-gestalt-overflow'
  | 'ui-genre-contrast'
  | 'ui-hit-cls';

export type PromptCritiqueSceneType =
  | 'prompt-3d-pbr'
  | 'prompt-post-budget'
  | 'prompt-offline-cors'
  | 'prompt-webgpu-zfight'
  | 'prompt-game-feel';

export type CritiqueSceneType = UiCritiqueSceneType | PromptCritiqueSceneType;

export interface CritiqueOption {
  readonly id: string;
  readonly label: string;
  readonly isDefect: boolean;
  readonly explanation: string;
}

export interface CritiqueMetric {
  readonly label: string;
  readonly before: string;
  readonly after: string;
}

interface CritiqueCaseBase {
  readonly id: string;
  readonly title: string;
  readonly warzone: WarzoneId;
  readonly symptomSummary: string;
  readonly fixedPrompt: string;
  readonly metrics: readonly CritiqueMetric[];
  readonly options: readonly CritiqueOption[];
  readonly adjudication: string;
  readonly relatedTermIds: readonly string[];
  readonly referenceSource: string;
}

export type CritiqueCase =
  | (CritiqueCaseBase & {
      readonly category: 'bad-ui';
      readonly sceneType: UiCritiqueSceneType;
    })
  | (CritiqueCaseBase & {
      readonly category: 'conflict-prompt' | 'perf-delivery';
      readonly sceneType: PromptCritiqueSceneType;
      readonly badPrompt: string;
    });

export const CRITIQUE_CASES: readonly CritiqueCase[] = [
  {
    id: 'gestalt-overflow',
    title: '格式塔粘连与移动端 890px 横向溢出',
    category: 'bad-ui',
    warzone: 'web',
    sceneType: 'ui-gestalt-overflow',
    symptomSummary:
      '桌面 1440×900 看似排满整齐，但切到 390×844 手机视口后页面被撑出 890px 横向滚动条，卡片内部留白远大于卡片间距，组内外边界模糊粘连。',
    fixedPrompt:
      '容器使用 max-width: 1240px 与 padding-inline: clamp(20px, 4vw, 48px)；Bento 网格桌面采用 repeat(3, minmax(0, 1fr))，@media (max-width: 767px) 强制折叠为单列；卡片 padding: 18px 严格小于 gap: 36px，保证 1440×900 与 390×844 下 overflowPx === 0。',
    metrics: [
      {
        label: '390×844 横向溢出',
        before: '890px (scrollWidth: 1280px)',
        after: '0px (scrollWidth: 390px)',
      },
      {
        label: 'Gestalt (padding < gap) 违规数',
        before: '3 处 (padding 28px / gap 12px)',
        after: '0 处 (padding 18px / gap 36px)',
      },
      {
        label: '1440×900 溢出',
        before: '0px',
        after: '0px',
      },
    ],
    options: [
      {
        id: 'max-width-1240',
        label: '使用 max-width: 1240px 配合 minmax(0, 1fr) 弹性轨道',
        isDefect: false,
        explanation:
          '这是合规做法：max-width 限制超宽屏行宽，minmax(0, 1fr) 允许网格子项正常收缩而不会撑破视口。',
      },
      {
        id: 'padding-gt-gap',
        label: '卡片 padding: 28px 大于网格 gap: 12px，违反格式塔亲密性',
        isDefect: true,
        explanation:
          '当内边距大于组间间距时，相邻卡片里的元素反而比同卡元素更靠近，视觉分组彻底失效；硬指标要求 padding <= 20px 且严格小于 gap >= 32px。',
      },
      {
        id: 'clamp-block-rhythm',
        label: '板块垂直留白使用 padding-block: clamp(48px, 8vh, 96px)',
        isDefect: false,
        explanation:
          '这是合规做法：使用 clamp() 配合 8px 基准倍数能在桌面与移动端保持一致的垂直节律，不会引发溢出。',
      },
      {
        id: 'fixed-1280-width',
        label: '主容器写死 width: 1280px 且无 < 768px 单列折叠断点',
        isDefect: true,
        explanation:
          '实验 A1 在 390×844 下 scrollWidth 达到 1280px，产生 890px 横向截断；必须改用 max-width + clamp() 内边距并在 < 768px 折叠为 1fr。',
      },
    ],
    adjudication:
      '根因是桌面固定像素宽度与倒置的 padding/gap 比例。唯一解法是容器流式限宽（max-width: 1240px + < 768px 单列折叠）并守住 padding <= 20px < gap >= 32px。',
    relatedTermIds: ['gestalt', 'grid-overflow', 'bento'],
    referenceSource: 'reference/01 §2.1 & §2.2 · reference/03 §6',
  },
  {
    id: 'genre-contrast',
    title: '多流派硬拼与 3.56:1 低对比度脏画面',
    category: 'bad-ui',
    warzone: 'web',
    sceneType: 'ui-genre-contrast',
    symptomSummary:
      '同一屏里同时出现粗黑描边硬阴影、毛玻璃模糊卡片、紫蓝霓虹发光和 8% 斜纹扫描线，正文与辅助文字对比度跌至 3.56:1，阅读吃力。',
    fixedPrompt:
      '严格单选 Precision Dark / Swiss Style 流派：--bg-base: #0E0F12、--bg-surface: #16181D、单支强调色 #E5A93C；边框用 1px rgba(255,255,255,0.09) Hairline Border 与 0.025 静态微颗粒；正文对比度达到 12.97:1，辅助文字 7.48:1。',
    metrics: [
      {
        label: '正文对比度 (< 18px)',
        before: '3.56:1（未过 4.5:1 红线）',
        after: '12.97:1（A2 合规实测）',
      },
      {
        label: '辅助标注 (.muted) 对比度',
        before: '3.56:1（A3 实测失败）',
        after: '7.48:1（A2 合规实测）',
      },
      {
        label: '静态颗粒 / 纹理不透明度',
        before: '0.08（45° 斜纹扫描线）',
        after: '0.025（合规区间 0.02~0.03）',
      },
    ],
    options: [
      {
        id: 'role-based-radius',
        label: '按角色区分圆角：输入框 4px、按钮 6px、卡片 12px',
        isDefect: false,
        explanation:
          '这是合规做法：角色化圆角能建立清晰的控件层级，避免全站统一定死 16px 导致的廉价感。',
      },
      {
        id: 'mixed-genres',
        label: '同屏混搭 Neubrutalism 粗黑框与 Glassmorphism 磨砂及紫蓝霓虹',
        isDefect: true,
        explanation:
          '四大流派严格互斥，跨流派叠放会把视觉层级打碎，且无主题需求的紫蓝霓虹渐变与 >= 2px 发光粗框属于明确禁止项。',
      },
      {
        id: 'low-contrast-pure-black',
        label: '纯黑 #000000 底配低对比浅灰字，正文实测仅 3.56:1',
        isDefect: true,
        explanation:
          'WCAG 2.1 要求 < 18px 正文与辅助标注对比度 >= 4.5:1；暗色基底应选用带冷灰海拔台阶的 #0E0F12 -> #16181D -> #1D2027。',
      },
      {
        id: 'tabular-mono-metrics',
        label: '指标数字使用 ui-monospace 与 tabular-nums 等宽排印',
        isDefect: false,
        explanation:
          '这是合规做法：等宽数字能防止数值刷新时宽度抖动，属于 Precision Dark 的标准排版配置。',
      },
      {
        id: 'heavy-scanline-grain',
        label: '叠加 0.08 不透明度的 45° 斜纹扫描线',
        isDefect: true,
        explanation:
          '实测 A3 的 0.08 斜纹会导致背景脏乱并拉低有效文字对比度；静态 feTurbulence 微颗粒必须控制在 0.02~0.03。',
      },
    ],
    adjudication:
      '根因是未锁死单一风格流派且忽略混合后实际对比度。唯一解法是单选 Precision Dark 令牌体系（#0E0F12 / 1px Hairline / 0.025 微颗粒），实算正文对比度 >= 4.5:1。',
    relatedTermIds: ['typography-styles', 'tokens-wcag-states', 'glass-grain'],
    referenceSource: 'reference/01 §1.2, §1.3 & §3.1 · reference/03 §3 & §6',
  },
  {
    id: 'hit-cls',
    title: '24px 过小热区、Hover 重排跳动与焦点缺失',
    category: 'bad-ui',
    warzone: 'web',
    sceneType: 'ui-hit-cls',
    symptomSummary:
      '手机端按钮只有 24×24px 经常误触；桌面悬停卡片时下方列表跟着上下抖动；按 Tab 键切换时完全看不见当前焦点在哪里。',
    fixedPrompt:
      '所有可点击控件满足 min-width: 44px; min-height: 44px；:hover 仅使用 transform: translateY(-2px) 与边框微亮，:active 使用 transform: scale(0.97)，缓动统一 cubic-bezier(0.22, 1, 0.36, 1) (280ms~320ms)；保留 :focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }，确保 CLS === 0。',
    metrics: [
      {
        label: '小触控热区 (< 44×44px)',
        before: '2 处（24×24px 按钮）',
        after: '0 处（>= 44×44px）',
      },
      {
        label: '累积布局偏移 (CLS)',
        before: '> 0（hover 触发每帧重排）',
        after: '0（A2 实测 cls: 0）',
      },
      {
        label: '动画属性',
        before: 'margin-top / height (CPU 重排)',
        after: 'transform / opacity (GPU 合成层)',
      },
    ],
    options: [
      {
        id: 'tiny-hit-target',
        label: '按钮尺寸仅 24×24px，小于 44×44px 触控热区红线',
        isDefect: true,
        explanation:
          '所有 button/a/input 命中面积必须 >= 44×44px，否则在触屏设备上会出现严重误触与无障碍违规。',
      },
      {
        id: 'ease-out-expo',
        label: '按钮微交互使用 cubic-bezier(0.22, 1, 0.36, 1) 与 280ms 时长',
        isDefect: false,
        explanation:
          '这是合规做法：落在 250ms~450ms 标准微交互区间内，起动利落、收尾柔和，符合 A2 基准参数。',
      },
      {
        id: 'animate-layout-props',
        label: ':hover 动画修改 margin-top 与 height 引发 CLS 与每帧重排',
        isDefect: true,
        explanation:
          '动画严禁触碰 width/height/top/left/margin；必须只动画 GPU 合成层属性 transform 与 opacity 以维持 CLS === 0。',
      },
      {
        id: 'outline-none-no-replacement',
        label: '全局设置 outline: none 且不提供 :focus-visible 替代样式',
        isDefect: true,
        explanation:
          '移除默认焦点框且无替代样式会彻底破坏键盘导航可用性；必须显式声明高对比 :focus-visible 外框。',
      },
    ],
    adjudication:
      '根因是动画触碰了布局几何属性并牺牲了触控/键盘可访问性。唯一解法是热区 >= 44×44px、动效白名单限定 transform/opacity，并补全 :focus-visible 与 :active 五态。',
    relatedTermIds: ['mobile-a11y', 'zero-cls', 'easing-spring'],
    referenceSource: 'reference/01 §3.2 & §4.1 · reference/03 §6',
  },
  {
    id: '3d-pbr-api',
    title: '塑料盒几何、常数粗糙度与已移除阴影 API',
    category: 'conflict-prompt',
    warzone: 'web',
    sceneType: 'prompt-3d-pbr',
    symptomSummary:
      '产品展示页里的金属机箱看起来像廉价塑料方块，暗面死黑、边缘没有高光；控制台还持续报出 PCFSoftShadowMap 已被移除的运行时警告。',
    badPrompt:
      '用 Three.js 写一个金属机箱展示：直接用 BoxGeometry，MeshStandardMaterial({ metalness: 0.9, roughness: 0.3 })，只打一盏 DirectionalLight，阴影用 THREE.PCFSoftShadowMap。',
    fixedPrompt:
      '基于 three@0.187.0：硬表面改用 RoundedBoxGeometry (segments: 3~4, radius: 0.02~0.06m)；用 256×256 程序化 CanvasTexture 生成 roughnessMap (RepeatWrapping) 替代纯常数 roughness；通过 RoomEnvironment + PMREMGenerator 生成 scene.environment (intensity: 0.85) 并及时 .dispose()；开启 ACESFilmicToneMapping 与 THREE.PCFShadowMap (bias: -0.0005, normalBias: 0.02~0.025)。',
    metrics: [
      {
        label: '倒角与几何细节 (Tris)',
        before: '13,120 tris (裸 BoxGeometry)',
        after: '54,592 tris (RoundedBoxGeometry)',
      },
      {
        label: 'Draw Calls 开销对比',
        before: '77 DC (tier0_raw_pbr)',
        after: '77 DC (tier1_ibl_aces，零新增)',
      },
      {
        label: '阴影 API 警告',
        before: 'PCFSoftShadowMap 已移除警告',
        after: '0 警告 (THREE.PCFShadowMap)',
      },
    ],
    options: [
      {
        id: 'raw-box-geometry',
        label: '硬表面主体裸用 BoxGeometry，缺少微倒角捕捉边缘高光',
        isDefect: true,
        explanation:
          '尖锐 90° 数学棱边无法反射环境光高光，必须改用 RoundedBoxGeometry（分段 3~4、半径 0.02~0.06m）建立真实倒角。',
      },
      {
        id: 'constant-roughness-no-ibl',
        label: '仅设常数 roughness: 0.3 且无 RoomEnvironment IBL 环境贴图',
        isDefect: true,
        explanation:
          '金属没有环境贴图反射会直接暗部死黑，纯常数 roughness 会带来塑料感；需接入程序化 CanvasTexture roughnessMap 与 PMREM 环境光。',
      },
      {
        id: 'aces-filmic',
        label: '启用 THREE.ACESFilmicToneMapping（曝光度 1.0~1.1）',
        isDefect: false,
        explanation:
          '这是合规做法：ACES 色调映射能自然滚降高光过曝区间，让金属与布光层次保持真实。',
      },
      {
        id: 'removed-pcf-soft',
        label: '调用 r186 已废弃并在 r187 移除警告的 THREE.PCFSoftShadowMap',
        isDefect: true,
        explanation:
          'three@0.187.0 运行时会强制回写为 PCFShadowMap 并打印警告；规范写法是直接使用 THREE.PCFShadowMap 并校准 bias/normalBias。',
      },
    ],
    adjudication:
      '根因是跳过微倒角、IBL 环境光与材质微瑕疵，同时引用了 three@0.187.0 已移除的阴影枚举。唯一解法是升级到 tier1_ibl_aces 配置（RoundedBoxGeometry + roughnessMap + RoomEnvironment + PCFShadowMap）。',
    relatedTermIds: ['bevel', 'pbr-roughness', 'ibl-three-point', 'shadow-aces'],
    referenceSource: 'reference/02 §1.1, §1.2 & §2.1 · reference/03 §6',
  },
  {
    id: 'post-budget-autoreset',
    title: '60 FPS 承诺与全套重后处理冲突及虚假 1 DC 读数',
    category: 'perf-delivery',
    warzone: 'world',
    sceneType: 'prompt-post-budget',
    symptomSummary:
      'Prompt 同时要求全平台稳跑 60 FPS 和全分辨率 SSAO/DoF/Bloom/体积光锥，结果软件光栅跌至 1.8 FPS，监控面板还因为未关闭 autoReset 错报 drawCalls: 1。',
    badPrompt:
      '构建可漫游 3D 场景：要求在所有设备稳跑 60 FPS (<= 16.7ms)，默认开启 EffectComposer + 全分辨率 SSAOPass + BokehPass + UnrealBloomPass + 4 组体积光锥，并用 renderer.info.render.calls 直接读性能。',
    fixedPrompt:
      '默认采用零 EffectComposer 的 tier1_ibl_aces（77 DC，RTX 60 FPS / SW 7.9 FPS）；静态 AO 与体积光移交 Blender 离线烘焙或视频导出；剖析前初始化 renderer.info.autoReset = false，每帧 render() 前手动调用 renderer.info.reset() 统计真实累计 Draw Calls。',
    metrics: [
      {
        label: '真实累计 Draw Calls',
        before: '265 DC (tier4，暴涨 3.44×)',
        after: '77 DC (tier1_ibl_aces)',
      },
      {
        label: 'SwiftShader SW 帧率与 JS 耗时',
        before: '1.8 FPS (553.3ms, JS 19.89ms)',
        after: '7.9 FPS (126.28ms, CPU 2.6ms)',
      },
      {
        label: '剖析器读数 (autoReset)',
        before: 'drawCalls: 1（OutputPass 清零假象）',
        after: '真实多 Pass 累计 DC',
      },
    ],
    options: [
      {
        id: 'tier4-default-stack',
        label: '默认强开全分辨率 SSAOPass + BokehPass + Bloom + 体积光锥',
        isDefect: true,
        explanation:
          'tier4 实测 Draw Calls 飙升至 265（3.44×）、三角面 164,306（3.01×），SW 仅 1.8 FPS 且 JS 提交 19.89ms 突破 16.7ms 红线；BokehPass 还会糊掉硬表面边缘。',
      },
      {
        id: 'offline-bake-ao',
        label: '静态间接光与 AO 改由 Blender 离线烘焙以替代实时 SSAO',
        isDefect: false,
        explanation:
          '这是合规做法：Light Baking 以零运行时 Pass 开销保留静态阴影遮蔽层次，避免几何重绘翻倍。',
      },
      {
        id: 'autoreset-true-trap',
        label: '保持默认 renderer.info.autoReset = true 统计 EffectComposer 批次',
        isDefect: true,
        explanation:
          '默认 autoReset 会在最后一个 OutputPass 全屏四边形绘制时清零前序计数，导致监控端读出虚假的 drawCalls: 1（如 A3 样本）。',
      },
      {
        id: 'dpr-cap-two',
        label: '钳位 renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))',
        isDefect: false,
        explanation:
          '这是合规做法：限制 DPR <= 2 能防止 3x~4x 高分屏像素填充率暴涨引发掉帧。',
      },
    ],
    adjudication:
      '根因是把离线电影级重后处理强塞进实时网页默认栈，且漏关 autoReset 误判性能。唯一解法是默认锁死 tier1_ibl_aces 并强制 renderer.info.autoReset = false 手动 reset。',
    relatedTermIds: ['baking-post-budget', 'fps-drawcalls', 'svg-canvas-preloader'],
    referenceSource: 'reference/02 §2.1 & §2.2 · reference/03 §3',
  },
  {
    id: 'offline-cors-audio',
    title: 'file:// 双击白屏 CORS 拦截与自动播放音频违规',
    category: 'perf-delivery',
    warzone: 'deck',
    sceneType: 'prompt-offline-cors',
    symptomSummary:
      '宣称可双击打开的单文件演示 HTML 在 file:// 协议下直接白屏报出 4~6 条 CORS 与 ERR_FAILED 错误，且页面加载即尝试播放背景音被拦截又缺乏静音开关。',
    badPrompt:
      '做一个双击 HTML 离线秒开的 3D 交互演示：顶部用相对路径 <script type="importmap"> 引用 three.module.js，加载外部 .drc/.ktx2 模型，页面加载完立刻创建 AudioContext 自动播放背景音乐。',
    fixedPrompt:
      '真单文件双击离线版必须全量内联 JS、程序化几何与 CanvasTexture（严禁相对 importmap、WebGPURenderer 与外部 .drc/.ktx2/.wasm）；若需外部压缩资产则改走 http://localhost / HTTPS 并打包本地解码器与 .catch() 兜底；AudioContext 绑定首次 pointerdown/keydown 手势创建并用 exponentialRampToValueAtTime 平滑淡入，右上角常驻 >= 44×44px 静音按钮。',
    metrics: [
      {
        label: 'file:// Console 报错数',
        before: '4~6 条 Error (CORS 拦截)',
        after: '0 条 (C1b 内联实测)',
      },
      {
        label: '失败网络请求数',
        before: '2~3 个 (net::ERR_FAILED 白屏)',
        after: '0 个 (60 FPS 离线运行)',
      },
      {
        label: '音频生命周期与控制',
        before: '加载即播 / 无静音开关',
        after: '手势解锁淡入 + >= 44×44px 静音键',
      },
    ],
    options: [
      {
        id: 'inline-procedural',
        label: '使用全量内联脚本 + 程序化几何与 CanvasTexture 交付',
        isDefect: false,
        explanation:
          '这是合规做法：实验 C1b 验证纯内联 WebGL2 在 file:// 下可实现 0 Error、0 失败请求、60 FPS 秒开。',
      },
      {
        id: 'file-importmap-external',
        label: '在 file:// 单文件中使用相对 importmap 与外部 .drc/.ktx2 资产',
        isDefect: true,
        explanation:
          'file:// 下 origin 为 null 且 isSecureContext === false，相对 importmap 会被 CORS 策略拦截（C1a 报 4 条、C2 报 6 条 Error 并白屏）；必须全量内联或切到 localhost/HTTPS。',
      },
      {
        id: 'autoplay-no-mute',
        label: '页面加载立即创建 AudioContext 自动播放且无常驻静音开关',
        isDefect: true,
        explanation:
          '违反浏览器自动播放策略与交互音频规范；必须在首次用户手势后创建/resume 并平滑淡入，同时提供 >= 44×44px 静音开关。',
      },
      {
        id: 'local-wasm-fallback',
        label: '本地 HTTP 服务模式下同时提供本地解码器与 .catch() 程序化兜底',
        isDefect: false,
        explanation:
          '这是合规做法：避免依赖外网 CDN，即便压缩资产缺失也能靠兜底几何保住可用性。',
      },
    ],
    adjudication:
      '根因是混淆了 file:// 离线单文件与 localhost/HTTPS 两条交付路线，并违背了音频手势解锁生命周期。唯一解法是按安全上下文严格分流，file:// 版零外链全量内联，音频在手势后淡入并常驻 44×44px 静音键。',
    relatedTermIds: ['delivery-cors', 'audio-lifecycle', 'mobile-a11y'],
    referenceSource: 'reference/02 §4.1 & §4.2 · reference/01 §4.3 · reference/03 §3',
  },
  {
    id: 'webgpu-zfight',
    title: 'WebGL2/WebGPU 混写、回退性能悬崖与共面闪烁',
    category: 'conflict-prompt',
    warzone: 'world',
    sceneType: 'prompt-webgpu-zfight',
    symptomSummary:
      '场景混用了 three/webgpu 与 WebGL2 的 EffectComposer/Sky/Water，且未做 isWebGPUBackend 降级；墙面标牌和路面标线还不停闪烁撕裂。',
    badPrompt:
      'import * as THREE from "three/webgpu"，直接搭配 EffectComposer、Sky、Water 和已弃用的 new THREE.PostProcessing(renderer) 渲染；标牌贴死墙面 0mm 偏移，透视相机 near 设成 0.001 方便贴脸观察。',
    fixedPrompt:
      '严格隔离路线：WebGPU + TSL 使用 new THREE.RenderPipeline(renderer)、SkyMesh、WaterMesh 与 pass()/mrt()，在 await renderer.init() 后检测 renderer.backend?.isWebGPUBackend，回退 WebGL2 时自动降级重节点；共面贴附物保持 >= 0.002m 法向偏移（如实测 0.004m），相机设 near >= 0.1 且 far / near <= 2000。',
    metrics: [
      {
        label: 'WebGPU 回退 SW 帧率 (含 Bloom)',
        before: '6.6 FPS (151.82ms, p95 350ms)',
        after: '检测 isWebGPUBackend 后降级保帧',
      },
      {
        label: '共面贴花法向偏移',
        before: '0m（Z-fighting 闪烁）',
        after: '>= 0.002m（D 样本 0.004m 无闪烁）',
      },
      {
        label: '相机近裁面与视距比',
        before: 'near: 0.001（深度缓冲精度崩塌）',
        after: 'near >= 0.1 且 far / near <= 2000',
      },
    ],
    options: [
      {
        id: 'tsl-ssao-half-res',
        label: 'TSL 中使用 ssao 默认 resolutionScale = 0.5 并乘以 .r 通道',
        isDefect: false,
        explanation:
          '这是合规做法：符合 three/tsl 中 SSAONode.js 的默认半分辨率接口约定，能控制全屏开销。',
      },
      {
        id: 'mix-webgpu-webgl2-api',
        label: 'three/webgpu 混用 EffectComposer、Sky、Water 与弃用的 PostProcessing',
        isDefect: true,
        explanation:
          'WebGL2 与 WebGPU/TSL 接口严格隔离；PostProcessing 在 r183 已弃用并重命名为 RenderPipeline，天空/水体必须改用 SkyMesh 与 WaterMesh。',
      },
      {
        id: 'missing-backend-fallback',
        label: '未检测 renderer.backend?.isWebGPUBackend 即无条件跑重节点管线',
        isDefect: true,
        explanation:
          '实验 C2 实测 Windows dxil.dll 报错或无适配器时会静默回退 WebGL2；若不降级，SwiftShader 下含 bloom 管线仅 6.6 FPS（151.82ms）。',
      },
      {
        id: 'zero-offset-tiny-near',
        label: '贴牌 0mm 贴死墙面且相机 near 设为 0.001',
        isDefect: true,
        explanation:
          '极小 near 会大幅压缩远端深度缓冲精度，配合 0m 共面贴合必发严重 Z-fighting；需保证 offset >= 0.002m、near >= 0.1 且 far / near <= 2000。',
      },
    ],
    adjudication:
      '根因是跨引擎 API 混写、忽略无适配器回退与深度缓冲精度红线。唯一解法是按 WebGL2 / WebGPU 严格隔离管线、加入 isWebGPUBackend 降级，并锁死 offset >= 0.002m 与 near >= 0.1。',
    relatedTermIds: ['z-fighting', 'world-sky-fog', 'world-water', 'custom-shader'],
    referenceSource: 'reference/02 §1.1, §1.2, §3.1 & §3.2 · reference/03 §3 & §6',
  },
  {
    id: 'game-timestep-feel',
    title: '帧率绑定位移、120 个独立树木 Mesh 与像素级僵硬跳跃',
    category: 'conflict-prompt',
    warzone: 'game',
    sceneType: 'prompt-game-feel',
    symptomSummary:
      '144Hz 屏上角色跑得比 60Hz 快两倍多，场景里循环创建 120 棵独立树木拉爆 Draw Calls，且角色脚尖刚离开平台 1 帧就按不出跳跃，手感僵硬。',
    badPrompt:
      '写一个浏览器 3D 平台小游戏：每帧直接写 player.x += 5 移动；用 for 循环创建 120 个独立的 tree Mesh 装饰赛道；跳跃只在 grounded === true 的那一像素帧允许触发。',
    fixedPrompt:
      '位移与物理使用钳位 dt <= 0.05 配合 1/60s 固定时间步长累加器（加 FIXED_DT - 1e-9 浮点容差），确保 20Hz/60Hz/120Hz 结果一致；超过 10 个重复静态物体（120 棵树）强制合批为 THREE.InstancedMesh；加入 100ms Coyote Time、Input Buffering 与一键 Restart 闭环。',
    metrics: [
      {
        label: '120 棵树 Draw Calls',
        before: '351 DC（逐个 Mesh）',
        after: '14 DC（InstancedMesh，降幅 96%）',
      },
      {
        label: '60Hz / 120Hz / 20Hz 物理确定性',
        before: '帧率绑定 (x += 5 速度随刷新率漂移)',
        after: 'matched: true ({x: 250, y: 282.667, jumps: 1})',
      },
      {
        label: '边缘起跳容错窗口',
        before: '0ms（像素级僵硬判定）',
        after: '100ms Coyote Time + Input Buffering',
      },
    ],
    options: [
      {
        id: 'frame-bound-physics',
        label: '每帧用裸常数 player.x += 5 驱动位移与跳跃',
        isDefect: true,
        explanation:
          '未钳位 deltaTime 与固定步长会导致不同刷新率屏幕跑速和跳跃高度完全不一致；必须使用 const dt = Math.min(rawDt, 0.05) + 1/60s 固定步长累加器。',
      },
      {
        id: 'graybox-restart-loop',
        label: '先跑通 1 关灰盒 Core Loop 并提供一键 Restart',
        isDefect: false,
        explanation:
          '这是合规做法：符合 Skeleton Before Polish 原则，先验证可玩性与重开闭环再叠加材质与音效。',
      },
      {
        id: 'no-coyote-buffer',
        label: '离开平台即刻禁止跳跃，缺少 Coyote Time 与输入缓冲',
        isDefect: true,
        explanation:
          '纯像素级判定会让玩家觉得按键“吞帧”；加入 100ms Coyote Time 与 Input Buffering 才能达成可响应的平台跳跃手感。',
      },
      {
        id: '120-individual-meshes',
        label: '循环创建 120 个独立树木 Mesh 未做实例化合批',
        isDefect: true,
        explanation:
          '实验 D 实测未合批 351 DC，改为 InstancedMesh 后降至 14 DC（降幅 96%）；同类静态网格 > 10 个必须合批。',
      },
    ],
    adjudication:
      '根因是跳过时间步长解耦、几何合批与手感宽容度设计。唯一解法是 clamped dt <= 0.05 + 1/60s 固定步长、>10 重复体强制 InstancedMesh，以及 100ms Coyote Time 与 Input Buffering。',
    relatedTermIds: ['game-timestep', 'game-coyote-buffering', 'game-feel', 'fps-drawcalls'],
    referenceSource: 'reference/02 §5 & §6 · reference/03 §1.2 & §2',
  },
];
