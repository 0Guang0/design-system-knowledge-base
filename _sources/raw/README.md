# `_sources/raw/` — 不可变原始快照目录

本目录存放设计系统知识库的 Layer 1 原始证据文件与只读基线快照。

## 存储与不可变规则

1. **提交即冻结（Zero Edits After Commit）**：文件进入本目录并提交后，严禁任何人或 Agent 原地改写、润色、重排版或删除。
2. **版本化追加**：若同一来源发布新版本或补充实验记录，必须新增带版本/日期标识的新文件名（小写 `kebab-case`），并在 `_meta/sources.txt` 中登记新的唯一键。
3. **SHA-256 校验追踪**：引用本目录文件的主张卡（`_sources/claims/`）与台账（`_sources/ledgers/`）应记录对应文件的 64 位小写 SHA-256 哈希，确保引文与来源字节一致。计算命令示例：
   - Windows PowerShell：`Get-FileHash _sources/raw/<filename> -Algorithm SHA256`
   - Python：`python -c "import hashlib, pathlib; print(hashlib.sha256(pathlib.Path('_sources/raw/<filename>').read_bytes()).hexdigest())"`
4. **索引托管**：本目录的 `_index.md` 由 `python _tools/gen_index.py _sources/raw` 自动生成，严禁手改。
5. **敏感内容隔离**：入库前须通过 `python _tools/check_secrets.py` 扫描；不得抄录 `_meta/keep-out.txt` 所禁内容。
