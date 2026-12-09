/** 示例定义使用小型 XML 构造函数，避免重复书写冗长的 Blockly 标签。 */
const xmlEscape = (value: string): string => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const block = (type: string, body = ''): string => `<block type="${type}">${body}</block>`;
const field = (name: string, value: string): string => `<field name="${name}">${xmlEscape(value)}</field>`;
const value = (name: string, child: string): string => `<value name="${name}">${child}</value>`;
const statement = (name: string, child: string): string => `<statement name="${name}">${child}</statement>`;
const script = (body: string): string => block('script_container', statement('DO', body));
const text = (content: string): string => block('text', field('TEXT', content));
const number = (content: number): string => block('math_number', field('NUM', String(content)));
const variableGet = (id: string, name: string): string => block('variables_get', `<field name="VAR" id="${id}">${name}</field>`);

/** 把独立语句按顺序串成 next 链，载入后就是一个完整程序。 */
function chain(blocks: string[]): string {
  return blocks.reduceRight((next, current) => current.replace(
    /<\/block>$/,
    next ? `<next>${next}</next></block>` : '</block>',
  ), '');
}

/** 声明一个具有稳定 ID 的变量，读取积木可通过相同 ID 引用它。 */
function declare(id: string, name: string, initialValue: string, kind = 'const'): string {
  return block('js_variable_declare',
    field('KIND', kind)
    + `<field name="NAME" id="${id}">${name}</field>`
    + value('VALUE', initialValue));
}

function createElement(tag: string, content?: string): string {
  return block('dom_create_element',
    field('TAG', tag) + (content === undefined ? '' : value('TEXT', text(content))));
}

function setStyle(element: string, property: string, styleValue: string): string {
  return block('dom_set_style',
    value('ELEMENT', element) + field('PROPERTY', property) + value('VALUE', text(styleValue)));
}

function setAttribute(element: string, name: string, attributeValue: string): string {
  return block('dom_set_attribute',
    value('ELEMENT', element) + field('NAME', name) + value('VALUE', text(attributeValue)));
}

function setContent(element: string, content: string, property = 'textContent'): string {
  return block('dom_set_content',
    value('ELEMENT', element) + field('PROPERTY', property) + value('VALUE', content));
}

function append(parent: string, child: string): string {
  return block('dom_append',
    value('PARENT', parent) + field('MODE', 'append') + value('CHILD', child));
}

function documentAppend(child: string): string {
  return block('dom_append', field('MODE', 'append') + value('CHILD', child));
}

function event(element: string, eventName: string, handler: string): string {
  return block('dom_on_event',
    value('ELEMENT', element)
    + field('EVENT', eventName)
    + statement('HANDLER', handler));
}

function consoleLog(content: string): string {
  return block('js_console', field('LEVEL', 'log') + value('VALUE', content));
}

const cardStyles = (card: string): string[] => [
  setStyle(card, 'width', 'min(360px, 100%)'),
  setStyle(card, 'padding', '32px'),
  setStyle(card, 'border-radius', '20px'),
  setStyle(card, 'background-color', '#ffffff'),
  setStyle(card, 'box-shadow', '0 18px 50px rgba(38, 43, 36, 0.10)'),
  setStyle(card, 'text-align', 'center'),
];

/** 互动计数器：覆盖变量修改、DOM 创建、样式和点击事件。 */
function counterExample(): string {
  const count = variableGet('count', 'count');
  const card = variableGet('card', 'card');
  const title = variableGet('title', 'title');
  const description = variableGet('description', 'description');
  const button = variableGet('button', 'button');
  const counterText = variableGet('counterText', 'counterText');
  const increment = block('variables_set',
    '<field name="VAR" id="count">count</field>'
    + value('VALUE', block('math_arithmetic',
      field('OP', 'ADD') + value('A', count) + value('B', number(1)))));
  const updateText = setContent(counterText, block('js_text_concat',
    '<mutation items="2"></mutation>'
    + value('SEGMENT0', text('当前计数：')) + value('SEGMENT1', count)));

  return script(chain([
    declare('count', 'count', number(0), 'let'),
    declare('card', 'card', createElement('div')),
    declare('title', 'title', createElement('h1', '你好，Blockly！')),
    declare('description', 'description', createElement('p', '用积木搭建页面，让每次点击都有回应。')),
    declare('button', 'button', createElement('button', '点击 +1')),
    declare('counterText', 'counterText', createElement('p', '当前计数：0')),
    ...cardStyles(card),
    setStyle(title, 'font-size', '28px'),
    setStyle(title, 'margin', '0 0 10px'),
    setStyle(description, 'color', '#73786e'),
    setStyle(description, 'font-size', '14px'),
    setStyle(description, 'line-height', '1.7'),
    setStyle(button, 'border', '0'),
    setStyle(button, 'border-radius', '10px'),
    setStyle(button, 'padding', '12px 24px'),
    setStyle(button, 'background-color', '#e66a45'),
    setStyle(button, 'color', '#ffffff'),
    setStyle(button, 'cursor', 'pointer'),
    setStyle(counterText, 'margin', '22px 0 0'),
    setStyle(counterText, 'font-family', 'monospace'),
    setStyle(counterText, 'font-weight', '700'),
    append(card, title),
    append(card, description),
    append(card, button),
    append(card, counterText),
    documentAppend(card),
    event(button, 'click', chain([increment, updateText])),
    consoleLog(text('计数器已就绪，点击按钮试试看。')),
  ]));
}

