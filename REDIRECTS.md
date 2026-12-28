---
type: redirect
title: 历史路径与锚点重定向对照表（REDIRECTS）
summary: 记录 V1 与 V2 历史文档迁移后的旧路径、旧锚点与现行单一老家对照关系。
tags: [redirects, migration, anchors, archive-map]
domain: cross
status: verified
evidence: rule
generated:
  by: "repo:okf-v03-hardening"
  at: "2026-12-24T00:00:00Z"
verified:
  - by: "repo:baseline-2026-12"
    at: "2026-12-24T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
qmd:
  metadata:
    type: redirect
    domain: cross
    evidence: rule
    status: verified
    tier: reference
    lang: zh-CN
    collection: kb
---

# 历史路径与锚点重定向对照表（REDIRECTS）

> **用途**：遵守 `perfect-docs` 的“迁移必留重定向/别名”规范。两批历史备份均完整保留，本表记录每一次搬家后旧路径/旧锚点对应的现行唯一老家（Home）。

---

## 一、 V1 初代 11 份平铺手册（`archive/`）→ 现行分层路径

| 旧文件路径（已归档） | 现行去向 | 拆分说明 |
| :--- | :--- | :--- |
| `archive/00-认知体系框架-4底座5战区.md` | `00-从这里开始.md` | 总地图与中性入口 |
| `archive/01-底座1-平面视觉与界面美学手册.md` | `learn/01-视觉排版与色彩秩序.md · reference/01-视觉布局与无障碍硬指标.md` | 教学原理归 Learn 01，硬指标归 Ref 01 |
| `archive/02-底座2-三维造型材质与光影手册.md` | `learn/02-三维物体与光影质感.md · reference/02-Three.js实时3D与性能规范.md` | 教学原理归 Learn 02，API/实测归 Ref 02 |
| `archive/03-底座3-动态运镜与视听物理手册.md` | `learn/03-动态节奏与视听物理.md · reference/01-视觉布局与无障碍硬指标.md#ref-motion` | 教学原理归 Learn 03，动效/混音数值归 Ref 01 |
| `archive/04-底座4-交互架构与实时图形手册.md` | `learn/04-浏览器实时运行与性能原理.md · reference/02-Three.js实时3D与性能规范.md#ref-instancing` | 教学原理归 Learn 04，预算/交付兼容归 Ref 02 |
| `archive/05-战区5-高阶交互网页手册.md` | `guides/01-制作高阶交互网页.md · learn/05-网页专属概念详解.md` | 剧本发令归 Guides 01，专属概念归 Learn 05 |
| `archive/06-战区6-三维场景与数字空间手册.md` | `guides/02-构建可漫游3D三维场景.md · learn/06-三维场景专属概念详解.md` | 剧本发令归 Guides 02，专属概念归 Learn 06 |
| `archive/07-战区7-影视大片与动态短片手册.md` | `guides/03-制作影视级大片与动态短片.md · learn/07-影视短片专属概念详解.md` | 剧本发令归 Guides 03，专属概念归 Learn 07 |
| `archive/08-战区8-次世代演示文稿与科普手册.md` | `guides/04-制作交互演示文稿与科普.md · learn/08-演示文稿专属概念详解.md` | 剧本发令归 Guides 04，专属概念归 Learn 08 |
| `archive/09-战区9-游戏与可玩模拟手册.md` | `guides/05-开发浏览器可玩小游戏.md · learn/09-游戏专属概念详解.md` | 剧本发令归 Guides 05，专属概念归 Learn 09 |
| `archive/10-总装-提示词组装公式与审美避坑指南.md` | `reference/03-Prompt组装公式与十大红线.md · 发令卡拼装页.html` | 总装公式/红线归 Ref 03，点选拼装归离线 HTML 工具 |

---

## 二、 V2 巨型文件 `learn/05-五大成品专属概念详解.md`（`archive-v2-2026-12-19/`）→ 拆分后 5 份轻量文件（51 个锚点）

