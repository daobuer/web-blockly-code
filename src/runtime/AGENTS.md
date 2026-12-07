# runtime 实现说明

## 沙箱模型

`PreviewRuntime` 通过 iframe `srcdoc` 每次创建独立 HTML 文档。iframe 必须保留 `sandbox="allow-scripts allow-modals allow-forms"`，禁止添加 `allow-same-origin`，防止生成代码访问父页面存储和 DOM。

## 消息协议

消息来源固定为 `blocklab-preview`，包含：

- `runId`：每次运行递增；父页面忽略旧运行的消息。
- `type: console`：包含 log/info/warn/error 级别与已序列化参数。
- `type: error`：包含全局运行错误或 unhandledrejection 信息。
- `type: complete`：用户脚本执行完毕。

父页面同时检查 `event.source === frame.contentWindow`、消息结构与 runId，不能省略。

## 文档结构

1. 轻量排版基线与 `#app` 根节点。
2. bootstrap 代理 console、error、unhandledrejection。
3. 按 scripts 数组顺序创建多个带 `data-blocklab-script` 序号的用户 script 标签；每项使用 `escapeScript` 防止 `</script>` 提前闭合，单项语法或运行错误不会阻止后续标签解析。
4. complete 消息。

控制台对象通过 JSON 序列化并处理循环引用、BigInt、Error 和 DOM Element；父页面以 textContent 展示。修改 bootstrap 时注意它是字符串内原生 JavaScript，不使用 TypeScript 语法。
