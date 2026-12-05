import * as Blockly from 'blockly';
import { javascriptGenerator, Order } from 'blockly/javascript';

/** 读取 DOM 积木值输入，并为未连接输入提供可直接执行的表达式。 */
function domValue(
  block: Blockly.Block,
  name: string,
  fallback: string,
  order: number = Order.NONE,
): string {
  return javascriptGenerator.valueToCode(block, name, order) || fallback;
}

/** 把字段值编码为 JavaScript 字符串，避免引号或换行破坏生成代码。 */
function quoted(value: unknown): string {
  return javascriptGenerator.quote_(String(value ?? ''));
}

/** 注册 DOM 创建、修改、查询、样式与事件积木的代码生成器。 */
export function registerDomGenerators(): void {
  javascriptGenerator.forBlock.dom_create_element = (block) => {
    const tag = quoted(block.getFieldValue('TAG') ?? 'div');
    const text = javascriptGenerator.valueToCode(block, 'TEXT', Order.NONE);
    const textStatement = block.getInputTargetBlock('TEXT')
      ? `  element.textContent = String(${text || "''"});\n`
      : '';
    return [
      `(() => {\n  const element = document.createElement(${tag});\n${textStatement}  return element;\n})()`,
      Order.FUNCTION_CALL,
    ];
  };

  javascriptGenerator.forBlock.dom_query_selector = (block) => {
    const mode = String(block.getFieldValue('MODE') ?? 'querySelector');
    const selector = quoted(block.getFieldValue('SELECTOR') ?? '#app');
    return [`document.${mode}(${selector})`, Order.FUNCTION_CALL];
  };

  javascriptGenerator.forBlock.dom_get_by_id = (block) => {
    const id = quoted(block.getFieldValue('ID') ?? 'app');
    return [`document.getElementById(${id})`, Order.FUNCTION_CALL];
  };

  javascriptGenerator.forBlock.dom_append = (block) => {
    const parent = domValue(block, 'PARENT', 'document.body', Order.MEMBER);
    const mode = String(block.getFieldValue('MODE') ?? 'append');
    const child = domValue(block, 'CHILD', 'document.createTextNode("")');
    return `${parent}.${mode}(${child});\n`;
  };

  javascriptGenerator.forBlock.dom_set_content = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const property = String(block.getFieldValue('PROPERTY') ?? 'textContent');
    const value = domValue(block, 'VALUE', "''");
    return `${element}.${property} = ${value};\n`;
  };

  javascriptGenerator.forBlock.dom_get_content = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const property = String(block.getFieldValue('PROPERTY') ?? 'textContent');
    return [`${element}?.${property}`, Order.MEMBER];
  };

  javascriptGenerator.forBlock.dom_css_class = (block) => {
    // CSS.escape 处理空格、数字开头等类名；属性字段则剔除会破坏规则结构的字符。
    const rawClassName = String(block.getFieldValue('CLASS_NAME') ?? 'card').trim().replace(/^\./, '');
    const className = quoted(rawClassName || 'blockly-style');
    const declarations: string[] = [];
    let index = 0;
    while (block.getInput(`VALUE${index}`)) {
      const rawProperty = String(block.getFieldValue(`PROPERTY${index}`) ?? 'color');
      const property = rawProperty.trim().replace(/[^A-Za-z0-9_-]/g, '') || 'color';
      const value = domValue(block, `VALUE${index}`, "''", Order.COMMA);
      declarations.push(`${quoted(`${property}: `)} + String(${value}) + ${quoted(';')}`);
      index += 1;
    }

    const ruleStart = `'.' + CSS.escape(${className}) + ${quoted(' {\n')}`;
    const ruleBody = `[${declarations.join(', ')}].join(${quoted('\n')})`;
    const cssText = `${ruleStart} + ${ruleBody} + ${quoted('\n}')}`;
    return `(() => {\n  const style = document.createElement('style');\n  style.textContent = ${cssText};\n  document.head.append(style);\n})();\n`;
  };

  javascriptGenerator.forBlock.dom_set_style = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const property = quoted(block.getFieldValue('PROPERTY') ?? 'color');
    const value = domValue(block, 'VALUE', "''");
    return `${element}?.style.setProperty(${property}, String(${value}));\n`;
  };

  javascriptGenerator.forBlock.dom_remove_style = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const property = quoted(block.getFieldValue('PROPERTY') ?? 'color');
    return `${element}?.style.removeProperty(${property});\n`;
  };

  javascriptGenerator.forBlock.dom_set_attribute = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const name = quoted(block.getFieldValue('NAME') ?? 'id');
    const value = domValue(block, 'VALUE', "''");
    return `${element}?.setAttribute(${name}, String(${value}));\n`;
  };

  javascriptGenerator.forBlock.dom_get_attribute = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const name = quoted(block.getFieldValue('NAME') ?? 'id');
    return [`${element}?.getAttribute(${name})`, Order.FUNCTION_CALL];
  };

  javascriptGenerator.forBlock.dom_remove_attribute = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const name = quoted(block.getFieldValue('NAME') ?? 'disabled');
    return `${element}?.removeAttribute(${name});\n`;
  };

  javascriptGenerator.forBlock.dom_class = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const mode = String(block.getFieldValue('MODE') ?? 'add');
    const className = quoted(block.getFieldValue('CLASS') ?? 'active');
    return `${element}?.classList.${mode}(${className});\n`;
  };

  javascriptGenerator.forBlock.dom_on_event = (block) => {
    const element = domValue(block, 'ELEMENT', 'document.body', Order.MEMBER);
    const eventName = quoted(block.getFieldValue('EVENT') ?? 'click');
    const handler = javascriptGenerator.statementToCode(block, 'HANDLER');
    return `${element}?.addEventListener(${eventName}, (event) => {\n${handler}});\n`;
  };

  javascriptGenerator.forBlock.dom_event_value = (block) => {
    const property = String(block.getFieldValue('PROPERTY') ?? 'value');
    if (property === 'target' || property === 'currentTarget') {
      return [`event.${property}`, Order.MEMBER];
    }
    return [`event.target?.${property}`, Order.MEMBER];
  };

  javascriptGenerator.forBlock.dom_prevent_default = () => 'event.preventDefault();\n';

  javascriptGenerator.forBlock.dom_remove_element = (block) => {
    const element = domValue(block, 'ELEMENT', 'null', Order.MEMBER);
    return `${element}?.remove();\n`;
  };
}
