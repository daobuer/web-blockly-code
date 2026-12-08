# blocks 实现说明

## 职责

本目录只定义 Blockly 积木结构：类型名、字段、输入、输出、上下连接、提示与主题样式，不生成 JavaScript。

## 文件

- `javascript-blocks.ts`：let/const 声明、数据橙色数字/布尔值、null/undefined、原始 JavaScript 表达式、动态文本拼接、动态数组、动态对象、属性读写、数组成员操作、JSON 和控制台等。数字与布尔保留内置类型和生成器，仅覆盖显示样式。
- `function-blocks.ts`：配置式函数参数、函数定义/表达式/调用、局部参数读取，以及区分自身方法与原型方法的动态链式调用。
- `script-blocks.ts`：顶层脚本容器，只有语句输入，不提供上级、下级或值连接；容器使用 rgb(60, 180, 240)。
- `dom-blocks.ts`：元素创建/查询、内容、属性、动态 CSS 类、内联样式、类名、插入、删除、事件绑定与事件对象操作。
- `dynamic-mutator.ts`：文本、数组、对象、调用参数、链式层级和 CSS 样式项共用的动态 Mutator，负责增删子项、恢复输入连接、XML/JSON 数量持久化及数量上限保护。

## 约定

1. 自定义类型统一使用 `js_` 或 `dom_` 前缀，避免与 Blockly 内置类型冲突。
2. 值输入通过 `setCheck` 限制明显错误连接；需要通用 JavaScript 值时使用 `null`。
3. DOM 元素表达式输出标记为 `Element`，查询全部返回 `NodeList`。
4. 用户可输入的函数参数、对象键、CSS 属性等使用字段；复杂动态值使用 Value 输入。
5. 字段名是 generators 的公共契约，重命名字段必须同时改生成器与 XML 示例。
6. 主题样式名必须在 `editor/theme.ts` 中存在；工具箱入口必须在 `editor/toolbox.ts` 注册。
7. 动态积木必须通过 Mutator 迷你工作区修改数量，不在 `init` 中直接无事件地增删输入；形状刷新时需要保留已有字段值。
8. 积木及 Mutator 容器/子项只能使用 DESIGN.md 规定的七种 RGB 分类色；脚本容器不得添加上下语句连接。

新增积木后需验证代码生成、撤销/重做、XML 示例兼容和 localStorage 序列化。动态积木还要检查增删项目后原有连接是否恢复。
