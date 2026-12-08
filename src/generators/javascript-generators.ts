import * as Blockly from 'blockly';
import { javascriptGenerator, Order } from 'blockly/javascript';
import { registerFunctionGenerators } from './function-generators';

/** 读取值输入；未连接积木时使用符合当前表达式的默认值。 */
function valueOr(
  block: Blockly.Block,
  name: string,
  fallback: string,
  order: number = Order.NONE,
): string {
  return javascriptGenerator.valueToCode(block, name, order) || fallback;
}

/** 使用生成器的变量名数据库，保证自定义声明与内置变量积木名称一致。 */
function variableName(block: Blockly.Block): string {
  const variableId = String(block.getFieldValue('NAME') ?? 'value');
  return javascriptGenerator.getVariableName(variableId);
}

/** 注册 JavaScript 基础积木对应的代码生成器。 */
export function registerJavaScriptGenerators(): void {
  javascriptGenerator.forBlock.js_variable_declare = (block) => {
    // 变量定义同时输出中文说明：const 表示绑定不可重新赋值，let 表示后续可修改变量值。
    const kind = String(block.getFieldValue('KIND') ?? 'let');
    const name = variableName(block);
    const value = valueOr(block, 'VALUE', kind === 'const' ? 'null' : 'undefined');
    const comment = kind === 'const'
      ? `// 定义常量 ${name}：保存右侧表达式的计算结果，此绑定后续不能重新赋值。`
      : `// 定义变量 ${name}：保存右侧表达式的计算结果，后续可通过赋值积木修改。`;
    return `${comment}\n${kind} ${name} = ${value};\n`;
  };

  javascriptGenerator.forBlock.js_text_concat = (block) => {
    // 逐段显式 String 转换，避免数字变量使用 + 时意外执行数学加法。
    const segments: string[] = [];
    let index = 0;
    while (block.getInput(`SEGMENT${index}`)) {
      const value = valueOr(block, `SEGMENT${index}`, "''", Order.COMMA);
      segments.push(`String(${value})`);
      index += 1;
    }
    return [`[${segments.join(', ')}].join('')`, Order.FUNCTION_CALL];
  };

  javascriptGenerator.forBlock.js_primitive_undefined = () => ['undefined', Order.ATOMIC];
  javascriptGenerator.forBlock.js_primitive_null = () => ['null', Order.ATOMIC];
  javascriptGenerator.forBlock.js_expression = (block) => {
    // 保留用户表达式的原始语义，最外层括号确保嵌入其他运算时优先级稳定。
    const expression = String(block.getFieldValue('EXPRESSION') ?? '').trim() || 'undefined';
    return [`(${expression})`, Order.ATOMIC];
  };

  javascriptGenerator.forBlock.js_array_create = (block) => {
    // 按配置槽位生成元素，空槽位也保留为 undefined，确保数组长度与配置一致。
    const items: string[] = [];
    let index = 0;
    while (block.getInput(`ITEM${index}`)) {
      items.push(valueOr(block, `ITEM${index}`, 'undefined', Order.COMMA));
      index += 1;
    }
    return [`[${items.join(', ')}]`, Order.ATOMIC];
  };

  javascriptGenerator.forBlock.js_array_push = (block) => {
    const array = valueOr(block, 'ARRAY', '[]', Order.MEMBER);
    const value = valueOr(block, 'VALUE', 'null');
    return `${array}.push(${value});\n`;
  };

  javascriptGenerator.forBlock.js_object_create = (block) => {
    // 每个动态属性独立生成键值对，函数表达式因此可以直接成为对象自身方法。
    const properties: string[] = [];
    let index = 0;
    while (block.getInput(`VALUE${index}`)) {
      const key = javascriptGenerator.quote_(String(block.getFieldValue(`KEY${index}`) ?? `key${index}`));
      properties.push(`${key}: ${valueOr(block, `VALUE${index}`, 'undefined', Order.COMMA)}`);
      index += 1;
    }
    return [`{ ${properties.join(', ')} }`, Order.ATOMIC];
  };

  javascriptGenerator.forBlock.js_object_get = (block) => {
    const object = valueOr(block, 'OBJECT', '({})', Order.MEMBER);
    const key = javascriptGenerator.quote_(String(block.getFieldValue('KEY') ?? 'name'));
    return [`${object}[${key}]`, Order.MEMBER];
  };

  javascriptGenerator.forBlock.js_object_set = (block) => {
    const object = valueOr(block, 'OBJECT', '({})', Order.MEMBER);
    const key = javascriptGenerator.quote_(String(block.getFieldValue('KEY') ?? 'name'));
    const value = valueOr(block, 'VALUE', 'null');
    return `${object}[${key}] = ${value};\n`;
  };

  javascriptGenerator.forBlock.js_console = (block) => {
    const level = String(block.getFieldValue('LEVEL') ?? 'log');
    const value = valueOr(block, 'VALUE', "''");
    return `console.${level}(${value});\n`;
  };

  javascriptGenerator.forBlock.js_json_stringify = (block) => {
    const value = valueOr(block, 'VALUE', 'null');
    return [`JSON.stringify(${value}, null, 2)`, Order.FUNCTION_CALL];
  };

  javascriptGenerator.forBlock.js_set_timeout = (block) => {
    const delay = valueOr(block, 'DELAY', '1000', Order.COMMA);
    const statements = javascriptGenerator.statementToCode(block, 'DO');
    return `setTimeout(() => {\n${statements}}, ${delay});\n`;
  };

  // 函数相关生成规则独立维护，局部参数与链式调用不会分散在基础数据逻辑中。
  registerFunctionGenerators();
}