| 旧锚点路径（已备份） | 现行锚点路径 |
| :--- | :--- |
| `learn/05-五大成品专属概念详解.md` | `learn/05-网页专属概念详解.md`（及 `06`–`09`） |
| `learn/05-五大成品专属概念详解.md#web-concepts` | `learn/05-网页专属概念详解.md#web-concepts` |
| `learn/05-五大成品专属概念详解.md#web-spine` | `learn/05-网页专属概念详解.md#web-spine` |
| `learn/05-五大成品专属概念详解.md#web-hero-cta` | `learn/05-网页专属概念详解.md#web-hero-cta` |
| `learn/05-五大成品专属概念详解.md#web-pacing-proof` | `learn/05-网页专属概念详解.md#web-pacing-proof` |
| `learn/05-五大成品专属概念详解.md#web-literal-copy` | `learn/05-网页专属概念详解.md#web-literal-copy` |
| `learn/05-五大成品专属概念详解.md#web-scrollytelling` | `learn/05-网页专属概念详解.md#web-scrollytelling` |
| `learn/05-五大成品专属概念详解.md#web-parallax` | `learn/05-网页专属概念详解.md#web-parallax` |
| `learn/05-五大成品专属概念详解.md#web-dom-canvas` | `learn/05-网页专属概念详解.md#web-dom-canvas` |
| `learn/05-五大成品专属概念详解.md#web-spotlight-magnetic` | `learn/05-网页专属概念详解.md#web-spotlight-magnetic` |
| `learn/05-五大成品专属概念详解.md#web-scope-lock` | `learn/05-网页专属概念详解.md#web-scope-lock` |
| `learn/05-五大成品专属概念详解.md#world-concepts` | `learn/06-三维场景专属概念详解.md#world-concepts` |
| `learn/05-五大成品专属概念详解.md#world-terrain` | `learn/06-三维场景专属概念详解.md#world-terrain` |
| `learn/05-五大成品专属概念详解.md#world-fmb-leading` | `learn/06-三维场景专属概念详解.md#world-fmb-leading` |
| `learn/05-五大成品专属概念详解.md#world-set-dressing` | `learn/06-三维场景专属概念详解.md#world-set-dressing` |
| `learn/05-五大成品专属概念详解.md#world-sky-fog` | `learn/06-三维场景专属概念详解.md#world-sky-fog` |
| `learn/05-五大成品专属概念详解.md#world-water` | `learn/06-三维场景专属概念详解.md#world-water` |
| `learn/05-五大成品专属概念详解.md#world-stylized` | `learn/06-三维场景专属概念详解.md#world-stylized` |
| `learn/05-五大成品专属概念详解.md#world-cruise-audio` | `learn/06-三维场景专属概念详解.md#world-cruise-audio` |
| `learn/05-五大成品专属概念详解.md#film-concepts` | `learn/07-影视短片专属概念详解.md#film-concepts` |
| `learn/05-五大成品专属概念详解.md#film-arc-shotlist` | `learn/07-影视短片专属概念详解.md#film-arc-shotlist` |
| `learn/05-五大成品专属概念详解.md#film-animatic` | `learn/07-影视短片专属概念详解.md#film-animatic` |
| `learn/05-五大成品专属概念详解.md#film-shot-progression` | `learn/07-影视短片专属概念详解.md#film-shot-progression` |
| `learn/05-五大成品专属概念详解.md#film-match-jlcut` | `learn/07-影视短片专属概念详解.md#film-match-jlcut` |
| `learn/05-五大成品专属概念详解.md#film-aspect-ratio` | `learn/07-影视短片专属概念详解.md#film-aspect-ratio` |
| `learn/05-五大成品专属概念详解.md#film-agx-aces` | `learn/07-影视短片专属概念详解.md#film-agx-aces` |
| `learn/05-五大成品专属概念详解.md#film-grading-lut` | `learn/07-影视短片专属概念详解.md#film-grading-lut` |
| `learn/05-五大成品专属概念详解.md#film-compositing` | `learn/07-影视短片专属概念详解.md#film-compositing` |
| `learn/05-五大成品专属概念详解.md#film-mg-beatsync` | `learn/07-影视短片专属概念详解.md#film-mg-beatsync` |
| `learn/05-五大成品专属概念详解.md#film-render-spec` | `learn/07-影视短片专属概念详解.md#film-render-spec` |
| `learn/05-五大成品专属概念详解.md#deck-concepts` | `learn/08-演示文稿专属概念详解.md#deck-concepts` |
| `learn/05-五大成品专属概念详解.md#deck-spine-talktrack` | `learn/08-演示文稿专属概念详解.md#deck-spine-talktrack` |
| `learn/05-五大成品专属概念详解.md#deck-one-idea` | `learn/08-演示文稿专属概念详解.md#deck-one-idea` |
| `learn/05-五大成品专属概念详解.md#deck-master-beat` | `learn/08-演示文稿专属概念详解.md#deck-master-beat` |
| `learn/05-五大成品专属概念详解.md#deck-progressive` | `learn/08-演示文稿专属概念详解.md#deck-progressive` |
| `learn/05-五大成品专属概念详解.md#deck-metrics-dataviz` | `learn/08-演示文稿专属概念详解.md#deck-metrics-dataviz` |
| `learn/05-五大成品专属概念详解.md#deck-magic-move` | `learn/08-演示文稿专属概念详解.md#deck-magic-move` |
| `learn/05-五大成品专属概念详解.md#deck-exploded-view` | `learn/08-演示文稿专属概念详解.md#deck-exploded-view` |
| `learn/05-五大成品专属概念详解.md#deck-explorable` | `learn/08-演示文稿专属概念详解.md#deck-explorable` |
| `learn/05-五大成品专属概念详解.md#deck-presenter-controls` | `learn/08-演示文稿专属概念详解.md#deck-presenter-controls` |
| `learn/05-五大成品专属概念详解.md#game-concepts` | `learn/09-游戏专属概念详解.md#game-concepts` |
| `learn/05-五大成品专属概念详解.md#game-core-loop` | `learn/09-游戏专属概念详解.md#game-core-loop` |
| `learn/05-五大成品专属概念详解.md#game-grayboxing` | `learn/09-游戏专属概念详解.md#game-grayboxing` |
| `learn/05-五大成品专属概念详解.md#game-difficulty` | `learn/09-游戏专属概念详解.md#game-difficulty` |
| `learn/05-五大成品专属概念详解.md#game-feel` | `learn/09-游戏专属概念详解.md#game-feel` |
| `learn/05-五大成品专属概念详解.md#game-controller-deadzone` | `learn/09-游戏专属概念详解.md#game-controller-deadzone` |
| `learn/05-五大成品专属概念详解.md#game-coyote-buffering` | `learn/09-游戏专属概念详解.md#game-coyote-buffering` |
| `learn/05-五大成品专属概念详解.md#game-timestep` | `learn/09-游戏专属概念详解.md#game-timestep` |
| `learn/05-五大成品专属概念详解.md#game-collider-ccd` | `learn/09-游戏专属概念详解.md#game-collider-ccd` |
| `learn/05-五大成品专属概念详解.md#game-iframes` | `learn/09-游戏专属概念详解.md#game-iframes` |
| `learn/05-五大成品专属概念详解.md#game-navmesh-steering` | `learn/09-游戏专属概念详解.md#game-navmesh-steering` |
| `learn/05-五大成品专属概念详解.md#game-hud-diegetic` | `learn/09-游戏专属概念详解.md#game-hud-diegetic` |

---

## 三、Studio 工程文档迁入 OpenWiki（2026-12-28）

| 旧文件路径（已归档至 `studio/docs/_archive/`） | 现行去向 |
| :--- | :--- |
| `studio/docs/ARCHITECTURE.md` | `openwiki/architecture/studio-overview.md` |
| `studio/docs/SCHEMA-AND-INTERFACES.md` | `openwiki/architecture/packages-and-schemas.md` |
| `studio/docs/DEVELOPMENT.md` | `openwiki/operations/studio-development.md` |
