# blocks 目录说明

本目录只定义积木结构、字段、动态形态和连接规则，代码生成统一放在 `src/generators`。

## 模块

- `javascript-blocks.ts`：变量声明、原始值、表达式、动态文本/数组/对象、对象属性路径和控制台积木。
- `variable-scope.ts`：变量声明与读取的自定义下拉字段、函数作用域链和可访问性检查。
- `function-blocks.ts`：配置式函数、参数、调用、对象方法链式调用、返回和定时器。
- `dynamic-mutator.ts`：动态项目通用 Mutator；负责项目数量序列化、连接保存/恢复和幂等注册。
- `dom-blocks.ts`、`style-blocks.ts`、`event-blocks.ts`：DOM 操作、样式定义/样式类和事件绑定。
- `script-blocks.ts`：无前后连接的顶层脚本容器，只有容器内部语句会被执行。
- `value-shadows.ts`：文本、数字、布尔等值输入影子积木。

## 变量字段

- `ScopedVariableField` 用于 `variables_get`：只列出当前位置作用域链内可访问的真实变量，不提供重命名或删除；空值显示“项目”，选中真实变量后不能清空。
- 函数内可以读取外层变量，函数外不能读取函数局部变量。UI 过滤之外，生成器必须继续调用 `isVariableAccessible`，防止积木移动后保留越权引用。
- `VariableDeclarationField` 用于 `js_variable_declare`：默认空值显示“等待命名”，不会创建 Blockly 变量模型；菜单只有“重命名变量”，真实命名后才加入“删除变量”。
- 重命名保留变量 ID；删除变量前必须确认。旧 XML 的 `<field name="NAME" id="...">` 由 `fromXml()` 恢复，兼容既有示例和 localStorage 项目。

## 动态与对象路径

- 文本拼接、数组、对象、函数参数、调用参数、链式调用和样式类使用 Mutator；子项采用所属分类色。
- `js_object_get` / `js_object_set` 的 `KEY` 字段是用英文句点分隔的属性路径，例如 `profile.address.city`；单级键名保持兼容，每一级在生成器中安全转义。
- 所有输入和字段名必须与生成器、工具箱和示例保持一致；新增积木同步修改对应模块及本目录文档。
