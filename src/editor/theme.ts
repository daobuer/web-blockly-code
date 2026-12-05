import * as Blockly from 'blockly';

/**
 * 实验台主题：外围低饱和、积木高辨识， Zelos 渲染器提供 Scratch 风格的连接形状。
 */
export const workbenchTheme = Blockly.Theme.defineTheme('workbench', {
  name: 'workbench',
  base: Blockly.Themes.Classic,
  blockStyles: {
    logic_blocks: { colourPrimary: '#5477c9' },
    loop_blocks: { colourPrimary: '#d47a45' },
    math_blocks: { colourPrimary: '#5b7db1' },
    text_blocks: { colourPrimary: '#b86691' },
    list_blocks: { colourPrimary: '#b47a43' },
    variable_blocks: { colourPrimary: '#d69837' },
    variable_dynamic_blocks: { colourPrimary: '#d69837' },
    procedure_blocks: { colourPrimary: '#8a6bb5' },
    object_blocks: { colourPrimary: '#a56f52' },
    function_blocks: { colourPrimary: '#8a6bb5' },
    dom_blocks: { colourPrimary: '#3f9384' },
    style_blocks: { colourPrimary: '#d06d5d' },
    event_blocks: { colourPrimary: '#cc6550' },
    console_blocks: { colourPrimary: '#66716c' },
  },
  categoryStyles: {
    javascript_category: { colour: '#5477c9' },
    data_category: { colour: '#b47a43' },
    function_category: { colour: '#8a6bb5' },
    dom_category: { colour: '#3f9384' },
    event_category: { colour: '#cc6550' },
    console_category: { colour: '#66716c' },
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
