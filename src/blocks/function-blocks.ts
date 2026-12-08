import * as Blockly from 'blockly';
import {
  createDynamicMutator,
  initializeDynamicShape,
  registerMutatorOnce,
  type DynamicItemBlock,
} from './dynamic-mutator';

/** 带配置式参数列表的函数积木，参数只保存在当前积木而非全局变量表。 */
interface FunctionParameterBlock extends Blockly.Block {
  parameters_: string[];
  updateShape_(): void;
}

/** 常用保留字需要被排除，避免配置参数后生成无法解析的函数。 */
const RESERVED_WORDS = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'delete', 'do', 'else', 'export', 'extends', 'finally', 'for',
  'function', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'return',
  'static', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var',
  'void', 'while', 'with', 'yield',
]);

/** 将配置面板中的参数变量名转换为合法 JavaScript 局部标识符。 */
function toParameterIdentifier(value: string, index: number): string {
  const cleaned = value.trim().replace(/[^A-Za-z0-9_$]/g, '_');
  const validStart = /^[A-Za-z_$]/.test(cleaned) ? cleaned : `_${cleaned}`;
  return !validStart || RESERVED_WORDS.has(validStart) ? `param${index + 1}` : validStart;
}

/** 读取并去重当前函数的参数，供函数外观、参数下拉和代码生成共同使用。 */
export function getFunctionParameterNames(block: Blockly.Block): string[] {
  const functionBlock = block as FunctionParameterBlock;
  const parameters = Array.isArray(functionBlock.parameters_) ? functionBlock.parameters_ : [];
  const identifiers = parameters.map((name, index) => toParameterIdentifier(String(name), index));
  return identifiers.filter((name, index) => identifiers.indexOf(name) === index);
}

/** 判断积木是否属于支持局部参数的函数作用域。 */
function isFunctionScope(block: Blockly.Block): block is FunctionParameterBlock {
  return block.type === 'js_function_define' || block.type === 'js_function_expression';
}

/** 沿父级连接寻找最近函数，嵌套函数不会错误读取外层函数的参数。 */
function findParameterScope(block: Blockly.Block): FunctionParameterBlock | null {
  let parent = block.getParent();
  while (parent) {
    if (isFunctionScope(parent)) return parent;
    parent = parent.getParent();
  }
  return null;
}

/** 参数下拉只列出最近函数作用域中的局部变量，函数外没有可读取的参数。 */
function parameterOptions(this: Blockly.FieldDropdown): Array<[string, string]> {
  const sourceBlock = this.getSourceBlock();
  if (!sourceBlock) return [['（仅可在函数内使用）', '']];
  const scope = findParameterScope(sourceBlock);
  if (!scope) return [['（仅可在函数内使用）', '']];
  const options = getFunctionParameterNames(scope).map((name) => [name, name] as [string, string]);
  return options.length > 0 ? options : [['（请先在函数齿轮中添加参数）', '']];
}

/** 保留序列化中的参数值，即使它暂时不在当前下拉列表中也不静默改写。 */
function preserveDropdownValue(value: string): string {
  return value;
}

/** 校验参数引用是否属于当前函数；合法时返回局部标识符，否则返回 null。 */
export function resolveParameterName(block: Blockly.Block): string | null {
  const scope = findParameterScope(block);
  const selected = String(block.getFieldValue('NAME') ?? '');
  if (!scope || !selected) return null;
  return getFunctionParameterNames(scope).includes(selected) ? selected : null;
}

/** 函数定义和函数表达式共用参数摘要外观，摘要不会创建额外输入或变量。 */
function updateParameterSummary(this: FunctionParameterBlock): void {
  const input = this.getInput('PARAMETERS');
  if (!input) return;
  if (this.getField('PARAM_LIST')) input.removeField('PARAM_LIST');
  const parameters = getFunctionParameterNames(this);
  input.appendField(parameters.length > 0 ? parameters.join(', ') : '无参数', 'PARAM_LIST');
}

