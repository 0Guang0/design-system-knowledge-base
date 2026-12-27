# CONTEXT.md — 五平面协作契约（L1）

本文定义本仓库五个平面的单向数据流、权威归属、验证顺序与证据状态词汇。路由与禁区见 [AGENTS.md](./AGENTS.md)。

## 一、五平面单向流

1. **`_sources/`（原始不可变）**：外部文档、抓包、视频/源码样本与实测日志的只读落盘区；禁止原地篡改，暂存走 `_sources/.staging/`（已 gitignore）。
2. **OFS stages / workers（工厂流水线）**：按阶段把原料提炼为结构化卡片、草案与验证报告，经门禁检查后才能晋升下游；禁止跳过检查直接污染权威正文。
3. **SSOT（权威知识库）**：`learn/`、`guides/`、`reference/`、`GLOSSARY.md` 与 `REDIRECTS.md`；每条规范只有一个老家，其他平面只能引用或单源派生。
4. **`studio/`（工作台与发布）**：由 `studio/scripts/build_kb_ir.py` 从 SSOT 单源编译为 `studio/src/generated/kb-ir.json`，再驱动 React 工作台、离线单文件 `发令卡拼装页.html` 与 `studio/release/`。
5. **`openwiki/` + `qmd`（记忆与检索）**：`openwiki/` 记录代码架构与工厂演进记忆，`.qmd/` 维护本地 Agent 检索索引（已 gitignore，不入库）。

## 二、验证顺序

改完内容后按从上游到下游的顺序校验，前一步失败时不继续信任下游结果：

1. **安全与元数据**：`_tools/check_secrets.py` → `_tools/check_frontmatter.py --mode warn`
2. **结构与链接**：`_tools/check_kb_links.py` → `_tools/check_ofs.py` → `scripts/check_docs.py --check-manifest`
3. **单源同步**：`scripts/sync_picker.py --check` → `studio/scripts/build_kb_ir.py --check`
4. **工作台门禁**：`cd studio && npm run lint:boundaries && npm run typecheck && npm run test && npx vite build`

## 三、证据状态规则

涉及版本、性能指标与外部接口断言时，只使用以下 4 个状态值，不得模糊表述：

| 状态 | 含义 | 允许写入位置 |
| :--- | :--- | :--- |
| `verified` | 本机实测命令、日志或构建输出已验证 | `reference/`、SSOT 正文、发布说明 |
| `external-inference` | 来自外部文档或源码推断，尚未在本机复测 | 调研卡片、`openwiki/`、带标注的参考草稿 |
| `not-checked` | 暂未核验或依赖缺失 | Issue、待办清单、草稿（不得冒充结论） |
| `needs-human` | 涉及权限、审美取舍、登录或不可逆变更，需人工拍板 | Issue、PR 说明、决策日志 |

## 四、晋升与回写规则

- 任何下游派生物（`发令卡拼装页.html`、`kb-ir.json`、`studio/release/`、`.qmd/`）禁止作为事实来源反向改写 SSOT。
- 发现新术语缺口或性能基线变化时，通过 `.github/ISSUE_TEMPLATE/` 建单留痕，再由上游补证据、改 SSOT、跑通全量验证顺序。
- 活跃 Markdown 文档保持零裸美元符定界符，并通过相对链接引用既有文件，避免孤岛文档与双份维护。
