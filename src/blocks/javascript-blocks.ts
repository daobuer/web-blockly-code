import * as Blockly from 'blockly';
import {
  createDynamicMutator,
  initializeDynamicShape,
  registerMutatorOnce,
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

/** 数组形状只负责元素值输入，元素数量完全由 Mutator 中的子项决定。 */
function updateArrayShape(this: DynamicItemBlock): void {
  let existingIndex = 0;
  while (this.getInput(`ITEM${existingIndex}`)) {
    this.removeInput(`ITEM${existingIndex}`);
    existingIndex += 1;
  }
  for (let index = 0; index < this.itemCount_; index += 1) {
    this.appendValueInput(`ITEM${index}`).setCheck(null).appendField(`元素 ${index + 1}`);
  }
}

/** 重建对象属性输入前保留键名，避免增删属性后覆盖用户已经填写的内容。 */
function updateObjectShape(this: DynamicItemBlock): void {
  const existingKeys: string[] = [];
  let existingIndex = 0;
  while (this.getInput(`VALUE${existingIndex}`)) {
    existingKeys.push(String(this.getFieldValue(`KEY${existingIndex}`) ?? ''));
    this.removeInput(`VALUE${existingIndex}`);
    existingIndex += 1;
  }
  const defaultKeys = ['name', 'value'];
  for (let index = 0; index < this.itemCount_; index += 1) {
    const key = existingKeys[index] ?? defaultKeys[index] ?? `key${index + 1}`;
    this.appendValueInput(`VALUE${index}`)
      .setCheck(null)
      .appendField('属性')
      .appendField(new Blockly.FieldTextInput(key), `KEY${index}`)
      .appendField('值');
  }
}

/** 保留内置积木全部行为，仅在其原生初始化结束后覆盖为数据分类色。 */
function applyDataStyleToBuiltInBlock(type: 'math_number' | 'logic_boolean'): void {
  const definition = Blockly.Blocks[type] as (typeof Blockly.Blocks)[string] & { dataStyleApplied?: boolean };
  if (definition.dataStyleApplied) return;
  const originalInit = definition.init;
  if (!originalInit) return;
  definition.init = function (this: Blockly.Block): void {
    originalInit.call(this);
    this.setStyle('data_blocks');
  };
  definition.dataStyleApplied = true;
}

/**
 * JavaScript 基础积木定义。
 * 变量积木复用 Blockly 变量模型，确保“定义 / 读取 / 赋值”共享同一个变量身份。
 */
export function defineJavaScriptBlocks(): void {
  applyDataStyleToBuiltInBlock('math_number');
  applyDataStyleToBuiltInBlock('logic_boolean');

  // 拼接积木使用可展开的迷你工作区增删文本段，并自动处理连接保存和撤销重做。
  registerMutatorOnce(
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

  registerMutatorOnce(
    'js_array_create_mutator',
    createDynamicMutator({
      containerType: 'js_array_create_container',
      itemType: 'js_array_create_item',
      inputPrefix: 'ITEM',
      defaultItemCount: 3,
      minimumItemCount: 0,
      updateShape: updateArrayShape,
    }),
    initializeDynamicShape,
    ['js_array_create_item'],
  );
  registerMutatorOnce(
    'js_object_create_mutator',
    createDynamicMutator({
      containerType: 'js_object_create_container',
      itemType: 'js_object_create_item',
      inputPrefix: 'VALUE',
      defaultItemCount: 2,
      minimumItemCount: 0,
      updateShape: updateObjectShape,
    }),
    initializeDynamicShape,
    ['js_object_create_item'],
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
      style: 'data_blocks',
      tooltip: '详细定义：let 创建可重新赋值的变量，const 创建不可重新赋值的常量绑定；右侧输入会在定义时计算一次。生成代码也会附带中文作用说明。',
    },
    {
      type: 'js_primitive_undefined',
      message0: 'undefined',
      output: null,
      style: 'data_blocks',
      tooltip: 'JavaScript 原始值 undefined，可表示尚未赋值或不存在的结果。',
    },
    {
      type: 'js_primitive_null',
      message0: 'null',
      output: null,
      style: 'data_blocks',
      tooltip: 'JavaScript 原始值 null，可表示明确的空值。',
    },
    {
      type: 'js_expression',
      message0: 'JavaScript 表达式 %1',
      args0: [{ type: 'field_input', name: 'EXPRESSION', text: '1 + 2' }],
      output: null,
      style: 'logic_blocks',
      tooltip: '输入一个原始 JavaScript 表达式并作为值输出，例如 user.name、items.length 或 a + b。',
    },
    {
      type: 'js_array_create',
      message0: '创建数组',
      output: 'Array',
      style: 'list_blocks',
      mutator: 'js_array_create_mutator',
      tooltip: '点击齿轮增删数组元素；每个元素都可以连接变量、对象或其他表达式。',
    },
    {
      type: 'js_array_create_container',
      message0: '数组元素列表',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'STACK' }],
      style: 'list_blocks',
      enableContextMenu: false,
    },
    {
      type: 'js_array_create_item',
      message0: '数组元素',
      previousStatement: null,
      nextStatement: null,
      style: 'list_blocks',
      enableContextMenu: false,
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
      message0: '创建对象',
      output: 'Object',
      style: 'object_blocks',
      mutator: 'js_object_create_mutator',
      tooltip: '点击齿轮增删属性；每个属性都有独立键名和值输入，值可以连接变量或函数表达式。',
    },
    {
      type: 'js_object_create_container',
      message0: '对象属性列表',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'STACK' }],
      style: 'object_blocks',
      enableContextMenu: false,
    },
    {
      type: 'js_object_create_item',
      message0: '对象属性',
      previousStatement: null,
      nextStatement: null,
      style: 'object_blocks',
      enableContextMenu: false,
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
      tooltip: '在指定毫秒后执行一次内部语句。运行示例：等待 200 毫秒后执行控制台输出“延迟任务已执行”，页面初始化不会被定时器阻塞。',
    },
  ]);

}
