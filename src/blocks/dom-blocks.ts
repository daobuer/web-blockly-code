import * as Blockly from 'blockly';
import {
  createDynamicMutator,
  initializeDynamicShape,
  registerMutatorOnce,
  type DynamicItemBlock,
} from './dynamic-mutator';

/** 重建 CSS 声明输入，并在增删其他样式项时保留已有属性名。 */
function updateCssClassShape(this: DynamicItemBlock): void {
  const previousProperties: string[] = [];
  let existingIndex = 0;
  while (this.getInput(`VALUE${existingIndex}`)) {
    previousProperties.push(String(this.getFieldValue(`PROPERTY${existingIndex}`) ?? ''));
    this.removeInput(`VALUE${existingIndex}`);
    existingIndex += 1;
  }

  const suggestedProperties = ['color', 'background-color', 'font-size', 'padding', 'margin'];
  for (let index = 0; index < this.itemCount_; index += 1) {
    const fallbackProperty = suggestedProperties[index] ?? `property-${index + 1}`;
    const property = previousProperties[index] || fallbackProperty;
    this.appendValueInput(`VALUE${index}`)
      .setCheck(null)
      .appendField(`样式 ${index + 1}`)
      .appendField(new Blockly.FieldTextInput(property), `PROPERTY${index}`)
      .appendField('为');
  }
}

