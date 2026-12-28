---
type: operations
title: Studio 本地开发、校验与发布手册
description: 说明 Node/Python 环境要求、studio/package.json 全部脚本、Windows TEMP/TMP 防 esbuild 锁定规则、CI verify.yml 对齐清单、更新 KB 流程与新增沙盒步骤。
tags: [operations, development, ci, windows, release]
---

# Studio 本地开发、校验与发布手册

本页覆盖维护 `studio/` 与同步上游知识库时的日常操作与排障约束。架构背景见 [../architecture/studio-overview.md](../architecture/studio-overview.md)。

## 环境前置条件

- **Node.js `>= 20.0.0`** 与 **npm `>= 10.0.0`**（`repo://studio/package.json#L6-L9`）
- **Python `>= 3.10`**（`scripts/`、`_tools/` 与 `studio/scripts/build_kb_ir.py` 均为零第三方依赖；`repo://studio/scripts/build_kb_ir.py#L4`）
- 若 Windows 机器未将 `python` 加入 `PATH`，可直接使用已安装解释器的绝对路径（如 `C:\Users\Guang\AppData\Local\Programs\Python\Python314\python.exe`）。

安装前端依赖：

```bash
cd studio
npm ci
```

## `studio/package.json` 全部脚本

脚本定义位于 `repo://studio/package.json#L10-L19`：

| 命令 | 实际执行 | 用途 |
| :--- | :--- | :--- |
| `npm run sync` | `python scripts/build_kb_ir.py` | 编译生成 `src/generated/kb-ir.json` 与 `_sources/ledgers/unit-dependency-map.json` |
| `npm run dev` | `npm run sync && vite` | 先编译 IR，再启动 Vite 开发服务器 |
| `npm run lint:boundaries` | `depcruise src --config .dependency-cruiser.cjs` | 校验 5 条深度模块边界规则 |
| `npm run test` | `vitest run` | 运行全部单元测试（仅经包根入口导入） |
| `npm run typecheck` | `tsc --noEmit` | 严格 TypeScript 类型检查（零产物输出） |
| `npm run build` | `npm run sync && vite build` | 输出标准静态站点至 `studio/dist/` |
| `npm run build:release` | `npm run sync && node scripts/build_release.mjs` | 通过 `vite-plugin-singlefile` 生成并原子替换 `studio/release/设计系统工作台.html` |
| `npm run verify` | `python ../scripts/check_docs.py && python scripts/build_kb_ir.py --check && npm run lint:boundaries && npm run typecheck && npm run test && vite build` | 本地只读全链路门禁（不覆写 `studio/release/`） |

## Windows `TEMP` / `TMP` 与 esbuild 锁规则

在 Windows 受限或杀软实时扫描环境下，Vite / Vitest 调用 esbuild 时可能因系统默认临时目录文件锁触发构建或测试失败。运行 `vitest`、`vite build` 或 `npm run build:release` 前，可将临时目录重定向到工作台忽略目录 `studio/node_modules/.tmp`：

```cmd
mkdir studio\node_modules\.tmp 2>nul
set TEMP=%CD%\studio\node_modules\.tmp
set TMP=%CD%\studio\node_modules\.tmp
cd studio && npm run lint:boundaries && npm run typecheck && npm run test && npm run build:release
```

在 PowerShell 中同样将 `env:TEMP` 与 `env:TMP` 环境变量指向 `studio\node_modules\.tmp`（先创建目录），再执行上述 `npm run` 命令即可。

`studio/node_modules/` 已在 `.gitignore` 排除（`repo://.gitignore#L14`），严禁暂存该临时目录。

## 与 CI（`.github/workflows/verify.yml`）对齐

GitHub Actions 在 `ubuntu-latest` 上使用 Python `3.12` 与 Node.js `24` 执行 10 个串行门禁步骤（`repo://.github/workflows/verify.yml#L17-L65`）：

1. `python scripts/check_docs.py --check-manifest`
2. `python scripts/sync_picker.py --check`
3. `python _tools/check_secrets.py`
4. `python _tools/check_frontmatter.py --mode strict`
5. `python _tools/gen_index.py _sources/raw _sources/claims _sources/computations --check`
6. `python _tools/check_kb_links.py`
7. `python _tools/check_ofs.py`
8. `python -m unittest discover -s _tools/tests -p "test_*.py" -v`
9. `python studio/scripts/build_kb_ir.py --check`
10. `cd studio && npm ci && npm run lint:boundaries && npm run typecheck && npm run test && npx vite build`

## 常见变更操作

### 修改根目录 SSOT（`GLOSSARY.md`、`learn/`、`guides/`、`reference/`）后

1. 若改动涉及 `guides/01..05` 的 `4.1`/`4.2` 发令卡块，先运行 `python scripts/sync_picker.py` 同步 `发令卡拼装页.html`。
2. 若增删了 `.md` 文件或 `<a id="...">` 锚点，更新 `scripts/url-manifest.txt`（并按需在 `REDIRECTS.md` 登记旧路径）。
3. 运行 `python studio/scripts/build_kb_ir.py` 刷新 `kb-ir.json` 与 `_sources/ledgers/unit-dependency-map.json`。
4. 按上方 CI 清单跑通全部只读检查，若需同步给非前端成员离线使用，再执行 `npm run build:release` 更新 `studio/release/设计系统工作台.html`（`repo://studio/scripts/build_release.mjs#L11-L55`）。

### 新增交互沙盒

得益于 `demo-registry` 接缝，新增沙盒不需要修改 `src/app/` 视图代码：

1. 在 `studio/src/packages/demo-registry/lib/` 新建实现 `DemoProps` 的组件（`repo://studio/src/packages/demo-registry/types.ts#L3-L6`）。
2. 在 `studio/src/packages/demo-registry/lib/registrations.ts` 追加一条 `DemoRegistration`，确保 `primaryTermId` 与 `relatedAspects` 不与既有条目冲突（模块加载时会主动抛错校验，`repo://studio/src/packages/demo-registry/index.ts#L16-L42`）。
3. 遵循工作台视觉与无障碍红线：双主题 CSS 变量、对比度 `>= 4.5:1`、触控热区 `>= 44x44px`、`390px` 宽度零横向溢出。
4. 运行 `npm run lint:boundaries`、`npm run typecheck` 与 `npm run test` 验证边界与测试全绿。

## 相关页面

- 5 平面路由与门禁顺序：[../quickstart.md](../quickstart.md)
- 8 包边界与 Schema：[../architecture/packages-and-schemas.md](../architecture/packages-and-schemas.md)
- 同步与校验脚本详解：[../architecture/kb-pipeline.md](../architecture/kb-pipeline.md)