/** 创建函数参数 Mutator；子项字段才是真正的参数变量定义。 */
function createParameterMutator() {
  return {
    parameters_: [] as string[],
    updateShape_: updateParameterSummary,

    mutationToDom(this: FunctionParameterBlock): Element {
      const mutation = Blockly.utils.xml.createElement('mutation');
      getFunctionParameterNames(this).forEach((name) => {
        const parameter = Blockly.utils.xml.createElement('arg');
        parameter.setAttribute('name', name);
        mutation.appendChild(parameter);
      });
      return mutation;
    },

    domToMutation(this: FunctionParameterBlock, mutation: Element): void {
      this.parameters_ = Array.from(mutation.children)
        .filter((child) => child.tagName.toLowerCase() === 'arg')
        .map((child) => child.getAttribute('name') ?? '')
        .filter(Boolean);
      this.updateShape_();
    },

    saveExtraState(this: FunctionParameterBlock): { parameters: string[] } {
      return { parameters: [...this.parameters_] };
    },

    loadExtraState(this: FunctionParameterBlock, state: { parameters?: string[] }): void {
      this.parameters_ = Array.isArray(state.parameters) ? [...state.parameters] : [];
      this.updateShape_();
    },

    /** 把每个参数变量定义映射成配置工作区中的一个独立参数子积木。 */
    decompose(this: FunctionParameterBlock, workspace: Blockly.WorkspaceSvg): Blockly.BlockSvg {
      const container = workspace.newBlock('js_function_parameter_container');
      container.initSvg();
      let connection = container.getInput('STACK')?.connection;
      const parameters = this.parameters_.length > 0 ? this.parameters_ : [];
      parameters.forEach((name) => {
        const item = workspace.newBlock('js_function_parameter_item');
        item.setFieldValue(name, 'NAME');
        item.initSvg();
        if (connection && item.previousConnection) connection.connect(item.previousConnection);
        connection = item.nextConnection;
      });
      return container;
    },

    /** 关闭配置时只把参数写回当前函数，不注册到 Blockly 全局变量模型。 */
    compose(this: FunctionParameterBlock, container: Blockly.Block): void {
      const names: string[] = [];
      let item = container.getInputTargetBlock('STACK');
      while (item && !item.isInsertionMarker()) {
        names.push(String(item.getFieldValue('NAME') ?? `param${names.length + 1}`));
        item = item.getNextBlock();
      }
      this.parameters_ = names;
      this.updateShape_();
    },
  };
}

/** 函数参数 Mutator 初始化时确保状态可序列化，再刷新参数摘要。 */
function initializeParameterShape(this: FunctionParameterBlock): void {
  this.parameters_ = Array.isArray(this.parameters_) ? this.parameters_ : [];
  this.updateShape_();
}

/** 函数调用的每个参数都是标准值输入，可插入文本、变量或任意表达式积木。 */
function updateFunctionCallShape(this: DynamicItemBlock): void {
  let existingIndex = 0;
  while (this.getInput(`ARG${existingIndex}`)) {
    this.removeInput(`ARG${existingIndex}`);
    existingIndex += 1;
  }
  for (let index = 0; index < this.itemCount_; index += 1) {
    this.appendValueInput(`ARG${index}`).setCheck(null).appendField(`参数 ${index + 1}`);
  }
}

/** 常见原型方法集中声明，下拉值中的 prototype 前缀用于和自身方法做结构区分。 */
const PROTOTYPE_METHODS = [
  ['原型 · Array.map()', 'prototype:map'],
  ['原型 · Array.filter()', 'prototype:filter'],
  ['原型 · Array.reduce()', 'prototype:reduce'],
  ['原型 · Array.slice()', 'prototype:slice'],
  ['原型 · Array.join()', 'prototype:join'],
  ['原型 · Array.push()', 'prototype:push'],
  ['原型 · String.toUpperCase()', 'prototype:toUpperCase'],
  ['原型 · String.toLowerCase()', 'prototype:toLowerCase'],
  ['原型 · String.trim()', 'prototype:trim'],
  ['原型 · String.split()', 'prototype:split'],
  ['原型 · Number.toFixed()', 'prototype:toFixed'],
  ['原型 · Object.hasOwnProperty()', 'prototype:hasOwnProperty'],
  ['原型 · Object.toString()', 'prototype:toString'],
] as const;

/** 判断对象属性值是否为函数表达式，只有函数属性才会出现在“自身方法”选项中。 */
function isDirectFunctionProperty(valueBlock: Blockly.Block | null): boolean {
  return valueBlock?.type === 'js_function_expression';
}

