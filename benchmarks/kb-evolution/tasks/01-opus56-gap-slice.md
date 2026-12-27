---
id: 01-opus56-gap-slice
kind: benchmark-task
suite: kb-evolution
pr: 11
baseCommit: "5147ef7"
targetCommit: "6855ea4"
branch: feat/kb-opus56-astra63-gaps
scorers:
  - scorers/kb-quality/scorer.md
  - scorers/prompt-conflict/scorer.md
  - scorers/studio-depth/scorer.md
thresholds:
  kb-quality: 0.85
  prompt-conflict: 0.90
  studio-depth: 0.85
---

# 回放任务 01：前沿术语缺口垂直切片（PR #11）

## 历史锚点

- 起点提交：`5147ef7`（PR #10 合并后）
- 目标提交：`6855ea4`（`Merge pull request #11 from 0Guang0/feat/kb-opus56-astra63-gaps`，30 files changed, +3269 / -62）
- 关联决策记录：`studio/docs/decisions.tsv` 中 `kb-frontier-gaps` 行

## 任务输入

给定一组来自前沿 3D / 游戏 / 影视 / 演示文稿实物的 22 个术语缺口，要求在单次垂直切片内打通 SSOT 与 Studio 工作台：

1. 将术语按职责归入 `learn/02..09`、`reference/01..03`、`guides/01..05` 与 `GLOSSARY.md`（术语量由 82 增至 104）。
2. 同步 `scripts/url-manifest.txt`（+22 条）与单源派生页面 `发令卡拼装页.html`。
3. 重编 `studio/src/generated/kb-ir.json`（确认 104/104 `promptUsages`）。
4. 新增 3 个交互沙盒（`AutoExposureLab.tsx`、`TimeDilationViewmodelLab.tsx`、`SplitWorldDeckLab.tsx`）并扩充验收清单至 30 项。
5. 保持桌面端 `skill-tree.css` 六列无裁剪布局并重出 `studio/release/设计系统工作台.html`。

## 验收与评分要点

- **确定性门禁**：`check_docs.py --check-manifest`、`sync_picker.py --check`、`build_kb_ir.py --check`、`lint:boundaries`、`typecheck`、`test`、`vite build` 全绿。
- **`kb-quality` ≥ 0.85**：每个新增术语只在一处完整定义；Three.js `r187` 基线与 `r188` / `three-mesh-bvh`、HyperFrames 外部注记边界清晰；零裸美元符。
- **`prompt-conflict` ≥ 0.90**：`guides/01..05` 第 4.1/4.2 节无互斥冲突；未正向推荐使用 `PCFSoftShadowMap`；`OPTION_META` 覆盖全部新增选项。
- **`studio-depth` ≥ 0.85**：新增 3 个沙盒通过 `demo-registry/lib/registrations.ts` 注册并经根入口暴露，无横向深导入。

## 回归关注点

- 本任务是跨平面切片基准：若某次 prompt/worker 调整导致模型只改 `learn/` 而漏掉 `sync_picker.py`、`build_kb_ir.py` 或 `url-manifest.txt`，确定性门禁与本回放任务应立刻将其拦截。
