import * as Blockly from 'blockly';
import { javascriptGenerator, Order } from 'blockly/javascript';
import {
  getFunctionParameterNames,
  resolveParameterName,
} from '../blocks/function-blocks';

/** 读取函数模块中的值输入，空槽位使用调用方指定的安全默认值。 */
function valueOr(
  block: Blockly.Block,
  name: string,
  fallback: string,
  order: number = Order.NONE,
): string {
  return javascriptGenerator.valueToCode(block, name, order) || fallback;
}

/** 定义与调用共用本地标识符规则，避免非法字符并消除名称数据库的映射依赖。 */
function functionName(block: Blockly.Block): string {
  const rawName = String(block.getFieldValue('NAME') ?? 'myFunction');
  const cleaned = rawName.trim().replace(/[^a-zA-Z0-9_$]/g, '_');
  const withValidStart = /^[a-zA-Z_$]/.test(cleaned) ? cleaned : `fn_${cleaned}`;
  return RESERVED_WORDS.has(withValidStart) ? `${withValidStart}_fn` : (withValidStart || 'myFunction');
}

const RESERVED_WORDS = new Set(['var', 'let', 'const', 'function', 'return', 'if', 'else', 'for', 'while', 'new', 'class']);

/** 生成函数主体；参数来自当前积木的配置状态，不进入全局变量声明列表。 */
function functionBody(block: Blockly.Block): { parameters: string; body: string } {
  const parameters = getFunctionParameterNames(block).join(', ');
  const statements = javascriptGenerator.statementToCode(block, 'DO');
  const returnValue = block.getInputTargetBlock('RETURN')
    ? `${javascriptGenerator.INDENT}return ${valueOr(block, 'RETURN', 'undefined')};\n`
    : '';
  return { parameters, body: `${statements}${returnValue}` };
}

/** 根据配置生成中文函数文档，明确参数作用域、执行内容和返回值来源。 */
function functionComment(block: Blockly.Block, name: string): string {
  const parameters = getFunctionParameterNames(block);
  const parameterDescription = parameters.length > 0 ? parameters.join('、') : '无';
  const returnDescription = block.getInputTargetBlock('RETURN') || hasReturnStatement(block)
    ? '执行 return 后向调用者返回结果。'
    : '未配置返回值时，调用结果为 undefined。';
  return `/**\n * 函数 ${name}：由可视化函数积木定义。\n * 参数：${parameterDescription}，这些变量只在当前函数作用域内有效。\n * 执行：依次运行函数体内的语句积木；${returnDescription}\n */`;
}

/** 检查函数体是否包含显式返回积木，供生成注释判断返回行为。 */
function hasReturnStatement(block: Blockly.Block): boolean {
  let statement = block.getInputTargetBlock('DO');
  while (statement) {
    if (statement.type === 'js_return') return true;
    statement = statement.getNextBlock();
  }
  return false;
}

/** 注册配置式函数、局部参数与对象方法链式调用的 JavaScript 生成规则。 */
export function registerFunctionGenerators(): void {
  javascriptGenerator.forBlock.js_function_define = (block) => {
    const { parameters, body } = functionBody(block);
    const name = functionName(block);
    return `${functionComment(block, name)}\nfunction ${name}(${parameters}) {\n${body}}\n`;
  };

  javascriptGenerator.forBlock.js_function_expression = (block) => {
    const { parameters, body } = functionBody(block);
    const parentType = block.getParent()?.type;
    const isObjectMethod = parentType === 'js_object_create' || parentType === 'js_object_set';
    const parameterNames = getFunctionParameterNames(block);
    const comment = isObjectMethod
      ? `/* 对象自身方法：通过对象属性调用；参数 ${parameterNames.join('、') || '无'} 仅在方法体内有效，方法语句按顺序执行。 */`
      : `/* 匿名函数表达式：可作为变量值或对象方法使用；参数 ${parameterNames.join('、') || '无'} 仅在函数体内有效。 */`;
    return [`${comment}\nfunction (${parameters}) {\n${body}}`, Order.ATOMIC];
  };

  const generateCall = (block: Blockly.Block): string => {
    const args: string[] = [];
    let index = 0;
    while (block.getInput(`ARG${index}`)) {
      args.push(valueOr(block, `ARG${index}`, 'undefined', Order.COMMA));
      index += 1;
    }
    return `${functionName(block)}(${args.join(', ')})`;
  };

  javascriptGenerator.forBlock.js_function_call = (block) => `${generateCall(block)};\n`;
  javascriptGenerator.forBlock.js_function_call_value = (block) => [generateCall(block), Order.FUNCTION_CALL];

  javascriptGenerator.forBlock.js_return = (block) => {
    return `return ${valueOr(block, 'VALUE', 'undefined')};\n`;
  };

  javascriptGenerator.forBlock.js_parameter_get = (block) => {
    // 不在当前函数参数列表中的引用不会泄露为全局变量，而是安全地生成 undefined。
    const parameter = resolveParameterName(block);
    return [parameter ?? 'undefined', parameter ? Order.ATOMIC : Order.NONE];
  };

  javascriptGenerator.forBlock.js_object_chain_call = (block) => {
    let expression = valueOr(block, 'OBJECT', '({})', Order.MEMBER);
    let index = 0;
    while (block.getInput(`ARGUMENTS${index}`)) {
      const selection = String(block.getFieldValue(`METHOD${index}`) ?? 'prototype:toString');
      const separatorIndex = selection.indexOf(':');
      const source = separatorIndex >= 0 ? selection.slice(0, separatorIndex) : 'prototype';
      const method = separatorIndex >= 0 ? selection.slice(separatorIndex + 1) : selection;
      const args = valueOr(block, `ARGUMENTS${index}`, '[]');
      if (method) {
        // 自身属性使用方括号，原型方法使用点语法，在代码结构上也保留两者的区别。
        expression = source === 'own'
          ? `${expression}[${javascriptGenerator.quote_(method)}](...(${args}))`
          : `${expression}.${method}(...(${args}))`;
      }
      index += 1;
    }
    return [expression, Order.FUNCTION_CALL];
  };
}
