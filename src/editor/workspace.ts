import * as Blockly from 'blockly';
import * as zhHans from 'blockly/msg/zh-hans';
import { javascriptGenerator } from 'blockly/javascript';
import { defineJavaScriptBlocks } from '../blocks/javascript-blocks';
import { defineDomBlocks } from '../blocks/dom-blocks';
import { defineFunctionBlocks } from '../blocks/function-blocks';
import { registerJavaScriptGenerators } from '../generators/javascript-generators';
import { registerDomGenerators } from '../generators/dom-generators';
import { registerFunctionGenerators } from '../generators/function-generators';
import { TOOLBOX } from './toolbox';
import { workbenchTheme } from './theme';

// 中文语言包、积木结构和生成器必须在注入工作区之前完成注册。
// 语言包在部分模块格式下带 default 包装，仅提取真正的字符串翻译项。
const localeMessages: Record<string, string> = {};
for (const [key, message] of Object.entries(zhHans)) {
  if (typeof message === 'string') localeMessages[key] = message;
}
Blockly.setLocale(localeMessages);
defineJavaScriptBlocks();
defineDomBlocks();
defineFunctionBlocks();
registerJavaScriptGenerators();
registerDomGenerators();
registerFunctionGenerators();

/** 在指定容器中创建可缩放、可撤销、带分类工具箱的 Blockly 工作区。 */
export function createBlocklyWorkspace(container: HTMLElement): Blockly.WorkspaceSvg {
  const workspace = Blockly.inject(container, {
    toolbox: TOOLBOX,
    theme: workbenchTheme,
    renderer: 'zelos',
    trashcan: true,
    sounds: false,
    collapse: true,
    comments: true,
    disable: true,
    maxBlocks: 500,
    grid: { spacing: 24, length: 1, colour: '#d7d8d0', snap: false },
    zoom: { controls: true, wheel: true, startScale: 0.82, maxScale: 1.5, minScale: 0.35, pinch: true },
    move: { scrollbars: true, drag: true, wheel: false },
  });

  // Blockly 关闭分类时可能只隐藏 flyout 内容而遗留滚动条。
  // 用选中事件同步容器状态，CSS 会在关闭后立即隐藏滚动条，打开时恢复正常。
  workspace.addChangeListener((event: Blockly.Events.Abstract) => {
    if (event instanceof Blockly.Events.ToolboxItemSelect) {
      container.classList.toggle('blockly-flyout-open', Boolean(event.newItem));
    }
  });
  return workspace;
}

/**
 * 生成完整 JavaScript，并附上来源说明。
 * Blockly 默认会为所有变量生成 var；这里剔除已由 let/const 积木声明的变量，
 * 同时保留仅使用“读取 / 赋值”积木的普通变量，避免重复声明或未声明赋值。
 */
export function generateWorkspaceCode(workspace: Blockly.Workspace): string {
  const declaredVariableIds = new Set(
    workspace.getAllBlocks(false)
      .filter((block) => block.type === 'js_variable_declare')
      .map((block) => String(block.getFieldValue('NAME'))),
  );
  const generated = javascriptGenerator.workspaceToCode(workspace);
  // Blockly 13 在通过变量 ID 反查生成名称前需要显式绑定当前工作区的变量表。
  javascriptGenerator.nameDB_?.setVariableMap(workspace.getVariableMap());
  const implicitVariables = workspace.getVariableMap().getVariablesOfType('')
    .filter((variable) => !declaredVariableIds.has(variable.getId()))
    .map((variable) => javascriptGenerator.getVariableName(variable.getId()));
  const withoutDuplicateDeclarations = generated.replace(/^var [^;\n]+;\n?/gm, '');
  const implicitDeclaration = implicitVariables.length > 0 ? `var ${implicitVariables.join(', ')};\n\n` : '';
  const executableCode = `${implicitDeclaration}${withoutDuplicateDeclarations}`.trim();
  return `// 由积木实验室生成 · 可直接运行的 JavaScript\n\n${executableCode}${executableCode ? '\n' : ''}`;
}

/** 载入 XML 示例时暂停事件，避免载入过程中的中间状态触发多次自动运行。 */
export function loadXmlExample(workspace: Blockly.WorkspaceSvg, xml: string): void {
  Blockly.Events.disable();
  try {
    workspace.clear();
    const dom = Blockly.utils.xml.textToDom(xml);
    Blockly.Xml.domToWorkspace(dom, workspace);
  } finally {
    Blockly.Events.enable();
  }
  workspace.cleanUp();
  workspace.render();
}

/** 使用官方 JSON 序列化保存变量模型、积木位置和全部连接关系。 */
export function serializeWorkspace(workspace: Blockly.Workspace): string {
  return JSON.stringify(Blockly.serialization.workspaces.save(workspace));
}

/** 恢复本地项目；损坏或旧版本数据会回退到默认示例，而不是阻塞应用。 */
export function restoreWorkspace(workspace: Blockly.WorkspaceSvg, serialized: string): boolean {
  try {
    const state = JSON.parse(serialized) as Parameters<typeof Blockly.serialization.workspaces.load>[0];
    Blockly.Events.disable();
    Blockly.serialization.workspaces.load(state, workspace);
    return true;
  } catch (error: unknown) {
    console.warn('无法恢复本地 Blockly 工作区，将载入默认示例。', error);
    return false;
  } finally {
    Blockly.Events.enable();
  }
}

/** 只监听会改变程序语义的事件，忽略选择、视口滚动等 UI 事件。 */
export function onProgramChange(workspace: Blockly.WorkspaceSvg, callback: () => void): void {
  workspace.addChangeListener((event: Blockly.Events.Abstract) => {
    if (!event.isUiEvent) callback();
  });
}
