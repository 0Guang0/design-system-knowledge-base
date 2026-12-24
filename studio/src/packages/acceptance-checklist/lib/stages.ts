import { getCatalog, type WarzoneId } from '../../kb-catalog';

export type StageId = 'define' | 'skeleton' | 'assets' | 'motion' | 'qa';

export type ChecklistWarzone = 'all' | WarzoneId;

export type CheckItemStatus = 'todo' | 'pass' | 'na';

export interface ChecklistItem {
  readonly id: string;
  readonly title: string;
  readonly metric: string;
  readonly requiredFor: readonly WarzoneId[];
  readonly relatedTermIds: readonly string[];
  readonly referenceSource: string;
}

export interface ChecklistStage {
  readonly id: StageId;
  readonly order: number;
  readonly title: string;
  readonly subtitle: string;
  readonly gateSummary: string;
  readonly items: readonly ChecklistItem[];
}

const catalogWarzoneLabels = new Map(getCatalog().warzones.map((wz) => [wz.id, wz.label]));

export const WARZONE_LABELS: Record<ChecklistWarzone, string> = {
  all: '全部战区',
  web: catalogWarzoneLabels.get('web') ?? 'web',
  world: catalogWarzoneLabels.get('world') ?? 'world',
  film: catalogWarzoneLabels.get('film') ?? 'film',
  deck: catalogWarzoneLabels.get('deck') ?? 'deck',
  game: catalogWarzoneLabels.get('game') ?? 'game',
};

const ALL_WARZONES: readonly WarzoneId[] = ['web', 'world', 'film', 'deck', 'game'];

