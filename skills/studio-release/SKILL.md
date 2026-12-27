---
name: studio-release
description: 维护 studio/ 8 个深度模块、storage/ 共享持久化接缝并执行 Windows 兼容的离线发布构建技能规范。
---

# studio-release — 工作台维护与发布构建技能

本技能约束 `studio-engineer` 与相关评审者在 `studio/` 平面内修改代码、同步 IR、运行门禁与构建单文件发布的标准动作。

## 1. 8 个扁平深度模块约定

`studio/src/packages/` 由 8 个扁平包组成（参见 `studio/src/packages/README.md` 与 `studio/.dependency-cruiser.cjs`）：

- `storage`（零领域依赖的共享持久化接缝）
- `kb-catalog`、`mastery`、`theme`、`demo-registry`、`skill-graph`、`critique-lab`、`acceptance-checklist`

硬边界：

1. 外部与跨包代码只能导入包根入口，禁止导入 `lib/` 深路径（`no-deep-imports`）。
2. `tests/` 只允许通过根入口测试可观察行为（`tests-through-entrypoints`）。
3. 禁止任何循环依赖（`no-circular`）。
4. `mastery`、`critique-lab`、`acceptance-checklist`、`theme` 一律从 `../storage`（`lib/` 内为 `../../storage`）导入 `StorageAdapter` / `resolveStorage`，禁止再从 `../mastery` 导入持久化接口。

## 2. 边界校验与统一备份

- `kb-catalog` 在读取 `studio/src/generated/kb-ir.json` 时执行 fail-fast 运行时结构校验（无 unsafe `as` 断言）。
- 顶层 `studio/src/app/ErrorBoundary.tsx` 兜底渲染异常。
- 统一导出/导入协议 `WorkbenchBackupV2`（`pageId: "design-system-workbench"`）覆盖掌握度、排雷与验收清单，并向后兼容旧版 v1 掌握度备份（不覆盖既有排雷与清单记录）。

## 3. 单源编译与验证顺序

在仓库根目录先确认 IR 与依赖图无漂移：

```bash
python studio/scripts/build_kb_ir.py
python studio/scripts/build_kb_ir.py --check
```

再进入 `studio/` 执行确定性门禁：

```bash
npm run lint:boundaries
npm run typecheck
npm run test
npx vite build
```

## 4. Windows 下 `build_release.mjs` 与临时目录规避

在 Windows 环境运行 Vite/esbuild 构建时，若默认系统临时目录存在锁或中文路径权限异常，先把 `TEMP` 与 `TMP` 指向工作台本地目录再构建：

```cmd
cd studio
set TEMP=%CD%\node_modules\.tmp
set TMP=%CD%\node_modules\.tmp
mkdir node_modules\.tmp 2>nul
node scripts/build_release.mjs
```

注意：`studio/node_modules/.tmp` 与 `debug.log` 严禁 `git add`。若环境安装了 Playwright，可继续运行 `node tests/e2e/smoke.mjs` 复核 `1440x900` 与 `390x844` 无水平溢出与零控制台报错；未安装时该脚本会输出 `SKIP` 并正常退出 `0`。
