---
type: claim
title: three@r188 / three-mesh-bvh / HyperFrames 兼容性与性能待核验注记
summary: 将涉及 three@r188、three-mesh-bvh 与 HyperFrames 的兼容性与性能表述显式标记为 not-checked，等待相对 three@0.187.0 基线的受控 A/B 测试。
tags: [claim-card, verification, three-r188, three-mesh-bvh, hyperframes]
domain: 3d
status: not-checked
evidence: material
generated:
  by: "repo:okf-v03-hardening"
  at: "2026-12-28T00:00:00Z"
stale_after: "2027-03-28T00:00:00Z"
sources:
  - id: repo-baseline-2026-12
    resource: /_sources/raw/repo-baseline-2026-12.md
    locator: "§1"
qmd:
  metadata:
    lang: zh-CN
    collection: sources
---

# three@r188 / three-mesh-bvh / HyperFrames 兼容性与性能待核验注记

**核验说明**：登记日期 `2026-12-28`。对照仓内基线快照 [`repo-baseline-2026-12`](../raw/repo-baseline-2026-12.md)（SHA-256: `96d308f354ca29e1f977df9e327fdc74146cf7b621d9d8be2be48f7dc065f209`）与 [reference/02-Three.js实时3D与性能规范.md](../../reference/02-Three.js实时3D与性能规范.md)。本仓库目前仅完成 `three@0.187.0` 源码核实与 `2026-12-18` Chromium 153 基线记录；下列三项技术断言均**尚未**进行受控 A/B 基准测试，禁止作为已验证性能数据对外引用。

**状态词定义**：
- `verified`：已指向一手来源或本地可复现实测。
- `external-inference`：基于外部资料或合理机制推导，尚未在本仓库实测。
- `not-checked`：尚未核验，禁止当作既定事实对外引用。
- `needs-human`：存在歧义、主观权衡或外部权限依赖，需人工确认。

---

## 1. `three@r188` 与 `three@0.187.0` 的 API 隔离与渲染行为一致性

- "核心 API 隔离规则（PCFShadowMap、RenderPipeline、Sky / SkyMesh、Water / WaterMesh）与 r187 保持一致。"（[reference/02-Three.js实时3D与性能规范.md](../../reference/02-Three.js实时3D与性能规范.md#ref-r187-api) §1.1 注记）

**依赖规范**：[reference/02-Three.js实时3D与性能规范.md](../../reference/02-Three.js实时3D与性能规范.md#ref-r187-api)  
**核验记录**：未核验。原因：本仓库未安装或存档 `three@0.188.x` 源码包，亦未运行与 `three@0.187.0` 的导出名及 WebGL2/WebGPU 渲染对比测试。  
**状态**：`not-checked`  
**Safe version（安全表述）**：当前仓库已核实的 Three.js 基线版本为 `three@0.187.0`；`three@r188` 的导出名与 API 隔离一致性待在本仓库执行版本对照与受控 A/B 测试后再行升级标记。

---

## 2. `three-mesh-bvh` + `moveCapsule` 的零 WASM 性能与加载体积优势

- "免除重型物理 WASM 加载体积，适合脚步材质判断、斜坡楼梯攀爬与轻量第一人称漫游"（[reference/02-Three.js实时3D与性能规范.md](../../reference/02-Three.js实时3D与性能规范.md) §160 行）

**依赖规范**：[reference/02-Three.js实时3D与性能规范.md](../../reference/02-Three.js实时3D与性能规范.md)  
**核验记录**：未核验。原因：本仓库未开展 `three-mesh-bvh` 相对 `three@0.187.0` 基线（或 Rapier WASM）的构建体积、BVH 构建耗时、帧时间（`ms`）及斜坡防穿模回归基准测试。  
**状态**：`not-checked`  
**Safe version（安全表述）**：`three-mesh-bvh` 可作为轻量网格碰撞与射线查询候选方案，但其具体包体收益、建树耗时与帧时间表现尚待本仓库完成受控 A/B 基准测试，暂不引用未测数值。

---

## 3. `HyperFrames` 原生 HTML/CSS 渲染 MP4 管线效率与兼容性

- "HyperFrames（Apache-2.0）：在 Remotion（React）与 Manim（Python）之外，新增开源原生 HTML/CSS 代码渲染 MP4 框架 HyperFrames，适合直接用现代网页布局与动画排版高效生产科普短片。"（[learn/07-影视短片专属概念详解.md](../../learn/07-影视短片专属概念详解.md#film-word-alignment-hyperframes) 与 [reference/03-Prompt组装公式与十大红线.md](../../reference/03-Prompt组装公式与十大红线.md#ref-astra-opus) §4.1）

**依赖规范**：[reference/03-Prompt组装公式与十大红线.md](../../reference/03-Prompt组装公式与十大红线.md#ref-astra-opus)  
**核验记录**：未核验。原因：本仓库未安装或运行 `HyperFrames`，未存档其 Apache-2.0 许可证快照，亦未与仓内模式 C（`ffmpeg-9.0` `libx264` + `yuv420p`）进行渲染耗时、帧准确性及输出兼容性对比。  
**状态**：`not-checked`  
**Safe version（安全表述）**：`HyperFrames` 在仓内被登记为待评估的 HTML/CSS 视频渲染候选路线；其许可条款、导出帧率稳定性及相对于本机 `ffmpeg-9.0` 离线封装流程的效率优势尚待受控实测验证。
