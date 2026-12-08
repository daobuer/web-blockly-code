# editor 实现说明

## 文件职责

- `workspace.ts`：设置中文语言包，注册积木和生成器，注入 Blockly，载入/保存项目并生成代码。
- `toolbox.ts`：声明分类工具箱与内置积木组合；每个分类中的积木样式必须与分类左边框同色。文本、JSON、数字、布尔、undefined 和 null 归入数据分类并位于创建数组之前，不再保留文本分类。
- `theme.ts`：定义 DESIGN.md 指定的七种 RGB 积木分类色、分类图标色、网格、滚动条与工具箱外观；分类行固定 height 32px、line-height 28px。

## 工作区生命周期

创建时只注入空工作区；`main.ts` 优先调用 `restoreWorkspace` 读取 localStorage 的 JSON，失败时调用 `loadXmlExample` 加载默认 XML。载入示例时暂时关闭 Blockly 事件，避免初始化触发多次自动运行。

项目保存使用 `Blockly.serialization.workspaces.save/load`，不要与旧 XML 项目持久化混用。XML 仅作为人工可维护的内置示例格式。

## 代码生成

`generateWorkspaceProgram` 只收集顶层 `script_container`，逐段调用 `javascriptGenerator.blockToCode`，返回代码视图文本与 scripts 数组。由于该 API 不执行 `workspaceToCode.init`，每个脚本生成前必须显式创建（首次）并重置 `nameDB_`，再绑定工作区变量表，禁止只用可选链跳过初始化。未包裹积木不生成、不执行；显式声明仅从已包裹积木收集，隐式 var 统一放入首个脚本。代码视图、导出和预览共用这一次生成结果。

## 性能与交互

- 视口、滚动和 flyout 等 UI 事件不触发重新生成。
- `ToolboxItemSelect` 单独维护容器上的 `blockly-flyout-open` 状态；CSS 默认隐藏 `blocklyFlyoutScrollbar`，仅打开分类时显示，修复关闭分类后滚动条残留。
- 容器尺寸由 `ResizeObserver` 监听并调用 `Blockly.svgResize`。
- 工具箱新增类型前必须先完成 blocks 与 generators 注册。
