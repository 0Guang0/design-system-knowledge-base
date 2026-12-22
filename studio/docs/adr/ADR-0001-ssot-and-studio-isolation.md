# ADR-0001：保持根目录 Markdown 为唯一真源并单目录隔离 `studio/`

* **状态**：已采纳（2026-12-22）
* **决策者**：项目负责人与架构评审

## 背景

原仓库是面向 AI 代理与人类创作者的纯 Markdown 设计系统知识库（22 篇 Active `.md` + 根目录 `发令卡拼装页.html`），并由 `scripts/check_docs.py` 强制校验全库可达性、零 `$` 字符、内部链接与单源同步。

人类阅读、按症状反查和从浅到深学习纯 `.md` 存在明显摩擦，但 AI 代理高度依赖当前低噪声 `.md` 结构。

## 决策

1. **原内容零改动**：根目录 `00-从这里开始.md`、`GLOSSARY.md`、`learn/`、`guides/`、`reference/` 与 `发令卡拼装页.html` 保持为唯一真源（SSOT），不修改任何现有 `.md` 内容。
2. **单目录物理隔离**：交互工作台的全部前端源码、开发设计文档（`studio/docs/`）、编译脚本（`studio/scripts/build_kb_ir.py`）与离线发行版（`studio/release/`）全部收敛在 `studio/` 目录下。
3. **最小护栏豁免**：仅在 `scripts/check_docs.py` 的 `is_active_md()` 排除 `studio` 与 `node_modules`，并在 `.gitignore` 忽略 `studio/node_modules/`、`studio/dist/`、`studio/src/generated/`。
4. **离线单文件进 Git**：`studio/release/设计系统工作台.html` 保留在 Git 追踪范围内，使 3 人小团队成员从 GitHub 拉取仓库后无需安装 Node.js 或 Python 即可双击使用。

## 备选方案与否决原因

* **在根目录新建 `docs/` 放开发文档**：混淆知识库正文与工程开发文档，且触发 `check_docs.py` 可达性与零 `$` 报错。
* **另建独立外部仓库**：需要跨仓库维护路径与版本同步，增加 3 人团队拉取与分发成本。
* **不提交 `studio/release/` 离线单文件**：迫使非前端成员必须配置 Node 与 Python 环境才能使用，违背本仓库原有的离线便携基因。

## 后果

* 正面：`python scripts/check_docs.py` 继续 100% 守护原知识库，零回归；`studio/` 内部完全自治。
* 约束：每次发布新版本前必须运行 `npm run verify`（含 `build:release`），确保 `studio/release/设计系统工作台.html` 与当前 `.md` 同步。
