# examples 实现说明

## 职责

`project-examples.ts` 提供内置 XML 项目与默认项目。示例不是模拟结果，载入后仍由同一套 Blockly 生成器产生 JavaScript 并在沙箱运行。

当前示例：

- `counter`：变量、元素创建、样式、插入、点击事件与计数器。
- `profile`：动态对象、动态数组、单级与 `address.city` 子属性链式读取/赋值、JSON 序列化、数组原型方法链式调用、DOM 文本和四个独立脚本容器。
- `greeter`：配置式函数参数与调用参数、输入事件、局部参数和事件目标属性。
- `functions`：覆盖函数定义、函数表达式对象方法、语句调用、返回值调用、显式 return、局部参数、自身/原型两级链式调用和 setTimeout；所有函数积木的 tooltip 也提供独立运行示例。

## XML 约定

- 根节点使用 Blockly 官方 XML 命名空间。
- 自定义变量声明字段 `NAME` 的 id 必须与 variables_get/set 的 `VAR` id 一致。
- 字段名、输入名与 blocks 定义严格一致。
- 示例语句通过 next 串联，避免载入后大量积木重叠。
- 所有可执行示例语句必须放入 `script_container`；需要验证多脚本时返回多个并列容器。
- 新增示例需加入 `PROJECT_EXAMPLES` 和 `ui/app-template.ts` 的示例菜单，并验证完整运行结果。
