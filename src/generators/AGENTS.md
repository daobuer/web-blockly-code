# generators 实现说明

## 职责

将 blocks 中的自定义积木转换为真实、可读的 JavaScript。所有生成器注册到 `javascriptGenerator.forBlock`，表达式返回 `[code, Order]`，语句返回带换行的代码字符串。

## 实现规则

- `javascript-generators.ts` 提供变量、动态拼接、动态数组/对象、原始值、原始 JavaScript 表达式、JSON、控制台等生成逻辑；变量定义必须输出说明 let/const 语义的中文注释，拼接逐段使用 `String` 转换，原始表达式使用外层括号保持嵌入优先级。
- 未命名变量声明直接返回空字符串，不能计算右侧表达式；变量读取必须复核 `isVariableAccessible`，越权或未选择时生成 `undefined`。
- 对象属性路径由 `objectPropertyPath()` 按英文句点拆分，逐级用 `quote_` 转义并生成方括号访问；例如 `address.city` 生成 `["address"]["city"]`，读取和赋值共用此规则。
- `function-generators.ts` 提供函数定义/表达式/调用与对象链式调用生成逻辑；函数定义输出包含参数作用域和返回行为的中文文档，对象函数属性输出自身方法注释；自身方法使用方括号，原型方法使用点语法，每层通过参数数组展开传参。
- `script-generators.ts` 只生成脚本容器的 DO 语句；真实 script 标签由预览运行时逐段创建。
- `dom-generators.ts` 提供标准 DOM API 生成逻辑，不使用 jQuery 或模拟运行库；动态 CSS 类通过 `CSS.escape` 处理类名，并以字符串连接构造规则，避免值表达式破坏模板字符串。
- 空输入必须有合理默认值，例如数值 `0`、字符串 `""`、对象 `{}`、父元素 `document.body`。
- 字符串字段通过 `javascriptGenerator.quote_` 转义，禁止未经转义直接拼入字符串字面量。
- 操作数优先级使用 `Order` 明确标注，保证成员访问、调用、await 等表达式括号正确。
- 函数名使用 `getProcedureName`，Blockly 变量使用 `getVariableName`，避免非法标识符和命名冲突。
- 函数参数由 `blocks/function-blocks.ts` 的配置状态统一转换并去重；`js_parameter_get` 只能解析最近函数作用域中的参数，作用域外生成 `undefined`，不得注册为全局变量。

## 变量特殊约束

`editor/workspace.ts` 只遍历顶层脚本容器并逐段调用 `blockToCode`。显式 let/const 声明只从脚本内部收集；未显式声明的变量统一在首个脚本补 var。未包裹积木不得进入生成结果，也不得影响变量声明过滤。

## 新增生成器检查

- 独立表达式嵌套后括号是否正确。
- 语句是否包含必要分号与缩进。
- 用户字段中的引号、换行和 `</script>` 是否安全。
- 导出代码能否不依赖 Blockly 在普通浏览器直接执行。
