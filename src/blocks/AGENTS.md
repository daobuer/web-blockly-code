# blocks 实现说明

## 职责

本目录只定义 Blockly 积木结构：类型名、字段、输入、输出、上下连接、提示与主题样式，不生成 JavaScript。

## 文件

- `javascript-blocks.ts`：let/const 声明、数组、对象、属性读写、数组成员操作、函数定义/调用/返回、参数引用、JSON 和控制台等。
- `dom-blocks.ts`：元素创建/查询、内容、属性、样式、类名、插入、删除、事件绑定与事件对象操作。

## 约定

1. 自定义类型统一使用 `js_` 或 `dom_` 前缀，避免与 Blockly 内置类型冲突。
2. 值输入通过 `setCheck` 限制明显错误连接；需要通用 JavaScript 值时使用 `null`。
3. DOM 元素表达式输出标记为 `Element`，查询全部返回 `NodeList`。
4. 用户可输入的函数参数、对象键、CSS 属性等使用字段；复杂动态值使用 Value 输入。
5. 字段名是 generators 的公共契约，重命名字段必须同时改生成器与 XML 示例。
6. 主题样式名必须在 `editor/theme.ts` 中存在；工具箱入口必须在 `editor/toolbox.ts` 注册。

新增积木后需验证代码生成、撤销/重做、XML 示例兼容和 localStorage 序列化。
