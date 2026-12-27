# `studio/src/packages/` 深度模块边界约定

本目录存放工作台的 8 个扁平深度模块（`storage`、`kb-catalog`、`mastery`、`theme`、`demo-registry`、`skill-graph`、`critique-lab`、`acceptance-checklist`）。每个包以根目录文件作为唯一公共入口，`lib/` 为私有实现，`tests/` 仅允许通过根入口进行测试。

- **`storage`（共享持久化底层）**：零领域依赖的通用接缝，统一提供 `StorageAdapter`、`resolveStorage`、安全读写工具（`readStorageRaw` / `writeStorageRaw`）、原型链污染键过滤以及跨领域全量备份协议 `WorkbenchBackupV2`（`pageId: "design-system-workbench"`，向后兼容旧版 v1 掌握度备份）。`mastery`、`critique-lab`、`acceptance-checklist`、`theme` 均依赖 `../storage`，禁止任何包再从 `../mastery` 导入持久化接口。

由 [../../.dependency-cruiser.cjs](../../.dependency-cruiser.cjs) 在 `npm run lint:boundaries` 中强制校验 4 条规则：

1. **`no-deep-imports`（`error`）**：包外代码（`src/app/` 或其他包）不得导入 `src/packages/<pkg>/<subfolder>/*`，只能导入 `src/packages/<pkg>/*` 根入口。
2. **`tests-through-entrypoints`（`error`）**：`src/packages/<pkg>/tests/*` 只允许导入各包根入口及自身 `tests/` 夹具，禁止导入任何 `lib/` 内部文件。
3. **`no-circular`（`error`）**：`src/` 下禁止循环依赖。
4. **`no-orphans-in-packages`（`warn`）**：`src/packages/*/lib/` 中不被入口引用的孤儿模块会触发告警。

完整接口定义见 [../../docs/SCHEMA-AND-INTERFACES.md](../../docs/SCHEMA-AND-INTERFACES.md)。