const CHECKLIST_STAGES: readonly ChecklistStage[] = [
  {
    id: 'define',
    order: 1,
    title: '阶段 1 · 定义与范围冻结',
    subtitle: 'Define & Scope Lock',
    gateSummary: '唯一 Spine、证据链、范围边界、单一风格流派与交付环境全部写死后再编码。',
    items: [
      {
        id: 'define-spine',
        title: 'Spine 唯一核心主张',
        metric: '用 1 句话写清产品价值、主题立意或玩法核心，全篇禁止多条主线相互竞争。',
        requiredFor: ALL_WARZONES,
        relatedTermIds: ['web-spine', 'deck-spine-talktrack'],
        referenceSource: 'reference/03 §1.3 · §5.1',
      },
      {
        id: 'define-proof-chain',
        title: 'Proof Chain 证据链顺序',
        metric: '锁定线性推进顺序：Hero 主张 → 实时交互/结构演示 → 可测数据实证 → 行动号召。',
        requiredFor: ['web', 'deck'],
        relatedTermIds: ['web-pacing-proof'],
        referenceSource: 'reference/03 §1.3 · §5.1',
      },
      {
        id: 'define-scope-lock',
        title: 'Scope Lock 范围冻结与微规划',
        metric: '锁死页面数、关卡数或镜头数/总秒数，编码前先输出 <= 5 行结构/令牌规划或 Shot List。',
        requiredFor: ALL_WARZONES,
        relatedTermIds: ['web-scope-lock', 'film-arc-shotlist'],
        referenceSource: 'reference/03 §1.2 · §1.3 · §5.1',
      },
      {
        id: 'define-style-genre',
        title: '单选 1 个视觉风格流派',
        metric: '严格单选 Precision Dark / Editorial / Minimalist Daylight / Neubrutalism 之一，禁止混搭玻璃模糊与粗黑框硬阴影。',
        requiredFor: ALL_WARZONES,
        relatedTermIds: ['typography-styles', 'color-script'],
        referenceSource: 'reference/01 §1.3 · reference/03 §3',
      },
      {
        id: 'define-delivery-env',
        title: '唯一交付环境写死',
        metric: '在 file:// 单文件全量内联、localhost/Vite 服务与 Blender+FFmpeg 离线 MP4 中三选一写死，杜绝混用相对 importmap 或外链资产。',
        requiredFor: ALL_WARZONES,
        relatedTermIds: ['delivery-cors', 'film-render-spec'],
        referenceSource: 'reference/02 §4.1 · reference/03 §1.1 · §3',
      },
      {
        id: 'define-reference-anchor',
        title: '参考图/六视图锚定与多 Agent 接口契约',
        metric: '复杂 3D/网页先出概念参考图或六视图正交锚定；多模块协作先写独占目录接口契约与 ?stub= 模块替身桩。',
        requiredFor: ['web', 'world', 'film', 'game'],
        relatedTermIds: ['qa-shot-harness-ref-anchor', 'qa-agent-contract-stubs'],
        referenceSource: 'reference/03 §4.1 · §4.3',
      },
    ],
  },
  {
    id: 'skeleton',
    order: 2,
    title: '阶段 2 · 低成本骨架与预演',
    subtitle: 'Skeleton & Previs',
    gateSummary: '先跑通栅格断点、空间密度、首屏信息容量、低采样预演或灰盒核心闭环，再叠材质与动效。',
    items: [
      {
        id: 'skeleton-grid-collapse',
        title: '主容器上限与单列折叠断点',
        metric: '主容器 max-width: 1240px 且不写死桌面固定像素宽，@media (max-width: 767px) 强制折叠为单列（grid-template-columns: 1fr）。',
        requiredFor: ['web', 'deck', 'game'],
        relatedTermIds: ['grid-overflow', 'bento'],
        referenceSource: 'reference/01 §2.1 · reference/03 §6',
      },
      {
        id: 'skeleton-gestalt-spacing',
        title: '格式塔亲密性间距铁律',
        metric: '严格满足 padding <= 20px < gap >= 32px，卡片内部不超过 2 层嵌套结构，正文行宽 <= 60ch。',
        requiredFor: ['web', 'deck'],
        relatedTermIds: ['gestalt', 'whitespace'],
        referenceSource: 'reference/01 §2.1 · reference/03 §6',
      },
      {
        id: 'skeleton-hero-one-idea',
        title: 'Hero 首屏容量与单页单观点',
        metric: '网页 Hero 在 < 100vh 内同时容纳 H1、导语与主 CTA；演示文稿遵循 One Idea Per Slide，讲稿放进 Talk Track 备注。',
        requiredFor: ['web', 'deck'],
        relatedTermIds: ['web-hero-cta', 'deck-one-idea'],
        referenceSource: 'reference/01 §2.1 · reference/03 §2',
      },
      {
        id: 'skeleton-film-animatic',
        title: '短片低采样 Animatic 预演',
        metric: '正式渲染前先跑低分辨率/低采样动态分镜，确认镜头时长、景别递进与叙事节奏。',
        requiredFor: ['film'],
        relatedTermIds: ['film-animatic', 'film-shot-progression'],
        referenceSource: 'reference/03 §1.2 · §1.3 · §2',
      },
      {
        id: 'skeleton-game-graybox',
        title: '游戏 1 关灰盒闭环与一键重开',
        metric: '先用 Grayboxing 灰盒跑通 1 关完整 Core Loop（输入→目标→胜负判定）与一键 Restart，确认手感后再上美术。',
        requiredFor: ['game'],
        relatedTermIds: ['game-grayboxing', 'game-core-loop'],
        referenceSource: 'reference/03 §1.2 · §1.3 · §2',
      },
      {
        id: 'skeleton-deck-cinema-print',
        title: '演示双轨放映、分支状态与同源打印布局',
        metric: '交互演示支持 Auto-Play Cinema 自动放映与点击无缝接管、观众分支状态机，并内置 @media print 静帧 PDF 排版。',
        requiredFor: ['deck'],
        relatedTermIds: ['deck-cinema-branching', 'deck-spatial-metaphor-scrubber'],
        referenceSource: 'reference/01 §4.1 · reference/03 §5.2',
      },
    ],
  },
  {
    id: 'assets',
    order: 3,
    title: '阶段 3 · 资产、尺度与光影',
    subtitle: 'Assets, IBL & Baking',
    gateSummary: '校准微倒角、PBR 粗糙度变化、物理尺度、IBL 三点光与合批隔离，消除塑料感与穿帮。',
    items: [
      {
        id: 'assets-bevel',
        title: '硬表面微倒角（禁用裸 BoxGeometry）',
        metric: '硬表面主体使用 RoundedBoxGeometry（分段 3~4，圆角 0.02~0.06m）或等价倒角，导出前执行 Apply Scale 与法线外翻校准。',
        requiredFor: ['web', 'world', 'film', 'game'],
        relatedTermIds: ['bevel', 'topology-normals'],
        referenceSource: 'reference/02 §1.2 · reference/03 §6',
      },
      {
        id: 'assets-pbr-roughness',
        title: 'PBR 表面微瑕疵 roughnessMap',
        metric: '金属/漆面禁用纯常数 roughness，接入 256×256 程序化或真实 roughnessMap；玻璃/水体用 MeshPhysicalMaterial + transmission + ior（1.5/1.33）。',
        requiredFor: ['web', 'world', 'film', 'game'],
        relatedTermIds: ['pbr-roughness', 'sss-refraction'],
        referenceSource: 'reference/02 §1.2 · reference/03 §6',
      },
      {
        id: 'assets-ibl-aces',
        title: 'RoomEnvironment IBL + 三点光 + ACES',
        metric: '默认采用 tier1_ibl_aces：RoomEnvironment PMREM + Key/Fill/Rim 三点光 + THREE.PCFShadowMap（禁用已移除 PCFSoftShadowMap）+ ACESFilmicToneMapping。',
        requiredFor: ['web', 'world', 'film', 'game'],
        relatedTermIds: ['ibl-three-point', 'shadow-aces'],
        referenceSource: 'reference/02 §1.1 · §1.2 · §2.1',
      },
      {
        id: 'assets-scale-zfighting',
        title: '真实物理尺度与防 Z-fighting 偏置',
        metric: '全场景统一 1 单位 = 1 米，共面贴附物法向偏移 >= 0.002m（或 polygonOffset），相机 near >= 0.1 且 far / near <= 2000。',
        requiredFor: ['world', 'film', 'game'],
        relatedTermIds: ['real-scale', 'z-fighting'],
        referenceSource: 'reference/02 §1.2 · reference/03 §6',
      },
      {
        id: 'assets-instancing-isolation',
        title: '实例化合批与 WebGL2/WebGPU 隔离',
        metric: '> 10 个同类重复网格强制 THREE.InstancedMesh；WebGL2 与 WebGPU/TSL 严禁混写，静态重度 AO/光效优先离线烘焙。',
        requiredFor: ['web', 'world', 'game'],
        relatedTermIds: ['fps-drawcalls', 'baking-post-budget'],
        referenceSource: 'reference/02 §3.1 · §5 · reference/03 §3 · §6',
      },
      {
        id: 'assets-probes-delit-exposure',
        title: '光照/反射探针、去高光基色与曝光锁定',
        metric: '动态物体补齐 Light/Reflection Probes，AI 基色贴图严格无光无影（Delit Albedo），做光影 A/B 对比时锁死 Auto-Exposure。',
        requiredFor: ['world', 'film', 'game'],
        relatedTermIds: ['light-reflection-probes', 'delit-weathering', 'auto-exposure-hdr'],
        referenceSource: 'reference/02 §1.2 · reference/03 §3',
      },
    ],
  },
  {
    id: 'motion',
    order: 4,
    title: '阶段 4 · 动效、剪辑与混音',
    subtitle: 'Motion, Editing & Audio',
    gateSummary: '只动画 GPU 合成属性，保证减弱动态降级、音频手势解锁避让、物理步长稳定与视频编码兼容。',
    items: [
      {
        id: 'motion-gpu-zero-cls',
        title: '仅动画 transform/opacity 且 CLS === 0',
        metric: '禁用 width/height/top/left/margin 动画；通用曲线 cubic-bezier(0.22, 1, 0.36, 1)，微交互 250~450ms，全站 CLS === 0。',
        requiredFor: ['web', 'deck', 'game'],
        relatedTermIds: ['zero-cls', 'easing-spring'],
        referenceSource: 'reference/01 §4.1 · reference/03 §6',
      },
      {
        id: 'motion-reduced-motion',
        title: 'prefers-reduced-motion 双层降级',
        metric: 'CSS 声明 @media (prefers-reduced-motion: reduce) 关闭非必要过渡；JS 命中 matchMedia 时关闭平滑滚动劫持、视差与自动旋转。',
        requiredFor: ['web', 'world', 'deck', 'game'],
        relatedTermIds: ['mobile-a11y', 'stagger-micro'],
        referenceSource: 'reference/01 §4.1 · reference/03 §5.2',
      },
      {
        id: 'motion-web-audio',
        title: 'Web Audio 手势解锁与 -14 LUFS Ducking',
        metric: 'AudioContext 绑定首次 pointerdown/keydown 后平滑淡入（0.3~0.8s），常驻 >= 44×44px 静音键，混音基准 -14 LUFS 并启用语音 Ducking 避让。',
        requiredFor: ALL_WARZONES,
        relatedTermIds: ['audio-lifecycle'],
        referenceSource: 'reference/01 §4.3 · reference/03 §1.3 · §6',
      },
      {
        id: 'motion-game-timestep',
        title: '固定物理步长与手感宽容窗口',
        metric: '物理更新采用 clamped dt <= 0.05 与 1/60s 固定步长累加器确保 60Hz/120Hz 确定性一致，平台跳跃含 Coyote Time（~100ms）与 Input Buffering。',
        requiredFor: ['game'],
        relatedTermIds: ['game-timestep', 'game-coyote-buffering'],
        referenceSource: 'reference/02 §5 · §6 · reference/03 §2',
      },
      {
        id: 'motion-film-edit-encode',
        title: '短片 Match Cut / J/L-cut 与 yuv420p 封装',
        metric: '镜头衔接应用 Match Cut 与 J/L-cut 声画错位；成片封装 H.264 yuv420p（loudnorm 指定 -ar 48000）并至少等间隔抽检 6 帧。',
        requiredFor: ['film'],
        relatedTermIds: ['film-match-jlcut', 'film-render-spec'],
        referenceSource: 'reference/02 §6 · reference/03 §1.3 · §4.1',
      },
      {
        id: 'motion-viewmodel-timescale-av',
        title: '独立视图层、分层时间尺度与单一表演烘焙',
        metric: '第一人称枪模走独立 viewCamera + clearDepth() 防穿墙，子弹时间拆离 worldDt/playerDt，程序化短片用单一表演曲线锁死声画帧同步。',
        requiredFor: ['world', 'film', 'game'],
        relatedTermIds: ['game-viewmodel-layer', 'game-time-dilation', 'film-baked-performance'],
        referenceSource: 'reference/02 §1.2 · §5 · reference/03 §4.1',
      },
    ],
  },
  {
    id: 'qa',
    order: 5,
    title: '阶段 5 · 客观验收与合规',
    subtitle: 'QA Telemetry & Rights',
    gateSummary: '以可机器核验的 Smoke、Regression、Device Matrix、Profiling 四重门与版权三查收尾。',
    items: [
      {
        id: 'qa-smoke',
        title: 'Smoke 冒烟测试零报错',
        metric: '按钮、模式切换、一键 Restart、静音键与快捷键全部可触发；Console Error === 0、Page Error === 0，无未捕获异步异常。',
        requiredFor: ALL_WARZONES,
        relatedTermIds: ['qa-state-feedback', 'state-feedback'],
        referenceSource: 'reference/03 §1.2 · §5.2',
      },
      {
        id: 'qa-regression',
        title: 'Regression 回归与真实文案检查',
        metric: '< 18px 正文/标注实算对比度 >= 4.5:1，大号标题与控件边界 >= 3.0:1，零 Lorem ipsum 与占位假数据。',
        requiredFor: ['web', 'deck', 'game'],
        relatedTermIds: ['tokens-wcag-states', 'web-literal-copy'],
        referenceSource: 'reference/01 §3.1 · reference/03 §5.2',
      },
      {
        id: 'qa-device-matrix',
        title: 'Device Matrix 双视口零溢出与热区',
        metric: '1440×900 与 390×844 下 scrollWidth <= innerWidth（overflowPx === 0），全部可点击热区 >= 44×44px，具显式 :focus-visible 轮廓。',
        requiredFor: ['web', 'world', 'deck', 'game'],
        relatedTermIds: ['grid-overflow', 'mobile-a11y'],
        referenceSource: 'reference/01 §2.1 · §3.2 · reference/03 §5.2',
      },
      {
        id: 'qa-profiling',
        title: 'Profiling 帧时间与真实 Draw Calls 剖析',
        metric: 'Frame Time <= 16.7ms（60 FPS），setPixelRatio 钳位 dpr <= 2；多 Pass 组合渲染关闭 autoReset = false 实测真实 Draw Calls。',
        requiredFor: ['web', 'world', 'game'],
        relatedTermIds: ['fps-drawcalls', 'svg-canvas-preloader'],
        referenceSource: 'reference/02 §2.2 · §5 · reference/03 §5.2',
      },
      {
        id: 'qa-rights',
        title: 'Rights 公开发布版权合规三查',
        metric: '逐项核实：(1) 模型/贴图/HDRI/字体 CC0/CC BY/SIL OFL 许可；(2) 音乐 Sync License（优先 Web Audio 程序化合成）；(3) 肖像与商标权。',
        requiredFor: ALL_WARZONES,
        relatedTermIds: ['delivery-cors'],
        referenceSource: 'reference/03 §1.3 · §5.3',
      },
      {
        id: 'qa-shot-harness-night-av',
        title: '确定性拍图回归、10μm 像素 diff 与音视频复核',
        metric: '运行固定 1/60s 步长拍图测试台（shot.mjs）与跨门框 10μm 像素 diff 防闪烁，短片执行原生音视频或 2fps 抽帧审查并核验暗场手机可读性。',
        requiredFor: ALL_WARZONES,
        relatedTermIds: ['qa-shot-harness-ref-anchor', 'film-native-av-multicam', 'film-word-alignment-hyperframes'],
        referenceSource: 'reference/03 §4.3 · §5.2',
      },
    ],
  },
];

export const VALID_ITEM_IDS: ReadonlySet<string> = new Set(
  CHECKLIST_STAGES.flatMap((stage) => stage.items.map((item) => item.id)),
);

export function listChecklistStages(): readonly ChecklistStage[] {
  return CHECKLIST_STAGES;
}

export function isItemRequiredForWarzone(item: ChecklistItem, warzone: ChecklistWarzone): boolean {
  if (warzone === 'all') {
    return true;
  }
  return item.requiredFor.includes(warzone);
}
