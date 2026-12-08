import * as Blockly from 'blockly';

/**
 * 实验台主题：外围低饱和、积木高辨识， Zelos 渲染器提供 Scratch 风格的连接形状。
 */
export const workbenchTheme = Blockly.Theme.defineTheme('workbench', {
  name: 'workbench',
  base: Blockly.Themes.Classic,
  blockStyles: {
    script_blocks: { colourPrimary: 'rgb(60, 180, 240)' },
    logic_blocks: { colourPrimary: 'rgb(39, 120, 232)' },
    loop_blocks: { colourPrimary: 'rgb(39, 120, 232)' },
    math_blocks: { colourPrimary: 'rgb(39, 120, 232)' },
    text_blocks: { colourPrimary: 'rgb(255, 147, 0)' },
    data_blocks: { colourPrimary: 'rgb(255, 147, 0)' },
    list_blocks: { colourPrimary: 'rgb(255, 147, 0)' },
    variable_blocks: { colourPrimary: 'rgb(255, 147, 0)' },
    variable_dynamic_blocks: { colourPrimary: 'rgb(255, 147, 0)' },
    procedure_blocks: { colourPrimary: 'rgb(204, 73, 204)' },
    object_blocks: { colourPrimary: 'rgb(255, 147, 0)' },
    function_blocks: { colourPrimary: 'rgb(204, 73, 204)' },
    dom_blocks: { colourPrimary: 'rgb(44, 191, 44)' },
    style_blocks: { colourPrimary: 'rgb(248, 104, 33)' },
    event_blocks: { colourPrimary: 'rgb(248, 104, 33)' },
    console_blocks: { colourPrimary: 'rgb(102, 113, 108)' },
  },
  categoryStyles: {
    script_category: { colour: 'rgb(60, 180, 240)' },
    javascript_category: { colour: 'rgb(39, 120, 232)' },
    data_category: { colour: 'rgb(255, 147, 0)' },
    function_category: { colour: 'rgb(204, 73, 204)' },
    dom_category: { colour: 'rgb(44, 191, 44)' },
    event_category: { colour: 'rgb(248, 104, 33)' },
    console_category: { colour: 'rgb(102, 113, 108)' },
  },
  componentStyles: {
    workspaceBackgroundColour: '#f5f4ef',
    toolboxBackgroundColour: '#fbfaf7',
    toolboxForegroundColour: '#343831',
    flyoutBackgroundColour: '#f8f7f2',
    flyoutForegroundColour: '#343831',
    flyoutOpacity: 0.98,
    scrollbarColour: '#a7aaa1',
    scrollbarOpacity: 0.55,
    insertionMarkerColour: '#20241f',
    insertionMarkerOpacity: 0.25,
    selectedGlowColour: '#e66a45',
    selectedGlowOpacity: 0.35,
  },
  fontStyle: {
    family: '"Noto Sans SC", sans-serif',
    weight: '500',
    size: 11,
  },
  startHats: false,
});
