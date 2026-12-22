# 开发、同步与发布手册（How-to）

本手册面向维护 `studio/` 的开发者与 AI 代理，只包含可执行操作步骤。架构原理见 [ARCHITECTURE.md](./ARCHITECTURE.md)，接口规范见 [SCHEMA-AND-INTERFACES.md](./SCHEMA-AND-INTERFACES.md)。

---

## 1. 环境前置条件

开始前确认本地满足以下工具版本：

* Node.js `>= 20.0.0`（当前实测 `v24.16.0`）与 npm `>= 10`
* Python `>= 3.10`（当前实测 `3.14.6`，解析脚本零第三方依赖）

在 `studio/` 目录安装依赖：

```bash
cd studio
npm install
```

---

## 2. 常用开发与校验命令

在 `studio/` 目录下运行以下命令：

| 命令 | 作用 |
| :--- | :--- |
| `npm run sync` | 运行 `python scripts/build_kb_ir.py`，重新编译 `src/generated/kb-ir.json` |
| `npm run dev` | 自动执行 `sync` 并启动 Vite 开发服务器 |
| `npm run lint:boundaries` | 运行 `depcruise src`，强制校验 4 条深度模块边界规则 |
| `npm run test` | 运行 `vitest run`，通过各包根入口测试 `kb-catalog`、`mastery`、`theme`、`demo-registry` |
| `npm run build` | 自动执行 `sync` 并输出标准静态站点至 `studio/dist/` |
| `npm run build:release` | 自动执行 `sync` 并通过 `vite-plugin-singlefile` 输出离线单文件至 `studio/release/设计系统工作台.html` |
| `npm run verify` | 只读全链路硬刹车（不覆写 `studio/release/`）：依次执行 `python ../scripts/check_docs.py` → `python scripts/build_kb_ir.py --check` → `lint:boundaries` → `tsc --noEmit` → `test` → `build` |

---

## 3. 修改根目录知识库 `.md` 后的同步流程

当根目录 `GLOSSARY.md`、`learn/`、`guides/` 或 `reference/` 有更新时，按以下顺序同步工作台：

1. 在仓库根目录运行知识库体检：

```bash
python scripts/check_docs.py
```

2. 进入 `studio/` 运行全链路校验并重建团队离线单文件：

```bash
cd studio
npm run verify
npm run build:release
```

3. 确认 `git status` 中仅更新了预期的 `.md` 与 `studio/release/设计系统工作台.html`（注意 `check_docs.py` 会同步刷新 `scripts/url-manifest.txt`），提交变更后团队其他成员拉取即可双击使用最新版本。

---

## 4. 新增一个交互沙盒的步骤

遵循 Seam 2 约定，新增沙盒不需要修改 `src/app/` 下的任何页面组件：

1. 在 `studio/src/packages/demo-registry/lib/` 下新建沙盒组件文件，例如 `MyConceptDemo.tsx`，接收 `DemoProps`。
2. 在 `studio/src/packages/demo-registry/lib/registrations.ts` 中添加一条 `DemoRegistration` 记录，填写 `demoId`、`primaryTermId`（必须存在于 `GLOSSARY.md`）与可选 `relatedAspects`。
3. 确认沙盒严格遵守本库视觉红线：正文对比度 `>= 4.5:1`、按钮热区 `>= 44×44px`、支持 `editorial` 与 `precision-dark` 双主题 CSS 变量、`390px` 窄屏零横向溢出。
4. 运行边界检查与全量验证：

```bash
cd studio
npm run verify
```

---

## 5. 验证 `dependency-cruiser` 边界规则生效

首次初始化 `studio/` 脚手架时，执行以下三步证明护栏真实咬合：

1. 在干净的示例测试上运行 `npm run lint:boundaries`，确认返回退出码 `0`。
2. 临时在某包的 `tests/*.test.ts` 中加入一条 `import ... from "../lib/..."` 深层导入，再次运行 `npm run lint:boundaries`，确认报错 `tests-through-entrypoints`。
3. 撤销临时深层导入，再次运行 `npm run lint:boundaries`，确认恢复通过。

---

## 6. Phase 1 交付验收清单

Phase 1 完成时，以下 5 项全部通过方可交付给 3 人团队：

1. **原仓库零破坏**：根目录 `python scripts/check_docs.py` 返回 `ALL UPGRADED CHECKS PASSED CLEANLY.`，且 22 篇 `.md` 与 `发令卡拼装页.html` 无任何改动。
2. **数据无损编译**：`python studio/scripts/build_kb_ir.py --check` 报告 `82` 词条（`81` 唯一 `learn` 锚点，`qa-state-feedback` 消歧无碰撞）、`0` 缺失锚点、`0` 空白症状、`guides` 发令卡行数与 `sync_picker.py` 一致。
3. **模块边界与单测全绿**：`npm run lint:boundaries`、`tsc --noEmit`、`npm run test` 全部通过。
4. **双端无溢出与离线可用**：在 `1440×900` 与 `390×844` 视口下 `scrollWidth <= innerWidth`；直接通过 `file://` 打开 `studio/release/设计系统工作台.html`，控制台 0 报错且 8 个沙盒、双主题、进度导入导出均正常。
5. **3 人团队盲测**：不翻阅任何 `.md`，输入“卡片粘连”“死黑塑料盒”“跳过头冤死”三个模糊痛点，均能在 30 秒内定位词条、在 L1 沙盒调懂规律并在 L3 复制出对应发令卡行。
