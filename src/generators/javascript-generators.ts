import * as Blockly from 'blockly';
import { javascriptGenerator, Order } from 'blockly/javascript';

/** 常用 JavaScript 保留字，避免函数字段生成无法解析的参数名。 */
const RESERVED_WORDS = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'delete', 'do', 'else', 'export', 'extends', 'finally', 'for',
  'function', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'return',
  'static', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var',
  'void', 'while', 'with', 'yield',
]);

/** 将积木文本字段转换为稳定、合法的 JavaScript 标识符。 */
function toIdentifier(value: string, fallback: string): string {
  const cleaned = value.trim().replace(/[^A-Za-z0-9_$]/g, '_');
  const withValidStart = /^[A-Za-z_$]/.test(cleaned) ? cleaned : `_${cleaned}`;
  return !withValidStart || RESERVED_WORDS.has(withValidStart) ? fallback : withValidStart;
}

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

/** 函数定义和两类调用积木共用同一套函数名生成规则。 */
function functionName(block: Blockly.Block): string {
  const rawName = String(block.getFieldValue('NAME') ?? 'myFunction');
  return javascriptGenerator.getProcedureName(rawName || 'myFunction');
}

/** 解析函数参数字段，并剔除空参数和重复参数。 */
function parameterList(block: Blockly.Block): string {
  const rawParameters = String(block.getFieldValue('PARAMS') ?? '');
  const names = rawParameters
    .split(',')
    .map((name, index) => toIdentifier(name, `param${index + 1}`))
    .filter((name, index, allNames) => name && allNames.indexOf(name) === index);
  return names.join(', ');
}

/** 注册 JavaScript 基础积木对应的代码生成器。 */
export function registerJavaScriptGenerators(): void {
  javascriptGenerator.forBlock.js_variable_declare = (block) => {
    const kind = String(block.getFieldValue('KIND') ?? 'let');
    const value = valueOr(block, 'VALUE', kind === 'const' ? 'null' : 'undefined');
    return `${kind} ${variableName(block)} = ${value};\n`;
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

  javascriptGenerator.forBlock.js_array_create = (block) => {
    const items = [0, 1, 2]
      .filter((index) => block.getInputTargetBlock(`ITEM${index}`))
      .map((index) => valueOr(block, `ITEM${index}`, 'null'));
    return [`[${items.join(', ')}]`, Order.ATOMIC];
  };

  javascriptGenerator.forBlock.js_array_push = (block) => {
    const array = valueOr(block, 'ARRAY', '[]', Order.MEMBER);
    const value = valueOr(block, 'VALUE', 'null');
    return `${array}.push(${value});\n`;
  };

  javascriptGenerator.forBlock.js_object_create = (block) => {
    const properties = [0, 1]
      .filter((index) => block.getInputTargetBlock(`VALUE${index}`))
      .map((index) => {
        const key = javascriptGenerator.quote_(String(block.getFieldValue(`KEY${index}`) ?? `key${index}`));
        return `${key}: ${valueOr(block, `VALUE${index}`, 'null')}`;
      });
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

  javascriptGenerator.forBlock.js_function_define = (block) => {
    const name = functionName(block);
    const parameters = parameterList(block);
    const statements = javascriptGenerator.statementToCode(block, 'DO');
    const returnValue = block.getInputTargetBlock('RETURN')
      ? `${javascriptGenerator.INDENT}return ${valueOr(block, 'RETURN', 'undefined')};\n`
      : '';
    return `function ${name}(${parameters}) {\n${statements}${returnValue}}\n`;
  };

  const generateCall = (block: Blockly.Block): string => {
    const args = String(block.getFieldValue('ARGS') ?? '').trim();
    return `${functionName(block)}(${args})`;
  };

  javascriptGenerator.forBlock.js_function_call = (block) => `${generateCall(block)};\n`;
  javascriptGenerator.forBlock.js_function_call_value = (block) => [generateCall(block), Order.FUNCTION_CALL];

  javascriptGenerator.forBlock.js_return = (block) => {
    const value = valueOr(block, 'VALUE', 'undefined');
    return `return ${value};\n`;
  };

  javascriptGenerator.forBlock.js_parameter_get = (block) => {
    const name = toIdentifier(String(block.getFieldValue('NAME') ?? 'value'), 'param1');
    return [name, Order.ATOMIC];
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
}