/** DOM 积木定义：字段负责配置，值输入负责接收元素或任意 JavaScript 表达式。 */
export function defineDomBlocks(): void {
  // CSS 类与文本拼接共用动态 Mutator，但每个样式项额外包含可编辑的属性名字段。
  registerMutatorOnce(
    'dom_css_class_mutator',
    createDynamicMutator({
      containerType: 'dom_css_class_container',
      itemType: 'dom_css_class_item',
      inputPrefix: 'VALUE',
      defaultItemCount: 2,
      updateShape: updateCssClassShape,
    }),
    initializeDynamicShape,
    ['dom_css_class_item'],
  );

  Blockly.defineBlocksWithJsonArray([
    {
      type: 'dom_css_class',
      message0: '定义样式类 %1',
      args0: [{ type: 'field_input', name: 'CLASS_NAME', text: 'card' }],
      previousStatement: null,
      nextStatement: null,
      style: 'style_blocks',
      mutator: 'dom_css_class_mutator',
      tooltip: '点击齿轮增删样式项；生成 style 元素并插入 document.head，可配合类名积木应用。',
    },
    {
      type: 'dom_css_class_container',
      message0: '样式项列表',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'STACK' }],
      style: 'style_blocks',
      tooltip: '在下方增删样式声明。',
      enableContextMenu: false,
    },
    {
      type: 'dom_css_class_item',
      message0: '样式项',
      previousStatement: null,
      nextStatement: null,
      style: 'style_blocks',
      tooltip: 'CSS 类中的一项属性声明。',
      enableContextMenu: false,
    },
    {
      type: 'dom_create_element',
      message0: '创建元素 %1 文本（可选）%2',
      args0: [
        {
          type: 'field_dropdown',
          name: 'TAG',
          options: [
            ['div', 'div'],
            ['button', 'button'],
            ['p', 'p'],
            ['span', 'span'],
            ['h1', 'h1'],
            ['h2', 'h2'],
            ['input', 'input'],
            ['label', 'label'],
            ['img', 'img'],
            ['section', 'section'],
            ['ul', 'ul'],
            ['li', 'li'],
          ],
        },
        { type: 'input_value', name: 'TEXT', check: 'String' },
      ],
      output: 'Element',
      style: 'dom_blocks',
      tooltip: '创建一个尚未插入页面的 HTML 元素，可同时设置文字。',
    },
    {
      type: 'dom_query_selector',
      message0: '%1 选择器 %2',
      args0: [
        {
          type: 'field_dropdown',
          name: 'MODE',
          options: [
            ['查找首个元素', 'querySelector'],
            ['查找全部元素', 'querySelectorAll'],
          ],
        },
        { type: 'field_input', name: 'SELECTOR', text: '#app' },
      ],
      output: null,
      style: 'dom_blocks',
      tooltip: '使用 CSS 选择器查找一个元素或元素列表。',
    },
    {
      type: 'dom_get_by_id',
      message0: '通过 ID 查找元素 %1',
      args0: [{ type: 'field_input', name: 'ID', text: 'app' }],
      output: 'Element',
      style: 'dom_blocks',
      tooltip: '调用 document.getElementById。',
    },
    {
      type: 'dom_append',
      message0: '在父元素 %1 中 %2 子元素 %3',
      args0: [
        { type: 'input_value', name: 'PARENT', check: 'Element' },
        {
          type: 'field_dropdown',
          name: 'MODE',
          options: [
            ['追加', 'append'],
            ['插入到开头', 'prepend'],
            ['替换全部内容为', 'replaceChildren'],
          ],
        },
        { type: 'input_value', name: 'CHILD' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'dom_blocks',
      tooltip: '把元素插入父元素；父元素留空时默认使用 document.body。',
    },
    {
      type: 'dom_set_content',
      message0: '设置元素 %1 的 %2 为 %3',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        {
          type: 'field_dropdown',
          name: 'PROPERTY',
          options: [
            ['文字', 'textContent'],
            ['HTML', 'innerHTML'],
            ['输入值', 'value'],
          ],
        },
        { type: 'input_value', name: 'VALUE' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'dom_blocks',
      tooltip: '修改元素文字、HTML 或表单值。HTML 内容请仅使用可信数据。',
    },
    {
      type: 'dom_get_content',
      message0: '读取元素 %1 的 %2',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        {
          type: 'field_dropdown',
          name: 'PROPERTY',
          options: [
            ['文字', 'textContent'],
            ['HTML', 'innerHTML'],
            ['输入值', 'value'],
            ['ID', 'id'],
            ['类名', 'className'],
          ],
        },
      ],
      output: null,
      style: 'dom_blocks',
      tooltip: '读取元素的常用内容或身份属性。',
    },
    {
      type: 'dom_set_style',
      message0: '设置元素 %1 CSS 属性 %2 为 %3',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        { type: 'field_input', name: 'PROPERTY', text: 'background-color' },
        { type: 'input_value', name: 'VALUE' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'style_blocks',
      tooltip: '通过 style.setProperty 设置任意 CSS 属性，支持 CSS 自定义变量。',
    },
    {
      type: 'dom_remove_style',
      message0: '移除元素 %1 CSS 属性 %2',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        { type: 'field_input', name: 'PROPERTY', text: 'background-color' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'style_blocks',
      tooltip: '移除元素上的一个内联 CSS 属性。',
    },
    {
      type: 'dom_set_attribute',
      message0: '设置元素 %1 属性 %2 为 %3',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        { type: 'field_input', name: 'NAME', text: 'id' },
        { type: 'input_value', name: 'VALUE' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'dom_blocks',
      tooltip: '设置 id、class、src、placeholder 等 HTML 属性。',
    },
    {
      type: 'dom_get_attribute',
      message0: '读取元素 %1 属性 %2',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        { type: 'field_input', name: 'NAME', text: 'id' },
      ],
      output: null,
      style: 'dom_blocks',
      tooltip: '读取 HTML 属性，属性不存在时返回 null。',
    },
    {
      type: 'dom_remove_attribute',
      message0: '移除元素 %1 属性 %2',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        { type: 'field_input', name: 'NAME', text: 'disabled' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'dom_blocks',
      tooltip: '从元素上移除一个 HTML 属性。',
    },
    {
      type: 'dom_class',
      message0: '对元素 %1 %2 类名 %3',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        {
          type: 'field_dropdown',
          name: 'MODE',
          options: [
            ['添加', 'add'],
            ['移除', 'remove'],
            ['切换', 'toggle'],
          ],
        },
        { type: 'field_input', name: 'CLASS', text: 'active' },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'style_blocks',
      tooltip: '通过 classList 添加、移除或切换 CSS 类。',
    },
    {
      type: 'dom_on_event',
      message0: '当元素 %1 发生 %2 事件',
      args0: [
        { type: 'input_value', name: 'ELEMENT', check: 'Element' },
        {
          type: 'field_dropdown',
          name: 'EVENT',
          options: [
            ['点击', 'click'],
            ['输入', 'input'],
            ['值改变', 'change'],
            ['提交', 'submit'],
            ['鼠标进入', 'mouseenter'],
            ['鼠标离开', 'mouseleave'],
            ['按下按键', 'keydown'],
            ['获得焦点', 'focus'],
            ['失去焦点', 'blur'],
          ],
        },
      ],
      message1: '执行 %1',
      args1: [{ type: 'input_statement', name: 'HANDLER' }],
      previousStatement: null,
      nextStatement: null,
      style: 'event_blocks',
      tooltip: '绑定事件监听器，处理函数内可使用 event 对象。',
    },
    {
      type: 'dom_event_value',
      message0: '事件的 %1',
      args0: [
        {
          type: 'field_dropdown',
          name: 'PROPERTY',
          options: [
            ['目标输入值', 'value'],
            ['目标文字', 'textContent'],
            ['是否选中', 'checked'],
            ['按键', 'key'],
            ['目标元素', 'target'],
            ['当前元素', 'currentTarget'],
          ],
        },
      ],
      output: null,
      style: 'event_blocks',
      tooltip: '读取事件对象常用信息，必须放在事件处理积木内部。',
    },
    {
      type: 'dom_prevent_default',
      message0: '阻止事件默认行为',
      previousStatement: null,
      nextStatement: null,
      style: 'event_blocks',
      tooltip: '调用 event.preventDefault()，常用于阻止表单提交刷新。',
    },
    {
      type: 'dom_remove_element',
      message0: '从页面删除元素 %1',
      args0: [{ type: 'input_value', name: 'ELEMENT', check: 'Element' }],
      previousStatement: null,
      nextStatement: null,
      style: 'dom_blocks',
      tooltip: '调用元素的 remove 方法，把它从 DOM 树中移除。',
    },
  ]);
}
