import * as Blockly from 'blockly';
import { javascriptGenerator, Order } from 'blockly/javascript';
import { registerFunctionGenerators } from './function-generators';
import { isVariableAccessible, ScopedVariableField, VariableDeclarationField } from '../blocks/variable-scope';

/** 读取值输入；未连接积木时使用符合当前表达式的默认值。 */
function valueOr(
  block: Blockly.Block,
  name: string,
  fallback: string,
  order: number = Order.NONE,
): string {
  return javascriptGenerator.valueToCode(block, name, order) || fallback;
}

/**
 * 将对象积木中的“属性路径”转换成逐层方括号访问。
 * 例如 profile.address.city 会生成 ["profile"]["address"]["city"]；
 * 每一级都通过 Blockly 的字符串转义处理，特殊键名不会破坏生成代码。
 */
function objectPropertyPath(block: Blockly.Block): string {
  const rawPath = String(block.getFieldValue('KEY') ?? 'name');
  const segments = rawPath.split('.').map((segment) => segment.trim()).filter(Boolean);
  const path = segments.length > 0 ? segments : ['name'];
  return path.map((segment) => `[${javascriptGenerator.quote_(segment)}]`).join('');
}

/** 注册 JavaScript 基础积木对应的代码生成器。 */
export function registerJavaScriptGenerators(): void {
  javascriptGenerator.forBlock.js_variable_declare = (block) => {
    const field = block.getField('NAME');
    const model = field instanceof VariableDeclarationField ? field.getVariable() : null;
    // “等待命名”只是空占位：不生成声明，也不计算右侧表达式，避免产生任何变量或副作用。
    if (!model) return '';
    // 真实变量定义同时输出中文说明：const 表示绑定不可重新赋值，let 表示后续可修改变量值。
    const kind = String(block.getFieldValue('KIND') ?? 'let');
    const name = javascriptGenerator.getVariableName(model.getId());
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

  javascriptGenerator.forBlock.variables_get = (block) => {
    const field = block.getField('VAR');
    const variable = field instanceof ScopedVariableField ? field.getVariable() : null;
    // 下拉和生成器共用作用域检查；积木被移动到函数外后，旧引用会安全降级为 undefined。
    if (!variable || !isVariableAccessible(block, variable.getId())) {
      return ['undefined', Order.ATOMIC];
    }
    return [javascriptGenerator.getVariableName(variable.getId()), Order.ATOMIC];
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
    return [`${object}${objectPropertyPath(block)}`, Order.MEMBER];
  };

  javascriptGenerator.forBlock.js_object_set = (block) => {
    const object = valueOr(block, 'OBJECT', '({})', Order.MEMBER);
    const value = valueOr(block, 'VALUE', 'null');
    return `${object}${objectPropertyPath(block)} = ${value};\n`;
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
