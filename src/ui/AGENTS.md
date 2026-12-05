# ui 实现说明

## 职责

`app-template.ts` 输出应用静态结构并通过 Lucide 注册实际使用的图标。所有动态行为在 `main.ts` 绑定，本目录不维护业务状态。

## DOM 契约

主要 ID：

- `blockly-container`：Blockly 注入容器。
- `preview-frame`：沙箱预览 iframe，sandbox 权限不可扩大。
- `generated-code`、`block-count`：代码与积木数量。
- `run-state`、`footer-status`、`save-state`：运行与保存反馈。
- `console-output`、`console-count`、`console-panel`：控制台。
- `example-menu`、`clear-dialog`、`help-dialog`、`toast`：菜单、对话框与通知。

新增/重命名 ID 必须同步修改 `main.ts` 的元素查询。动态消息不使用 innerHTML。

## 样式

样式集中在 `src/index.css`，按品牌栏、工作台、Blockly、预览、控制台、对话框和响应式分组，并保留中文注释。图标采用 Lucide，不用 Emoji 代替界面图标。

所有应用对话框使用 `ant-modal`、`ant-modal-content/header/body/footer` 与 `ant-btn` 语义，统一 Ant Design Basic Modal 的 8px 圆角、标题、关闭按钮、45% 黑遮罩和右对齐操作区；不得恢复旧实验卡片结构。
