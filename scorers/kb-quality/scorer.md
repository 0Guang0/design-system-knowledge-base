---
id: kb-quality
kind: scorer
version: "1.0.0"
evaluatorType: hybrid
scale: [0, 1]
threshold: 0.85
appliesTo:
  - learn/**/*.md
  - guides/**/*.md
  - reference/**/*.md
  - GLOSSARY.md
  - REDIRECTS.md
deterministicPreChecks:
  - python scripts/check_docs.py --check-manifest
  - python _tools/check_frontmatter.py --mode strict
  - python _tools/check_kb_links.py
  - python _tools/check_secrets.py
weights:
  oneHome: 0.30
  problemFirstArc: 0.25
  zeroForwardMention: 0.20
  evidenceBoundary: 0.25
vetoConditions:
  - 任意 deterministicPreChecks 退出码非 0
  - 活跃 Markdown 正文或发令卡出现 LaTeX 裸美元符定界符
  - 把 not-checked 或 external-inference 结论写成已实测 verified 断言
---

# kb-quality — 权威知识库（SSOT）质量评分器

## 用途

供 `workers/cold-reviewer/worker.md` 与 `benchmarks/kb-evolution/suite.yaml` 作为 LLM-as-a-judge 评分 Rubric，在确定性门禁通过后审查知识库文本的结构纪律与证据边界。

## 评分维度（总分 1.0，通过阈值 0.85）

### 1. 单一老家（`oneHome`，权重 0.30）

- **1.0**：每条规范、数值指标或术语定义只在唯一老家完整阐述（教学原理在 `learn/`、硬指标与 API 实测在 `reference/`、发令流程在 `guides/`、总索引在 `GLOSSARY.md`），其余位置仅用相对链接引用。
- **0.5**：主体归位正确，但存在少量重复解释句（未产生数值或规范漂移），可收拢为链接。
- **0.0**：在两处及以上完整复制同一规范或硬指标，或把下游派生物（`kb-ir.json`、`发令卡拼装页.html`）当成事实来源反写 SSOT。

### 2. 问题优先叙事弧（`problemFirstArc`，权重 0.25）

- **1.0**：概念先描述真实视觉/性能/交互故障现象与症状，再解释机理、调参方法与可验证判断标准，读者不翻全文即可知道“何时需要它”。
- **0.5**：有概念定义和例子，但先堆砌术语或参数表，缺乏清晰的故障症状切入。
- **0.0**：纯名词字典式罗列、空洞套话，或与仓库真实场景脱节的泛泛科普。

### 3. 零前向引用（`zeroForwardMention`，权重 0.20）

- **1.0**：文中出现的每个内部概念/术语要嘛在当前位置之前已定义，要嘛带有效相对链接指向其老家锚点；迁移或拆分文档后已在 `REDIRECTS.md` 留下旧路径/旧锚点映射。
- **0.5**：存在个别未链接的高级术语提及，但未造成阅读中断或锚点悬空。
- **0.0**：关键步骤依赖后文才解释的黑话且无链接，或重命名/归档文档未更新 `REDIRECTS.md` 造成死链或孤岛。

### 4. 证据边界分离（`evidenceBoundary`，权重 0.25）

- **1.0**：严格遵守 `CONTEXT.md` 四态证据词汇（`verified`、`external-inference`、`not-checked`、`needs-human`）；所有版本号、性能预算、外部 API 断言与来源范围清晰分离，frontmatter 字段完整通过 `--mode strict`。
- **0.5**：正文区分了实测与推断，但局部表述偏模糊（如“通常”“据称”未标注对应状态词）。
- **0.0**：混淆实测与外部推断、虚构未验证基准数值，或缺失 `sources` / `evidence` 溯源标记。

## 输出格式要求

评审报告必须列出：确定性预检结果、四个维度各自得分与 1–2 条可定位证据（文件相对路径 + 行号或锚点）、是否触发一票否决项、以及加权总分。
