# Studio 文档总览

本目录按 Diátaxis 模式拆分，每份文档只承担一种职责，避免把原理、接口参考与操作命令混为一谈。

| 文档 | 模式 | 适用场景 |
| :--- | :--- | :--- |
| [DESIGN.md](./DESIGN.md) | 产品范围与路线图 | 查看 10 项已锁定的产品决策、视觉吃狗粮规范与 Phase 1–3 分期边界 |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Explanation（原理与选型） | 理解系统全链路、方案 A vs 方案 B 对比、3 条核心 Seam 与取舍依据 |
| [SCHEMA-AND-INTERFACES.md](./SCHEMA-AND-INTERFACES.md) | Reference（精确查阅） | 查询 `kb-ir.json` 类型、`src/packages/` 全部公开入口签名、8 沙盒映射与 `dependency-cruiser` 规则 |
| [DEVELOPMENT.md](./DEVELOPMENT.md) | How-to（操作手册） | 查看环境要求、`npm run` 命令、`.md` 同步流程、新增沙盒步骤与 Phase 1 验收清单 |
| [adr/ADR-0001-ssot-and-studio-isolation.md](./adr/ADR-0001-ssot-and-studio-isolation.md) | ADR（承重决策） | 为什么保留根目录 `.md` 零改动、单目录隔离 `studio/` 并将离线单文件提交进 Git |
| [adr/ADR-0002-deep-modules-and-demo-seam.md](./adr/ADR-0002-deep-modules-and-demo-seam.md) | ADR（承重决策） | 为什么采用 `src/packages/` 深度模块、`dependency-cruiser` 与轻量 Canvas 2D 沙盒复用 |
| [decisions.tsv](./decisions.tsv) | 决策审计日志 | 按时间线追溯本项目每个关键决策、原因、证据指针与验证状态 |
