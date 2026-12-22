import type { DemoRegistration } from '../types';
import { CoyoteTimeLab } from './CoyoteTimeLab';
import { EasingSpringLab } from './EasingSpringLab';
import { GestaltLab } from './GestaltLab';
import { StyleGenresLab } from './StyleGenresLab';
import { SurfaceLightLab } from './SurfaceLightLab';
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
];