/** 扫描工作区对象定义，提取由函数表达式定义的自身方法名。 */
function getOwnMethodNames(workspace: Blockly.Workspace): string[] {
  const names = new Set<string>();
  workspace.getAllBlocks(false).forEach((block) => {
    if (block.type === 'js_object_create') {
      let index = 0;
      while (block.getInput(`VALUE${index}`)) {
        if (isDirectFunctionProperty(block.getInputTargetBlock(`VALUE${index}`))) {
          names.add(String(block.getFieldValue(`KEY${index}`) ?? `method${index + 1}`));
        }
        index += 1;
      }
    }
    if (block.type === 'js_object_set' && isDirectFunctionProperty(block.getInputTargetBlock('VALUE'))) {
      names.add(String(block.getFieldValue('KEY') ?? 'method'));
    }
  });
  return [...names].filter(Boolean);
}

type MethodMenuOption = [string, string] | 'separator';

/** 自身方法与原型方法分两组并用分隔线隔开，调用者能明确知道方法来源。 */
function methodOptions(this: Blockly.FieldDropdown): MethodMenuOption[] {
  const sourceBlock = this.getSourceBlock();
  const ownNames = sourceBlock?.workspace ? getOwnMethodNames(sourceBlock.workspace) : [];
  const ownOptions: MethodMenuOption[] = ownNames.length > 0
    ? ownNames.map((name) => [`自身 · ${name}()`, `own:${name}`])
    : [['自身 · 尚未定义函数属性', 'own:']];
  return [
    ...ownOptions,
    Blockly.FieldDropdown.SEPARATOR,
    ...PROTOTYPE_METHODS.map(([label, value]) => [label, value] as [string, string]),
  ];
}

/** 链式调用每一层都有方法下拉和参数数组输入，并保留已有层级的方法选择。 */
function updateChainCallShape(this: DynamicItemBlock): void {
  const selectedMethods: string[] = [];
  let existingIndex = 0;
  while (this.getInput(`ARGUMENTS${existingIndex}`)) {
    selectedMethods.push(String(this.getFieldValue(`METHOD${existingIndex}`) ?? 'prototype:toString'));
    this.removeInput(`ARGUMENTS${existingIndex}`);
    existingIndex += 1;
  }
  for (let index = 0; index < this.itemCount_; index += 1) {
    const method = new Blockly.FieldDropdown(methodOptions, preserveDropdownValue);
    this.appendValueInput(`ARGUMENTS${index}`)
      .setCheck('Array')
      .appendField(`第 ${index + 1} 层`)
      .appendField(method, `METHOD${index}`)
      .appendField('参数数组');
    this.setFieldValue(selectedMethods[index] ?? 'prototype:toString', `METHOD${index}`);
  }
}

