# `_sources/` CONTEXT — 第一层不可变证据抽屉（ICM 契约）

本目录是本仓库五平面架构中的**原始素材与证据平面（Layer 1）**，结合 `knowledge-base-management`（KBM）与 `learn-from-materials`（LFM）契约，为 `learn/`、`guides/`、`reference/` 与 `studio/` 提供可溯源、可校验的证据底座。

## 1. 目录职责与写入边界

| 子目录 | 职责 | 写入规则 | 索引文件 |
| :--- | :--- | :--- | :--- |
| `_sources/raw/` | 不可变外部原料、快照与仓内基线记录 | **只读不可变**；提交后严禁原地修改或删除 | `_sources/raw/_index.md`（脚本生成） |
| `_sources/claims/` | 待核验主张卡与安全表述（Safe version） | 可随核验进展更新 `status`、`generated` / `verified` 与 `stale_after` | `_sources/claims/_index.md`（脚本生成） |
| `_sources/computations/` | OKF v0.3 `Attested Computation` 确定性校验与编译契约 | 只记录可复现命令与输入/输出边界 | `_sources/computations/_index.md`（脚本生成） |
| `_sources/methods/` | 可复用方法卡库（`methods.json`）与人类可读导出（`patterns.md`） | 须符合 `_meta/schemas/methods.schema.json` | 无 |
| `_sources/ledgers/` | 溯源与依赖台账（`relation-ledger.json`、`unit-dependency-map.json`） | `unit-dependency-map.json` 由 `studio/scripts/build_kb_ir.py` 生成，禁手改 | 无 |

## 2. SHA-256 溯源与不可变规则

1. **零原地编辑**：`_sources/raw/` 下任何文件一旦提交，不得改写正文；若来源更新，新增带版本或日期后缀的新文件，并在 `_meta/sources.txt` 中注册新的唯一 `kebab-case` 键。
2. **SHA-256 指纹**：引用不可变快照的主张卡与台账应记录其原始字节的 64 位小写十六进制 SHA-256 哈希，用于检测静默篡改或漂移。
3. **注册表唯一性**：所有用于 Markdown frontmatter `sources[].key` 与行内引用 `(<key> <position>)` 的来源键，必须在 `_meta/sources.txt` 中登记且全局唯一。

## 3. 主张卡如何引用原始快照

- 文件基于 `_templates/claim-card.md` 创建，frontmatter 声明 `sources: [{ key: <source-key>, locator: <position> }]`。
- 正文逐条引用原文并标注 `(<key> <position>)`，同时给出 4 态之一：
  - `verified`：已指向一手来源或本仓库可复现实测。
  - `external-inference`：基于外部资料或机制推导，尚未在本仓库实测。
  - `not-checked`：尚未核验，禁止当作既定事实对外引用。
  - `needs-human`：存在歧义、主观权衡或外部权限依赖，需人工确认。
- 每条主张必须附 `Safe version（安全表述）`，供 `learn/`、`guides/`、`reference/` 保守引用。

## 4. 硬约束

- 全部活跃 Markdown 文件**严禁出现裸美元符号**（ASCII `0x24`）。
- 严禁伪造 URL、实验数值、基准报告或来源引号；未在本仓库实测的外部陈述一律如实降级标记。
- `_sources/raw/_index.md` 与 `_sources/claims/_index.md` 由 `_tools/gen_index.py` 生成，严禁手改。
- 严禁在本目录写入 API Key、Token、私钥或 `_meta/keep-out.txt` 命中的保密信息。

## 5. 校验命令

```bash
python _tools/gen_index.py _sources/raw _sources/claims --check
python _tools/check_secrets.py
python -c "import json, pathlib, jsonschema; jsonschema.validate(json.loads(pathlib.Path('_sources/methods/methods.json').read_text(encoding='utf-8')), json.loads(pathlib.Path('_meta/schemas/methods.schema.json').read_text(encoding='utf-8'))); json.loads(pathlib.Path('_sources/ledgers/relation-ledger.json').read_text(encoding='utf-8')); print('SOURCES JSON OK')"
```
