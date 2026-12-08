# src 实现说明

## 分层方案

- `index.ts` 仅负责导入全局样式和启动应用。
- `main.ts` 是应用编排层：创建 Blockly 工作区、恢复本地项目、绑定工具栏/标签/对话框、调度自动运行与保存，并接收预览消息。
- `ui/` 负责静态 HTML 结构与图标，不包含业务状态。
- `editor/` 负责 Blockly 生命周期和真实代码生成。
- `blocks/` 与 `generators/` 分离“积木外观”与“代码语义”。
- `runtime/` 负责不可信生成代码的隔离执行与消息回传。

## 核心状态

`main.ts` 中：

- `generatedCode`：当前工作区的唯一真实代码结果，代码视图、导出和预览共用。
- `autoRunTimer` / `saveTimer`：合并连续拖动造成的频繁事件，分别延迟运行和 localStorage 写入。
- `runHadError`：一次运行内发生异常后保持错误状态，避免后续 complete 消息误报成功。
- `consoleEntries`：控制显示数量，最多保留 100 条，防止长会话无限增长 DOM。
- `activeProjectName`：导出文件名和示例切换后的项目名称。

## 数据流

积木变化 → `onProgramChange` → 先更新积木计数 → `generateWorkspaceProgram` → 更新代码视图与 scripts 数组 → 延迟 `PreviewRuntime.run` → iframe 执行 → `postMessage` → 校验 runId/source → 更新控制台与状态。代码生成失败必须隔离在本次运行内，不能阻断计数或后续 Blockly 事件。

## 修改约定

- 所有界面动态文本通过 `textContent` 写入，禁止把生成代码或控制台内容拼入父页面 HTML。
- 新按钮必须绑定实际功能，禁止保留占位操作。
- 修改布局时同步维护 `index.css` 的桌面双栏与 760px 以下移动标签模式。
- 读取 `DESIGN.md` 后再调整颜色、字体、间距、响应式或动效。
