import type { DemoRegistration } from '../types';
import { AutoExposureLab } from './AutoExposureLab';
import { CoyoteTimeLab } from './CoyoteTimeLab';
import { EasingSpringLab } from './EasingSpringLab';
import { GestaltLab } from './GestaltLab';
import { SplitWorldDeckLab } from './SplitWorldDeckLab';
import { StyleGenresLab } from './StyleGenresLab';
import { SurfaceLightLab } from './SurfaceLightLab';
import { TimeDilationViewmodelLab } from './TimeDilationViewmodelLab';
import { TypeScaleLab } from './TypeScaleLab';
import { WcagGlassLab } from './WcagGlassLab';
import { ZeroClsLab } from './ZeroClsLab';

export const DEMO_REGISTRATIONS: readonly DemoRegistration[] = [
  {
    demoId: 'gestalt-lab',
    title: '格式塔间距与 Bento 呼吸感实验室',
    subtitle: '拖动卡片内边距与网格间距，直观感受“卡片粘连”与分组清晰的临界点',
    primaryTermId: 'gestalt',
    relatedAspects: {
      bento: 'bento',
      whitespace: 'rhythm',
    },
    component: GestaltLab,
  },
  {
    demoId: 'type-scale-lab',
    title: '字阶层级与 390px 防溢出实验室',
    subtitle: '调整主次字号倍率并切换窄屏模拟，现场捕捉横向溢出与字阶扁平',
    primaryTermId: 'hierarchy-scale',
    relatedAspects: {
      'grid-overflow': 'mobile-overflow',
    },
    component: TypeScaleLab,
  },
  {
    demoId: 'style-genres-lab',
    title: '视觉流派、60-30-10 与同心圆角实验室',
    subtitle: '同一张界面卡在 Editorial / Swiss / Bento 三流派间实时切换',
    primaryTermId: 'typography-styles',
    relatedAspects: {
      'color-603010': 'palette',
      'asymmetric-radius': 'radius',
      'tonal-hairline': 'elevation',
    },
    component: StyleGenresLab,
  },
  {
    demoId: 'wcag-glass-lab',
    title: 'WCAG 对比度、毛玻璃遮罩与 44px 热区实验室',
    subtitle: '实时计算相对亮度对比度，验证深色遮罩与移动端最小触控热区',
    primaryTermId: 'tokens-wcag-states',
    relatedAspects: {
      'glass-grain': 'glass',
      'mobile-a11y': 'hit-target',
    },
    component: WcagGlassLab,
  },
  {
    demoId: 'easing-spring-lab',
    title: '缓动曲线、可打断弹簧与交错入场实验室',
    subtitle: '点击中途打断，亲手感受弹簧速度守恒与 Stagger 总时长 600ms 红线',
    primaryTermId: 'easing-spring',
    relatedAspects: {
      'stagger-micro': 'stagger',
    },
    component: EasingSpringLab,
  },
  {
    demoId: 'zero-cls-lab',
    title: '零布局偏移 (Zero-CLS) 骨架占位实验室',
    subtitle: '模拟异步图片迟到加载，对比按钮被挤跑误触与固定宽高比稳如泰山',
    primaryTermId: 'zero-cls',
    relatedAspects: {},
    component: ZeroClsLab,
  },
  {
    demoId: 'coyote-time-lab',
    title: '土狼时间、跳跃预输入与打击感实验室',
    subtitle: '按 Space 或点跳跃按钮，实测离崖宽限 100ms 如何彻底消灭“跳过头冤死”',
    primaryTermId: 'game-coyote-buffering',
    relatedAspects: {
      'game-feel': 'juice',
    },
    component: CoyoteTimeLab,
  },
  {
    demoId: 'surface-light-lab',
    title: 'PBR 粗糙度、倒角高光与三点光实验室',
    subtitle: '纯 Canvas 2D 实时着色，一键复现并治愈“死黑塑料盒”',
    primaryTermId: 'pbr-roughness',
    relatedAspects: {
      bevel: 'bevel',
      'ibl-three-point': 'lighting',
      'shadow-aces': 'aces',
    },
    component: SurfaceLightLab,
  },
  {
    demoId: 'auto-exposure-hdr-lab',
    title: '自动曝光适应、探针反弹光与去高光基色实验室',
    subtitle: '亲手验证“不锁曝光做 A/B 对比如何骗过肉眼”，以及探针吃光与去高光磨损',
    primaryTermId: 'auto-exposure-hdr',
    relatedAspects: {
      'light-reflection-probes': 'probes',
      'hybrid-bounce-gi': 'bounce',
      'delit-weathering': 'delit',
    },
    component: AutoExposureLab,
  },
  {
    demoId: 'time-dilation-viewmodel-lab',
    title: '分层时间尺度、独立枪模层与 BVH 碰撞实验室',
    subtitle: '按住/切换 Q 冻结漫天暴雨（2% 流速）而主角满速射穿雨幕，并实测贴墙穿模防御',
    primaryTermId: 'game-time-dilation',
    relatedAspects: {
      'game-viewmodel-layer': 'viewmodel',
      'game-bvh-capsule': 'bvh',
      'bodycam-optics': 'bodycam',
    },
    component: TimeDilationViewmodelLab,
  },
  {
    demoId: 'split-world-deck-lab',
    title: '双世界对比幕帘、影院接管与同源归档实验室',
    subtitle: '拖动分割幕帘对比两个未来，体验自动放映无缝接管、观众分支与打印归档',
    primaryTermId: 'deck-spatial-metaphor-scrubber',
    relatedAspects: {
      'deck-cinema-branching': 'cinema',
      'web-native-scroll-vt': 'scroll-vt',
    },
    component: SplitWorldDeckLab,
  },
];