/** 注册函数、局部参数、函数表达式和多层级对象方法调用积木。 */
export function defineFunctionBlocks(): void {
  registerMutatorOnce(
    'js_function_parameters_mutator',
    createParameterMutator(),
    initializeParameterShape,
    ['js_function_parameter_item'],
  );
  registerMutatorOnce(
    'js_function_call_mutator',
    createDynamicMutator({
      containerType: 'js_function_call_container',
      itemType: 'js_function_call_item',
      inputPrefix: 'ARG',
      defaultItemCount: 0,
      minimumItemCount: 0,
      updateShape: updateFunctionCallShape,
    }),
    initializeDynamicShape,
    ['js_function_call_item'],
  );
  registerMutatorOnce(
    'js_object_chain_call_mutator',
    createDynamicMutator({
      containerType: 'js_object_chain_call_container',
      itemType: 'js_object_chain_call_item',
      inputPrefix: 'ARGUMENTS',
      defaultItemCount: 1,
      updateShape: updateChainCallShape,
    }),
    initializeDynamicShape,
    ['js_object_chain_call_item'],
  );

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'js_function_define',
      message0: '定义函数 %1',
      args0: [{ type: 'field_input', name: 'NAME', text: 'myFunction' }],
      message1: '参数 %1',
      args1: [{ type: 'input_dummy', name: 'PARAMETERS' }],
      message2: '执行 %1',
      args2: [{ type: 'input_statement', name: 'DO' }],
      message3: '返回（可选）%1',
      args3: [{ type: 'input_value', name: 'RETURN' }],
      previousStatement: null,
      nextStatement: null,
      style: 'function_blocks',
      mutator: 'js_function_parameters_mutator',
      tooltip: '定义带局部参数和可选返回值的函数。运行示例：定义 double(value)，返回 value × 2，再使用“调用函数并取得结果”计算 double(3) 得到 6。',
    },
    {
      type: 'js_function_expression',
      message0: '函数表达式',
      message1: '参数 %1',
      args1: [{ type: 'input_dummy', name: 'PARAMETERS' }],
      message2: '执行 %1',
      args2: [{ type: 'input_statement', name: 'DO' }],
      message3: '返回（可选）%1',
      args3: [{ type: 'input_value', name: 'RETURN' }],
      output: 'Function',
      style: 'function_blocks',
      mutator: 'js_function_parameters_mutator',
      tooltip: '定义匿名函数或对象自身方法。运行示例：在对象中新增 multiply 属性并连接本积木，参数 factor 返回 factor × 2，再用链式调用 calculator.multiply([3]) 得到 6。',
    },
    {
      type: 'js_function_parameter_container',
      message0: '局部参数变量列表',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'STACK' }],
      style: 'function_blocks',
      enableContextMenu: false,
    },
    {
      type: 'js_function_parameter_item',
      message0: '定义参数变量 %1',
      args0: [{ type: 'field_input', name: 'NAME', text: 'value' }],
      previousStatement: null,
      nextStatement: null,
      style: 'function_blocks',
      enableContextMenu: false,
    },
    {
      type: 'js_function_call',
      message0: '调用函数 %1',
      args0: [{ type: 'field_input', name: 'NAME', text: 'myFunction' }],
      previousStatement: null,
      nextStatement: null,
      style: 'function_blocks',
      mutator: 'js_function_call_mutator',
      tooltip: '执行函数但忽略返回值；齿轮可增删参数。运行示例：调用 describeValue，并给参数 1 连接文本“定时器”，函数体会输出内容并启动延迟任务。',
    },
    {
      type: 'js_function_call_value',
      message0: '调用函数 %1 并取得结果',
      args0: [{ type: 'field_input', name: 'NAME', text: 'myFunction' }],
      output: null,
      style: 'function_blocks',
      mutator: 'js_function_call_mutator',
      tooltip: '调用函数并把返回值作为表达式。运行示例：将 double 的参数 1 连接数字 3，再把本积木连接到控制台，输出结果为 6。',
    },
    {
      type: 'js_function_call_container',
      message0: '调用参数列表',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'STACK' }],
      style: 'function_blocks',
      enableContextMenu: false,
    },
    {
      type: 'js_function_call_item',
      message0: '调用参数',
      previousStatement: null,
      nextStatement: null,
      style: 'function_blocks',
      enableContextMenu: false,
    },
    {
      type: 'js_object_chain_call',
      message0: '链式调用对象 %1',
      args0: [{ type: 'input_value', name: 'OBJECT' }],
      output: null,
      style: 'function_blocks',
      mutator: 'js_object_chain_call_mutator',
      tooltip: '按层级连续调用对象方法。运行示例：第 1 层选择自身 multiply、参数数组 [3]，第 2 层选择原型 toFixed、参数数组 [1]，calculator 最终返回字符串“6.0”。',
    },
    {
      type: 'js_object_chain_call_container',
      message0: '链式调用层级',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'STACK' }],
      style: 'function_blocks',
      enableContextMenu: false,
    },
    {
      type: 'js_object_chain_call_item',
      message0: '方法调用层级',
      previousStatement: null,
      nextStatement: null,
      style: 'function_blocks',
      enableContextMenu: false,
    },
    {
      type: 'js_return',
      message0: '返回 %1',
      args0: [{ type: 'input_value', name: 'VALUE' }],
      previousStatement: null,
      style: 'function_blocks',
      tooltip: '立即结束当前函数并返回值。运行示例：在 describeValue(value) 函数体末尾返回拼接文本“处理结果：”与 value，调用后可在控制台查看返回结果。',
    },
  ]);

  // 参数读取需要在运行时沿父级查找作用域，因此使用动态下拉而非静态 JSON 选项。
  Blockly.Blocks.js_parameter_get = {
    init(this: Blockly.Block): void {
      const parameter = new Blockly.FieldDropdown(parameterOptions, preserveDropdownValue);
      this.appendDummyInput('PARAMETER').appendField('读取函数参数').appendField(parameter, 'NAME');
      this.setOutput(true, null);
      this.setStyle('function_blocks');
      this.setTooltip('读取最近函数的局部参数，不会访问外层函数或全局变量。运行示例：在 double(value) 中把本积木选择为 value，并连接数学乘法 value × 2。');
    },
  };
}