/** 数据卡片：把对象和数组格式化后同时输出到 DOM 与控制台。 */
function profileExample(): string {
  const profile = block('js_object_create',
    '<mutation items="3"></mutation>'
    + field('KEY0', 'name') + value('VALUE0', text('林小舟'))
    + field('KEY1', 'role') + value('VALUE1', text('创意开发者'))
    + field('KEY2', 'address') + value('VALUE2', block('js_object_create',
      '<mutation items="1"></mutation>'
      + field('KEY0', 'city') + value('VALUE0', text('上海')))));
  const skills = block('js_array_create',
    '<mutation items="3"></mutation>'
    + value('ITEM0', text('JavaScript'))
    + value('ITEM1', text('CSS'))
    + value('ITEM2', text('Blockly')));
  const profileVariable = variableGet('profile', 'profile');
  const skillsVariable = variableGet('skills', 'skills');
  const card = variableGet('card', 'card');
  const title = variableGet('title', 'title');
  const content = variableGet('content', 'content');
  const combined = block('js_object_create',
    '<mutation items="2"></mutation>'
    + field('KEY0', 'profile') + value('VALUE0', profileVariable)
    + field('KEY1', 'skills') + value('VALUE1', skillsVariable));
  const json = block('js_json_stringify', value('VALUE', combined));
  const skillsText = block('js_object_chain_call',
    '<mutation items="1"></mutation>'
    + value('OBJECT', skillsVariable)
    + field('METHOD0', 'prototype:join')
    + value('ARGUMENTS0', block('js_array_create',
      '<mutation items="1"></mutation>' + value('ITEM0', text(' / ')))));

  const setup = chain([
    declare('profile', 'profile', profile),
    declare('skills', 'skills', skills),
    // 属性路径使用英文句点分层，这里实际执行 profile.address.city = '杭州'。
    block('js_object_set', value('OBJECT', profileVariable)
      + field('KEY', 'address.city') + value('VALUE', text('杭州'))),
    declare('card', 'card', createElement('div')),
    declare('title', 'title', createElement('h2', '我的开发者档案')),
    declare('content', 'content', createElement('p')),
    ...cardStyles(card),
    setStyle(title, 'margin', '0 0 20px'),
    setStyle(title, 'font-size', '22px'),
    setStyle(content, 'margin', '0'),
    setStyle(content, 'white-space', 'pre-wrap'),
    setStyle(content, 'text-align', 'left'),
    setStyle(content, 'font-family', 'monospace'),
    setStyle(content, 'font-size', '13px'),
    setStyle(content, 'line-height', '1.8'),
    setContent(content, json),
    append(card, title),
    append(card, content),
    documentAppend(card),
  ]);

  // 后续日志使用独立脚本容器，验证同一预览文档中的多 script 执行顺序。
  return script(setup)
    + script(consoleLog(block('js_object_get', value('OBJECT', profileVariable) + field('KEY', 'name'))))
    + script(consoleLog(block('js_object_get', value('OBJECT', profileVariable) + field('KEY', 'address.city'))))
    + script(consoleLog(skillsText));
}

/** 输入问候：演示带参数和返回值的函数，以及表单输入值读取。 */
function greeterExample(): string {
  const card = variableGet('card', 'card');
  const title = variableGet('title', 'title');
  const input = variableGet('input', 'input');
  const button = variableGet('button', 'button');
  const output = variableGet('output', 'output');
  const greeting = block('js_text_concat',
    '<mutation items="3"></mutation>'
    + value('SEGMENT0', text('你好，'))
    + value('SEGMENT1', block('js_parameter_get', field('NAME', 'name')))
    + value('SEGMENT2', text('！欢迎回来。')));
  const greetingFunction = block('js_function_define',
    '<mutation><arg name="name"></arg></mutation>'
    + field('NAME', 'createGreeting')
    + value('RETURN', greeting));
  const callGreeting = block('js_function_call_value',
    '<mutation items="1"></mutation>'
    + field('NAME', 'createGreeting')
    + value('ARG0', block('dom_event_value', field('PROPERTY', 'value'))));

  return script(chain([
    greetingFunction,
    declare('card', 'card', createElement('div')),
    declare('title', 'title', createElement('h2', '今天怎么称呼你？')),
    declare('input', 'input', createElement('input')),
    declare('button', 'button', createElement('button', '生成问候')),
    declare('output', 'output', createElement('p', '你的名字会出现在这里')),
    ...cardStyles(card),
    setStyle(title, 'margin', '0 0 22px'),
    setStyle(title, 'font-size', '22px'),
    setAttribute(input, 'placeholder', '输入你的名字'),
    setStyle(input, 'width', '100%'),
    setStyle(input, 'padding', '12px'),
    setStyle(input, 'border', '1px solid #dedfd8'),
    setStyle(input, 'border-radius', '9px'),
    setStyle(button, 'margin-top', '12px'),
    setStyle(button, 'padding', '11px 20px'),
    setStyle(button, 'border', '0'),
    setStyle(button, 'border-radius', '9px'),
    setStyle(button, 'background-color', '#8a6bb5'),
    setStyle(button, 'color', '#ffffff'),
    setStyle(output, 'min-height', '24px'),
    setStyle(output, 'margin', '22px 0 0'),
    setStyle(output, 'color', '#8a6bb5'),
    setStyle(output, 'font-weight', '700'),
    append(card, title),
    append(card, input),
    append(card, button),
    append(card, output),
    documentAppend(card),
    event(button, 'click', setContent(output, callGreeting)),
  ]));
}

