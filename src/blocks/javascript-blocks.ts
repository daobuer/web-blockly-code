import * as Blockly from 'blockly';
import {
  createDynamicMutator,
  initializeDynamicShape,
  type DynamicItemBlock,
} from './dynamic-mutator';

/** 按当前文本段数量重建值输入；每个槽位都允许连接文本、变量或任意表达式。 */
function updateTextConcatShape(this: DynamicItemBlock): void {
  let existingIndex = 0;
  while (this.getInput(`SEGMENT${existingIndex}`)) {
    this.removeInput(`SEGMENT${existingIndex}`);
    existingIndex += 1;
  }
  for (let index = 0; index < this.itemCount_; index += 1) {
    this.appendValueInput(`SEGMENT${index}`)
      .setCheck(null)
      .appendField(`文本 / 变量 ${index + 1}`);
  }
}

/**
 * JavaScript 基础积木定义。
 * 变量积木复用 Blockly 变量模型，确保“定义 / 读取 / 赋值”共享同一个变量身份。
 */
export function defineJavaScriptBlocks(): void {
  // 拼接积木使用可展开的迷你工作区增删文本段，并自动处理连接保存和撤销重做。
  Blockly.Extensions.registerMutator(
    'js_text_concat_mutator',
    createDynamicMutator({
      containerType: 'js_text_concat_container',
      itemType: 'js_text_concat_item',
      inputPrefix: 'SEGMENT',
      defaultItemCount: 2,
      updateShape: updateTextConcatShape,
    }),
    initializeDynamicShape,
    ['js_text_concat_item'],
  );

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'js_text_concat',
      message0: '拼接文本与变量',
      output: 'String',
      style: 'text_blocks',
      mutator: 'js_text_concat_mutator',
      tooltip: '点击齿轮添加或删除文本段；每段可连接文本、变量或表达式，最终按顺序转为字符串拼接。',
    },
    {
      type: 'js_text_concat_container',
      message0: '文本段列表',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'STACK' }],
      style: 'text_blocks',
      tooltip: '在下方增删文本段，关闭此面板后更新拼接积木。',
      enableContextMenu: false,
    },
    {
      type: 'js_text_concat_item',
      message0: '文本段',
      previousStatement: null,
      nextStatement: null,
      style: 'text_blocks',
      tooltip: '拼接结果中的一个独立文本段。',
      enableContextMenu: false,
    },
    {
      type: 'js_variable_declare',
      message0: '定义 %1 变量 %2 初始值 %3',
      args0: [
        {
          type: 'field_dropdown',
          name: 'KIND',
          options: [
            ['let', 'let'],
            ['const', 'const'],
          ],
        },
        { type: 'field_variable', name: 'NAME', variable: 'value' },
        { type: 'input_value', name: 'VALUE' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'variable_blocks',
      tooltip: '使用 let 或 const 声明一个 JavaScript 变量。',
    },
    {
      type: 'js_array_create',
      message0: '创建数组 [ %1 , %2 , %3 ]',
      args0: [
        { type: 'input_value', name: 'ITEM0' },
        { type: 'input_value', name: 'ITEM1' },
        { type: 'input_value', name: 'ITEM2' },
      ],
      output: 'Array',
      style: 'list_blocks',
      tooltip: '创建最多包含三个初始元素的数组；空槽位不会写入数组。',
    },
    {
      type: 'js_array_push',
      message0: '向数组 %1 添加元素 %2',
      args0: [
        { type: 'input_value', name: 'ARRAY' },
        { type: 'input_value', name: 'VALUE' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'list_blocks',
      tooltip: '调用数组的 push 方法，在末尾添加一个元素。',
    },
    {
      type: 'js_object_create',
      message0: '创建对象 %1 键 %2 值 %3 %4 键 %5 值 %6',
      args0: [
        { type: 'input_dummy' },
        { type: 'field_input', name: 'KEY0', text: 'name' },
        { type: 'input_value', name: 'VALUE0' },
        { type: 'input_dummy' },
        { type: 'field_input', name: 'KEY1', text: 'value' },
        { type: 'input_value', name: 'VALUE1' },
      ],
      output: 'Object',
      style: 'object_blocks',
      tooltip: '创建包含两个属性的对象；没有连接值的属性会被忽略。',
    },
    {
      type: 'js_object_get',
      message0: '读取对象 %1 的属性 %2',
      args0: [
        { type: 'input_value', name: 'OBJECT' },
        { type: 'field_input', name: 'KEY', text: 'name' },
      ],
      output: null,
      style: 'object_blocks',
      tooltip: '通过方括号语法读取对象属性。',
    },
    {
      type: 'js_object_set',
      message0: '设置对象 %1 的属性 %2 为 %3',
      args0: [
        { type: 'input_value', name: 'OBJECT' },
        { type: 'field_input', name: 'KEY', text: 'name' },
        { type: 'input_value', name: 'VALUE' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'object_blocks',
      tooltip: '通过方括号语法新增或修改对象属性。',
    },
    {
      type: 'js_function_define',
      message0: '定义函数 %1 参数（逗号分隔）%2',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'myFunction' },
        { type: 'field_input', name: 'PARAMS', text: 'value' },
      ],
      message1: '执行 %1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      message2: '返回（可选）%1',
      args2: [{ type: 'input_value', name: 'RETURN' }],
      previousStatement: null,
      nextStatement: null,
      style: 'function_blocks',
      tooltip: '定义普通 JavaScript 函数，可填写多个以英文逗号分隔的参数。',
    },
    {
      type: 'js_function_call',
      message0: '调用函数 %1 参数（逗号分隔表达式）%2',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'myFunction' },
        { type: 'field_input', name: 'ARGS', text: '' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'function_blocks',
      tooltip: '调用函数并忽略返回值。参数框适合填写变量名或简单表达式。',
    },
    {
      type: 'js_function_call_value',
      message0: '调用函数 %1 参数 %2 并取得结果',
      args0: [
        { type: 'field_input', name: 'NAME', text: 'myFunction' },
        { type: 'field_input', name: 'ARGS', text: '' },
      ],
      output: null,
      style: 'function_blocks',
      tooltip: '调用函数并把返回值作为表达式使用。',
    },
    {
      type: 'js_return',
      message0: '返回 %1',
      args0: [{ type: 'input_value', name: 'VALUE' }],
      previousStatement: null,
      style: 'function_blocks',
      tooltip: '从当前函数返回一个值。',
    },
    {
      type: 'js_parameter_get',
      message0: '读取函数参数 %1',
      args0: [{ type: 'field_input', name: 'NAME', text: 'value' }],
      output: null,
      style: 'function_blocks',
      tooltip: '读取当前函数的一个参数，名称需与函数定义中的参数一致。',
    },
    {
      type: 'js_console',
      message0: '控制台 %1 %2',
      args0: [
        {
          type: 'field_dropdown',
          name: 'LEVEL',
          options: [
            ['输出', 'log'],
            ['提示', 'info'],
            ['警告', 'warn'],
            ['错误', 'error'],
          ],
        },
        { type: 'input_value', name: 'VALUE' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'console_blocks',
      tooltip: '向预览区控制台输出内容。',
    },
    {
      type: 'js_json_stringify',
      message0: '转换为 JSON 文本 %1',
      args0: [{ type: 'input_value', name: 'VALUE' }],
      output: 'String',
      style: 'text_blocks',
      tooltip: '把对象或数组格式化为便于阅读的两空格缩进 JSON。',
    },
    {
      type: 'js_set_timeout',
      message0: '等待 %1 毫秒后执行',
      args0: [{ type: 'input_value', name: 'DELAY', check: 'Number' }],
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      previousStatement: null,
      nextStatement: null,
      style: 'function_blocks',
      tooltip: '使用 setTimeout 延迟执行一组操作。',
    },
  ]);
}
