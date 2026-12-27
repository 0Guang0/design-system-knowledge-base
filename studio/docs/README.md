# Studio 文档总览

本目录保留产品范围、ADR 与决策审计日志；架构、模块契约、Schema 与开发操作手册已迁入 `openwiki/`，旧版 Phase 1 文档保留在 `_archive/` 并登记于 [REDIRECTS.md](../../REDIRECTS.md)。

## 现行文档（产品与决策）

| 文档 | 模式 | 适用场景 |
| :--- | :--- | :--- |
| [DESIGN.md](./DESIGN.md) | 产品范围与路线图 | 查看 10 项已锁定的产品决策、视觉吃狗粮规范与 Phase 1–3 分期边界 |
| [adr/ADR-0001-ssot-and-studio-isolation.md](./adr/ADR-0001-ssot-and-studio-isolation.md) | ADR（承重决策） | 为什么保留根目录 `.md` 零改动、单目录隔离 `studio/` 并将离线单文件提交进 Git |
| [adr/ADR-0002-deep-modules-and-demo-seam.md](./adr/ADR-0002-deep-modules-and-demo-seam.md) | ADR（承重决策） | 为什么采用 `src/packages/` 深度模块、`dependency-cruiser` 与轻量 Canvas 2D 沙盒复用 |
| [decisions.tsv](./decisions.tsv) | 决策审计日志 | 按时间线追溯本项目每个关键决策、原因、证据指针与验证状态 |

## 工程文档路由（OpenWiki）

| 主题 | 现行入口 |
| :--- | :--- |
| 仓库与工作台快速路由 | [../../openwiki/quickstart.md](../../openwiki/quickstart.md) |
| Studio 总体架构与数据流 | [../../openwiki/architecture/studio-overview.md](../../openwiki/architecture/studio-overview.md) |
| `src/packages/` 模块契约与 Schema | [../../openwiki/architecture/packages-and-schemas.md](../../openwiki/architecture/packages-and-schemas.md) |
| 本地开发、构建与验收命令 | [../../openwiki/operations/studio-development.md](../../openwiki/operations/studio-development.md) |

## 已归档 Phase 1 快照（`_archive/`）

以下文件为历史快照，内容保持原样不再维护；旧路径重定向见 [REDIRECTS.md](../../REDIRECTS.md)。

| 归档文件 | 现行去向 |
| :--- | :--- |
| [_archive/ARCHITECTURE.md](./_archive/ARCHITECTURE.md) | [../../openwiki/architecture/studio-overview.md](../../openwiki/architecture/studio-overview.md) |
| [_archive/SCHEMA-AND-INTERFACES.md](./_archive/SCHEMA-AND-INTERFACES.md) | [../../openwiki/architecture/packages-and-schemas.md](../../openwiki/architecture/packages-and-schemas.md) |
| [_archive/DEVELOPMENT.md](./_archive/DEVELOPMENT.md) | [../../openwiki/operations/studio-development.md](../../openwiki/operations/studio-development.md) |