/** 函数运行示例：在一个脚本内覆盖全部可执行函数积木及对象自身方法。 */
function functionLabExample(): string {
  const parameterValue = block('js_parameter_get', field('NAME', 'value'));
  const parameterFactor = block('js_parameter_get', field('NAME', 'factor'));
  const multiplyMethod = block('js_function_expression',
    '<mutation><arg name="factor"></arg></mutation>'
    + statement('DO', consoleLog(text('对象自身方法 multiply 已执行')))
    + value('RETURN', block('math_arithmetic',
      field('OP', 'MULTIPLY') + value('A', parameterFactor) + value('B', number(2)))));
  const calculator = block('js_object_create',
    '<mutation items="1"></mutation>'
    + field('KEY0', 'multiply') + value('VALUE0', multiplyMethod));
  const describeFunction = block('js_function_define',
    '<mutation><arg name="value"></arg></mutation>'
    + field('NAME', 'describeValue')
    + statement('DO', chain([
      consoleLog(block('js_text_concat',
        '<mutation items="2"></mutation>'
        + value('SEGMENT0', text('函数收到：')) + value('SEGMENT1', parameterValue))),
      block('js_set_timeout',
        value('DELAY', number(200))
        + statement('DO', consoleLog(text('延迟任务已执行')))),
      block('js_return', value('VALUE', block('js_text_concat',
        '<mutation items="2"></mutation>'
        + value('SEGMENT0', text('处理结果：')) + value('SEGMENT1', parameterValue)))),
    ])));
  const statementCall = block('js_function_call',
    '<mutation items="1"></mutation>'
    + field('NAME', 'describeValue') + value('ARG0', text('直接调用')));
  const valueCall = block('js_function_call_value',
    '<mutation items="1"></mutation>'
    + field('NAME', 'describeValue') + value('ARG0', text('返回值')));
  const chainCall = block('js_object_chain_call',
    '<mutation items="2"></mutation>'
    + value('OBJECT', variableGet('calculator', 'calculator'))
    + field('METHOD0', 'own:multiply')
    + value('ARGUMENTS0', block('js_array_create',
      '<mutation items="1"></mutation>' + value('ITEM0', number(3))))
    + field('METHOD1', 'prototype:toFixed')
    + value('ARGUMENTS1', block('js_array_create',
      '<mutation items="1"></mutation>' + value('ITEM0', number(1)))));

  return script(chain([
    describeFunction,
    declare('calculator', 'calculator', calculator),
    declare('functionResult', 'functionResult', valueCall),
    statementCall,
    consoleLog(variableGet('functionResult', 'functionResult')),
    consoleLog(block('js_text_concat',
      '<mutation items="2"></mutation>'
      + value('SEGMENT0', text('对象链式调用结果：')) + value('SEGMENT1', chainCall))),
    consoleLog(text('函数示例已全部执行，200ms 后还会收到两条延迟日志。')),
  ]));
}

export interface ProjectExample {
  id: 'counter' | 'profile' | 'greeter' | 'functions';
  name: string;
  xml: string;
}

const wrapXml = (content: string): string => `<xml xmlns="https://developers.google.com/blockly/xml">${content}</xml>`;

/** 示例列表供下拉菜单与首次加载共用。 */
export const PROJECT_EXAMPLES: ProjectExample[] = [
  { id: 'counter', name: '互动计数器', xml: wrapXml(counterExample()) },
  { id: 'profile', name: '数据卡片', xml: wrapXml(profileExample()) },
  { id: 'greeter', name: '输入问候', xml: wrapXml(greeterExample()) },
  { id: 'functions', name: '函数运行示例', xml: wrapXml(functionLabExample()) },
];

export const DEFAULT_EXAMPLE = PROJECT_EXAMPLES[0];
