import * as Blockly from 'blockly';
import { APP_TEMPLATE, mountIcons } from './ui/app-template';
import {
  createBlocklyWorkspace, generateWorkspaceProgram, loadXmlExample,
  onProgramChange, restoreWorkspace, serializeWorkspace,
} from './editor/workspace';
import { DEFAULT_EXAMPLE, PROJECT_EXAMPLES } from './examples/project-examples';
import { ConsoleLevel, PreviewRuntime } from './runtime/preview-runtime';

const STORAGE_KEY = 'blocklab.workspace.v1';
const AUTO_RUN_DELAY = 550;
const MAX_CONSOLE_ENTRIES = 100;

type RunState = 'ready' | 'running' | 'success' | 'error';

/** 获取必需的界面元素，模板缺失时立即失败，避免后续出现隐蔽空引用。 */
function element<T extends HTMLElement>(id: string): T {
  const target = document.getElementById(id);
  if (!target) throw new Error(`缺少界面元素：#${id}`);
  return target as T;
}

/** 下载当前真实生成代码；Blob URL 在点击后释放。 */
function downloadJavaScript(code: string, projectName: string): void {
  const blob = new Blob([code], { type: 'text/javascript;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${projectName || 'blocklab-project'}.js`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** 应用初始化：先渲染静态界面，再恢复项目并连接所有交互。 */
export function initApp(): void {
  const app = element<HTMLDivElement>('app');
  app.innerHTML = APP_TEMPLATE;
  mountIcons();

  const workspace = createBlocklyWorkspace(element('blockly-container'));
  const savedProject = localStorage.getItem(STORAGE_KEY);
  if (!savedProject || !restoreWorkspace(workspace, savedProject)) {
    loadXmlExample(workspace, DEFAULT_EXAMPLE.xml);
  }

  let generatedCode = '';
  let generatedScripts: string[] = [];
  let autoRunTimer = 0;
  let saveTimer = 0;
  let toastTimer = 0;
  let consoleEntries = 0;
  let runHadError = false;
  let activeProjectName = '我的互动页面';

  const runState = element('run-state');
  const footerStatus = element('footer-status');
  const saveState = element('save-state');
  const consoleOutput = element('console-output');
  const consoleCount = element('console-count');
  const previewFrame = element<HTMLIFrameElement>('preview-frame');
  const toast = element('toast');

  /** 更新运行状态灯与辅助文字，状态样式由 data-state 统一驱动。 */
  const setRunState = (state: RunState, label: string): void => {
    runState.dataset.state = state;
    const text = runState.querySelector('span:last-child');
    if (text) text.textContent = label;
    footerStatus.textContent = state === 'error' ? '程序需要检查' : state === 'running' ? '正在同步更改' : '工作区已就绪';
  };

  const showToast = (message: string): void => {
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('visible');
    toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2200);
  };

  const clearConsole = (): void => {
    consoleEntries = 0;
    consoleCount.textContent = '0';
    consoleOutput.innerHTML = '<div class="console-placeholder"><span>›</span>运行日志和错误会显示在这里</div>';
  };

  /** 控制台使用 textContent 写入，用户输出不会被解释为父页面 HTML。 */
  const appendConsole = (level: ConsoleLevel, values: string[]): void => {
    if (consoleEntries === 0) consoleOutput.replaceChildren();
    if (consoleEntries >= MAX_CONSOLE_ENTRIES) consoleOutput.firstElementChild?.remove();
    const entry = document.createElement('div');
    entry.className = `console-entry ${level}`;
    const time = document.createElement('time');
    time.textContent = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    const marker = document.createElement('span');
    marker.className = 'console-marker';
    marker.textContent = level === 'error' ? '×' : level === 'warn' ? '!' : '›';
    const content = document.createElement('span');
    content.className = 'console-message';
    content.textContent = values.join(' ');
    entry.append(time, marker, content);
    consoleOutput.append(entry);
    consoleEntries += 1;
    consoleCount.textContent = String(consoleEntries);
    consoleOutput.scrollTop = consoleOutput.scrollHeight;
  };

  const runtime = new PreviewRuntime(previewFrame, (event) => {
    if (event.type === 'console') {
      appendConsole(event.level, event.values);
    } else if (event.type === 'error') {
      runHadError = true;
      appendConsole('error', [event.message]);
      setRunState('error', '运行异常');
    } else if (!runHadError) {
      setRunState('success', '运行完成');
    }
  });

  /** 始终先刷新积木数量；单个积木生成失败只阻断本次运行，不破坏后续编辑事件。 */
  const updateCode = (): boolean => {
    element('block-count').textContent = `${workspace.getAllBlocks(false).length} 块`;
    try {
      const program = generateWorkspaceProgram(workspace);
      generatedCode = program.code;
      generatedScripts = program.scripts;
      element('generated-code').textContent = generatedCode;
      return true;
    } catch (error: unknown) {
      generatedCode = '';
      generatedScripts = [];
      const message = error instanceof Error ? error.message : String(error);
      element('generated-code').textContent = `// 代码生成失败：${message}`;
      setRunState('error', '生成失败');
      console.error('Blockly 代码生成失败', error);
      return false;
    }
  };

  const runProgram = (): void => {
    window.clearTimeout(autoRunTimer);
    clearConsole();
    runHadError = false;
    if (!updateCode()) return;
    setRunState('running', '正在运行');
    runtime.run(generatedScripts);
  };

  const saveProject = (): void => {
    try {
      localStorage.setItem(STORAGE_KEY, serializeWorkspace(workspace));
      saveState.querySelector('span')!.textContent = '已保存到本地';
    } catch (error: unknown) {
      console.warn('本地保存失败', error);
      saveState.querySelector('span')!.textContent = '本地存储不可用';
    }
  };

  /** 积木修改后立即更新代码，延迟运行与保存以合并连续拖动产生的变化。 */
  const handleProgramChange = (): void => {
    if (!updateCode()) return;
    setRunState('running', '等待同步');
    saveState.querySelector('span')!.textContent = '正在保存…';
    window.clearTimeout(autoRunTimer);
    window.clearTimeout(saveTimer);
    autoRunTimer = window.setTimeout(runProgram, AUTO_RUN_DELAY);
    saveTimer = window.setTimeout(saveProject, 300);
  };

  onProgramChange(workspace, handleProgramChange);
  runProgram();
  saveProject();

  element('run-button').addEventListener('click', runProgram);
  element('tidy-button').addEventListener('click', () => {
    workspace.cleanUp();
    showToast('积木已整理');
  });
  element('export-button').addEventListener('click', () => {
    updateCode();
    downloadJavaScript(generatedCode, activeProjectName);
    showToast('JavaScript 文件已导出');
  });
  element('copy-code-button').addEventListener('click', () => {
    void navigator.clipboard.writeText(generatedCode)
      .then(() => showToast('代码已复制到剪贴板'))
      .catch(() => showToast('复制失败，请手动选择代码'));
  });

  const clearDialog = element<HTMLDialogElement>('clear-dialog');
  element('clear-button').addEventListener('click', () => clearDialog.showModal());
  element('confirm-clear-button').addEventListener('click', () => {
    workspace.clear();
    clearDialog.close();
    showToast('工作区已清空，可使用 Ctrl + Z 撤销');
  });
  element('help-button').addEventListener('click', () => element<HTMLDialogElement>('help-dialog').showModal());
  document.querySelectorAll<HTMLElement>('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => element<HTMLDialogElement>(button.dataset.closeDialog!).close());
  });
  document.querySelectorAll<HTMLDialogElement>('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (event: MouseEvent) => {
      if (event.target === dialog) dialog.close();
    });
  });

  const exampleButton = element('example-button');
  const exampleMenu = element('example-menu');
  const closeExampleMenu = (): void => {
    exampleMenu.hidden = true;
    exampleButton.setAttribute('aria-expanded', 'false');
  };
  exampleButton.addEventListener('click', () => {
    exampleMenu.hidden = !exampleMenu.hidden;
    exampleButton.setAttribute('aria-expanded', String(!exampleMenu.hidden));
  });
  document.addEventListener('click', (event: MouseEvent) => {
    if (!event.target || !(event.target instanceof Node)) return;
    if (!exampleButton.contains(event.target) && !exampleMenu.contains(event.target)) closeExampleMenu();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-example]').forEach((button) => {
    button.addEventListener('click', () => {
      const example = PROJECT_EXAMPLES.find((item) => item.id === button.dataset.example);
      if (!example) return;
      activeProjectName = example.name;
      document.querySelector('.project-name')!.textContent = example.name;
      loadXmlExample(workspace, example.xml);
      handleProgramChange();
      closeExampleMenu();
      showToast(`已载入「${example.name}」`);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-output-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-output-tab]').forEach((tab) => {
        const active = tab === button;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      const showPreview = button.dataset.outputTab === 'preview';
      element('preview-view').hidden = showPreview === false;
      element('code-view').hidden = showPreview;
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-mobile-view]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-mobile-view]').forEach((tab) => {
        const active = tab === button;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      element('workbench').dataset.mobileView = button.dataset.mobileView;
      if (button.dataset.mobileView === 'editor') Blockly.svgResize(workspace);
    });
  });

  const consolePanel = element('console-panel');
  element('console-toggle').addEventListener('click', () => {
    const collapsed = consolePanel.classList.toggle('collapsed');
    element('console-toggle').setAttribute('aria-expanded', String(!collapsed));
  });
  element('clear-console-button').addEventListener('click', clearConsole);

  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      runProgram();
    }
    if (event.key === 'Escape') closeExampleMenu();
  });

  /** 面板尺寸变化后同步 Blockly SVG 尺寸，保证缩放和拖动坐标准确。 */
  const resizeObserver = new ResizeObserver(() => Blockly.svgResize(workspace));
  resizeObserver.observe(element('blockly-container'));
  window.addEventListener('beforeunload', () => {
    saveProject();
    resizeObserver.disconnect();
    runtime.destroy();
  });
}
