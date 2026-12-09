import * as Blockly from 'blockly';
import * as zhHans from 'blockly/msg/zh-hans';
import { javascriptGenerator } from 'blockly/javascript';
import { defineJavaScriptBlocks } from '../blocks/javascript-blocks';
import { defineDomBlocks } from '../blocks/dom-blocks';
import { defineFunctionBlocks } from '../blocks/function-blocks';
import { defineScopedVariableBlocks } from '../blocks/variable-scope';
import { defineScriptBlocks } from '../blocks/script-blocks';
import { registerJavaScriptGenerators } from '../generators/javascript-generators';
import { registerDomGenerators } from '../generators/dom-generators';
import { registerFunctionGenerators } from '../generators/function-generators';
import { registerScriptGenerators } from '../generators/script-generators';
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
defineScopedVariableBlocks();
defineScriptBlocks();
registerJavaScriptGenerators();
registerDomGenerators();
registerFunctionGenerators();
registerScriptGenerators();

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

/** 代码视图使用合并文本，预览运行则使用 scripts 数组创建一一对应的 script 标签。 */
export interface GeneratedProgram {
  code: string;
  scripts: string[];
}

/** 递归收集脚本容器及其全部内部积木，未包裹的工作区积木不会进入该集合。 */
function collectScriptBlocks(block: Blockly.Block, blocks: Set<Blockly.Block>): void {
  blocks.add(block);
  for (const child of block.getChildren(false)) collectScriptBlocks(child, blocks);
}

/**
 * 只为顶层脚本容器生成程序，每个容器独立调用 blockToCode。
 * 隐式变量统一在首个脚本中声明；显式 let/const 声明只从被包裹积木收集，
 * 因此未包裹积木既不会执行，也不会改变其他脚本的变量声明结果。
 */
export function generateWorkspaceProgram(workspace: Blockly.Workspace): GeneratedProgram {
  const scriptBlocks = workspace.getTopBlocks(true)
    .filter((block) => block.type === 'script_container');
  const wrappedBlocks = new Set<Blockly.Block>();
  for (const scriptBlock of scriptBlocks) collectScriptBlocks(scriptBlock, wrappedBlocks);

  const declaredVariableIds = new Set(
    [...wrappedBlocks]
      .filter((block) => block.type === 'js_variable_declare')
      .map((block) => String(block.getFieldValue('NAME') ?? ''))
      .filter(Boolean),
  );
  const scripts = scriptBlocks.map((scriptBlock) => {
    // blockToCode 不会自行执行 workspaceToCode 的初始化/收尾，这里显式补齐完整生命周期。
    // init 会创建名称数据库、绑定变量表并准备定义区；finish 用于正常结束本轮生成。
    javascriptGenerator.init(workspace);
    const generated = javascriptGenerator.blockToCode(scriptBlock);
    javascriptGenerator.finish('');
    return (Array.isArray(generated) ? generated[0] : generated).trim();
  });

  // finish 可能清理名称数据库的变量映射；隐式变量收集前重新绑定，空脚本列表则直接跳过。
  javascriptGenerator.nameDB_?.setVariableMap(workspace.getVariableMap());
  const implicitVariables = scripts.length > 0 && javascriptGenerator.nameDB_
    ? workspace.getVariableMap().getVariablesOfType('')
      .filter((variable) => !declaredVariableIds.has(variable.getId()))
      .map((variable) => javascriptGenerator.getVariableName(variable.getId()))
    : [];
  if (implicitVariables.length > 0) {
    scripts[0] = `var ${implicitVariables.join(', ')};\n\n${scripts[0]}`;
  }

  const scriptSections = scripts.map((script, index) => (
    `// ── 脚本 ${index + 1} · 独立 script 标签 ──\n${script || '// 空脚本'}`
  ));
  const header = `// 由积木实验室生成 · ${scripts.length} 个独立脚本\n`
    + '// 只有脚本容器内的积木会被加载执行';
  return {
    code: `${header}\n\n${scriptSections.join('\n\n')}${scriptSections.length > 0 ? '\n' : ''}`,
    scripts,
  };
}

/** 兼容只需要代码文本的调用方；多脚本预览应使用 generateWorkspaceProgram 的 scripts 数组。 */
export function generateWorkspaceCode(workspace: Blockly.Workspace): string {
  return generateWorkspaceProgram(workspace).code;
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
