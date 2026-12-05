# generators 实现说明

## 职责

将 blocks 中的自定义积木转换为真实、可读的 JavaScript。所有生成器注册到 `javascriptGenerator.forBlock`，表达式返回 `[code, Order]`，语句返回带换行的代码字符串。

## 实现规则

- `javascript-generators.ts` 提供变量、动态拼接、数据结构、函数、JSON、控制台等生成逻辑；拼接逐段使用 `String` 转换，避免数字被误做加法。
- `dom-generators.ts` 提供标准 DOM API 生成逻辑，不使用 jQuery 或模拟运行库；动态 CSS 类通过 `CSS.escape` 处理类名，并以字符串连接构造规则，避免值表达式破坏模板字符串。
- 空输入必须有合理默认值，例如数值 `0`、字符串 `""`、对象 `{}`、父元素 `document.body`。
- 字符串字段通过 `javascriptGenerator.quote_` 转义，禁止未经转义直接拼入字符串字面量。
- 操作数优先级使用 `Order` 明确标注，保证成员访问、调用、await 等表达式括号正确。
- 函数名使用 `getProcedureName`，Blockly 变量使用 `getVariableName`，避免非法标识符和命名冲突。
- 函数参数由本地 `toSafeIdentifier` 处理，`js_parameter_get` 必须复用同一规则。

## 变量特殊约束

Blockly 默认 finish 会为变量统一添加 `var`。自定义声明积木输出 let/const 后，`editor/workspace.ts` 会去除自动 var，再为未显式声明的变量补 var。不要单独修改一端导致重复声明。

## 新增生成器检查

- 独立表达式嵌套后括号是否正确。
- 语句是否包含必要分号与缩进。
- 用户字段中的引号、换行和 `</script>` 是否安全。
- 导出代码能否不依赖 Blockly 在普通浏览器直接执行。
