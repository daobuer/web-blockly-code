# 项目上下文

## 项目概览

积木实验室（BlockLab）是一个纯前端 Blockly 可视化编程工作台。用户通过 Scratch 风格积木编写 JavaScript 和 DOM 程序，应用实时生成真实 JavaScript，在沙箱 iframe 中执行并展示网页与控制台输出。

## 技术栈

- **核心**: Vite 7、TypeScript、Blockly 13、原生 DOM
- **UI**: Tailwind CSS 3、语义化 CSS、Lucide 图标
- **运行**: 无后端；项目持久化使用 localStorage，程序预览使用 sandbox iframe

## 目录结构

```
├── src/
│   ├── blocks/          # 自定义积木的结构、字段和连接规则
│   ├── generators/      # 积木到 JavaScript 的生成规则
│   ├── editor/          # Blockly 注入、主题、工具箱、序列化与代码生成
│   ├── examples/        # 可载入的 XML 示例项目
│   ├── runtime/         # iframe srcdoc、控制台代理与运行消息协议
│   ├── ui/              # 静态应用模板和图标注册
│   ├── main.ts          # 应用状态与交互编排
│   ├── index.css        # 全部界面样式与响应式规则
│   └── index.ts         # 客户端入口
├── DESIGN.md            # 长期视觉规范
└── vite.config.ts       # Vite 配置
```

各核心目录均有独立 `AGENTS.md`，修改局部逻辑前先读取对应文档。

## 命令

- 安装依赖：`pnpm install`
- 开发服务：`pnpm dev`
- 类型检查：`pnpm ts-check`
- 静态检查：`pnpm lint`
- 生产构建：`pnpm build`
- 预览服务：`pnpm preview`

## 工程约束

- 仅允许使用 **pnpm**，禁止使用 npm 或 yarn。
- 按 TypeScript strict 心智编码，禁止隐式 `any`、`as any` 和未声明标识符。
- 核心变量、函数、积木生成规则使用详细中文注释；样式按类/组件分组添加中文注释。
- 不得将预览改为父页面直接 `eval`；必须保持 iframe sandbox 与消息来源校验。
- 不得 Mock 代码生成或运行结果，预览与导出必须来自 `javascriptGenerator.blockToCode` 对脚本容器的真实逐段输出。
- 新增积木时必须同步维护：blocks 定义、generators 生成器、editor/toolbox、示例（按需）、对应 AGENTS.md。
- Blockly 内置变量默认生成 `var`；`editor/workspace.ts` 会剔除自定义 `let/const` 已声明变量的重复声明，改动变量逻辑时不可破坏此约束。
