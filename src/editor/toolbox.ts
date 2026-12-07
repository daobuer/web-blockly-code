import * as Blockly from 'blockly';

type ToolboxItem = Blockly.utils.toolbox.ToolboxItemInfo;

/** 创建静态分类，并显式补齐 Blockly 分类配置的可选序列化字段。 */
function category(name: string, style: string, contents: ToolboxItem[]): Blockly.utils.toolbox.StaticCategoryInfo {
  return {
    kind: 'category',
    name,
    contents,
    id: undefined,
    categorystyle: style,
    colour: undefined,
    cssconfig: undefined,
    hidden: undefined,
  };
}

/** 快捷声明积木工具箱项，保持下面的分类清单便于阅读。 */
function block(type: string): ToolboxItem {
  return { kind: 'block', type };
}

/** 分类归属与积木主题色一一对应，避免出现分类边框和积木颜色不一致。 */
export const TOOLBOX: Blockly.utils.toolbox.ToolboxInfo = {
  kind: 'categoryToolbox',
  contents: [
    category('脚本', 'script_category', [block('script_container')]),
    category('JavaScript 基础', 'javascript_category', [
      block('math_number'),
      block('math_arithmetic'),
      block('logic_boolean'),
      block('js_primitive_undefined'),
      block('js_primitive_null'),
      block('js_expression'),
      block('controls_if'),
      block('logic_compare'),
      block('logic_operation'),
      block('logic_negate'),
      block('controls_repeat_ext'),
      block('controls_whileUntil'),
      block('controls_for'),
      block('controls_flow_statements'),
      block('math_random_int'),
    ]),
    category('变量与数据', 'data_category', [
      block('js_variable_declare'),
      block('variables_get'),
      block('variables_set'),
      block('js_array_create'),
      block('js_array_push'),
      block('lists_length'),
      block('lists_getIndex'),
      block('lists_setIndex'),
      block('lists_indexOf'),
      block('js_object_create'),
      block('js_object_get'),
      block('js_object_set'),
    ]),
    category('文本', 'text_category', [
      block('text'),
      block('js_text_concat'),
      block('js_json_stringify'),
    ]),
    category('函数', 'function_category', [
      block('js_function_define'),
      block('js_function_expression'),
      block('js_function_call'),
      block('js_function_call_value'),
      block('js_object_chain_call'),
      block('js_return'),
      block('js_parameter_get'),
      block('js_set_timeout'),
    ]),
    category('DOM 元素', 'dom_category', [
      block('dom_create_element'),
      block('dom_query_selector'),
      block('dom_get_by_id'),
      block('dom_append'),
      block('dom_set_content'),
      block('dom_get_content'),
      block('dom_set_attribute'),
      block('dom_get_attribute'),
      block('dom_remove_attribute'),
      block('dom_remove_element'),
    ]),
    category('样式与事件', 'event_category', [
      block('dom_css_class'),
      block('dom_set_style'),
      block('dom_remove_style'),
      block('dom_class'),
      block('dom_on_event'),
      block('dom_event_value'),
      block('dom_prevent_default'),
    ]),
    category('控制台', 'console_category', [block('js_console')]),
  ],
};
