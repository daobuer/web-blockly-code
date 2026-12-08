import {
  Blocks, BookOpen, Braces, Check, ChevronDown, ChevronUp, CircleHelp,
  Code2, Download, Eraser, Eye, FolderOpen, LayoutTemplate, Play,
  Sparkles, Trash2, Wand2, X, createIcons,
} from 'lucide';

/** 将模板中声明的 data-lucide 占位符替换为统一的细线 SVG 图标。 */
export function mountIcons(): void {
  createIcons({
    icons: {
      Blocks, BookOpen, Braces, Check, ChevronDown, ChevronUp, CircleHelp,
      Code2, Download, Eraser, Eye, FolderOpen, LayoutTemplate, Play,
      Sparkles, Trash2, Wand2, X,
    },
    attrs: { 'stroke-width': 1.8, 'aria-hidden': 'true' },
  });
}

/** 应用静态结构；动态状态由 main.ts 通过语义化 ID 和 data 属性更新。 */
export const APP_TEMPLATE = `
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="./" aria-label="积木实验室首页">
        <span class="brand-mark" aria-hidden="true"><span>{</span><b></b><span>}</span></span>
        <span class="brand-copy"><strong>积木实验室</strong><small>BLOCKLAB STUDIO</small></span>
      </a>
      <div class="project-identity">
        <span class="project-name">我的互动页面</span>
        <span class="save-state" id="save-state"><i data-lucide="check"></i><span>已保存到本地</span></span>
      </div>
      <nav class="top-actions" aria-label="项目操作">
        <div class="example-menu-wrap">
          <button class="button button-secondary" id="example-button" aria-expanded="false" aria-controls="example-menu">
            <i data-lucide="layout-template"></i><span>示例</span><i class="chevron" data-lucide="chevron-down"></i>
          </button>
          <div class="example-menu" id="example-menu" hidden>
            <div class="menu-label">从一个示例开始</div>
            <button data-example="counter"><span class="example-icon orange"><i data-lucide="sparkles"></i></span><span><strong>互动计数器</strong><small>变量、样式与点击事件</small></span></button>
            <button data-example="profile"><span class="example-icon green"><i data-lucide="braces"></i></span><span><strong>数据卡片</strong><small>对象、数组与多脚本</small></span></button>
            <button data-example="greeter"><span class="example-icon purple"><i data-lucide="wand-2"></i></span><span><strong>输入问候</strong><small>函数、输入与事件值</small></span></button>
            <button data-example="functions"><span class="example-icon purple"><i data-lucide="code-2"></i></span><span><strong>函数运行示例</strong><small>全部函数积木与对象方法</small></span></button>
          </div>
        </div>
        <button class="button button-icon help-button" id="help-button" aria-label="使用指南" title="使用指南"><i data-lucide="circle-help"></i></button>
        <button class="button button-secondary export-button" id="export-button"><i data-lucide="download"></i><span>导出 JS</span></button>
        <button class="button button-primary" id="run-button"><i data-lucide="play"></i><span>运行</span><kbd>⌘ ↵</kbd></button>
      </nav>
    </header>

    <div class="mobile-switch" role="tablist" aria-label="移动端工作区切换">
      <button class="active" data-mobile-view="editor" role="tab" aria-selected="true"><i data-lucide="blocks"></i>积木</button>
      <button data-mobile-view="result" role="tab" aria-selected="false"><i data-lucide="eye"></i>结果</button>
    </div>

    <main class="workbench" id="workbench">
      <section class="panel editor-panel" aria-label="Blockly 积木编辑器">
        <div class="panel-header">
          <div class="panel-title"><i data-lucide="blocks"></i><h2>积木工作区</h2><span class="count-badge" id="block-count">0 块</span></div>
          <div class="panel-actions">
            <span class="auto-run-label"><span class="status-dot"></span>自动运行</span>
            <button class="button button-icon" id="tidy-button" aria-label="整理积木" title="整理积木"><i data-lucide="wand-2"></i></button>
            <button class="button button-icon danger-hover" id="clear-button" aria-label="清空工作区" title="清空工作区"><i data-lucide="trash-2"></i></button>
          </div>
        </div>
        <div id="blockly-container" class="blockly-container"></div>
        <div class="editor-hint"><span><i data-lucide="folder-open"></i>把需要执行的积木放入「脚本」容器</span><span>滚轮缩放 · 右键查看更多</span></div>
      </section>

      <section class="panel output-panel" aria-label="代码与运行结果">
        <div class="panel-header output-header">
          <div class="output-tabs" role="tablist" aria-label="输出类型">
            <button class="active" data-output-tab="preview" role="tab" aria-selected="true"><i data-lucide="eye"></i>实时预览</button>
            <button data-output-tab="code" role="tab" aria-selected="false"><i data-lucide="code-2"></i>JavaScript</button>
          </div>
          <div class="run-state" id="run-state" data-state="ready"><span class="status-dot"></span><span>等待运行</span></div>
        </div>
        <div class="output-content">
          <div class="preview-view" id="preview-view">
            <div class="browser-bar">
              <div class="browser-dots" aria-hidden="true"><span></span><span></span><span></span></div>
              <div class="browser-address"><span class="secure-dot"></span>sandbox.preview</div>
              <span class="browser-label">LIVE</span>
            </div>
            <iframe id="preview-frame" title="积木程序实时预览" sandbox="allow-scripts allow-modals allow-forms"></iframe>
          </div>
          <div class="code-view" id="code-view" hidden>
            <div class="code-toolbar"><span>由当前积木实时生成</span><button id="copy-code-button"><i data-lucide="code-2"></i>复制代码</button></div>
            <pre class="generated-code"><code id="generated-code"></code></pre>
          </div>
        </div>
        <section class="console-panel" id="console-panel" aria-label="控制台">
          <div class="console-header">
            <button id="console-toggle" aria-expanded="true"><i data-lucide="chevron-up"></i><strong>控制台</strong><span id="console-count">0</span></button>
            <button id="clear-console-button" class="console-clear"><i data-lucide="eraser"></i>清空</button>
          </div>
          <div class="console-output" id="console-output" role="log" aria-live="polite">
            <div class="console-placeholder"><span>›</span>运行日志和错误会显示在这里</div>
          </div>
        </section>
      </section>
    </main>

    <footer class="statusbar">
      <div><span class="status-dot success"></span><span id="footer-status">工作区已就绪</span><span class="status-separator"></span><span>JavaScript · ES2020</span></div>
      <div><span>Blockly 可视化编程</span><span class="status-separator"></span><span>更改后自动同步</span></div>
    </footer>
  </div>

  <dialog class="app-dialog ant-modal" id="clear-dialog" aria-labelledby="clear-dialog-title">
    <div class="ant-modal-content">
      <button class="ant-modal-close" data-close-dialog="clear-dialog" aria-label="关闭"><i data-lucide="x"></i></button>
      <div class="ant-modal-header"><h2 class="ant-modal-title" id="clear-dialog-title">清空整个工作区？</h2></div>
      <div class="ant-modal-body"><p>当前积木会被移除，本地自动保存也将同步更新。你可以继续使用撤销操作恢复。</p></div>
      <div class="ant-modal-footer"><button class="ant-btn ant-btn-default" data-close-dialog="clear-dialog">取消</button><button class="ant-btn ant-btn-primary" id="confirm-clear-button">确认清空</button></div>
    </div>
  </dialog>

  <dialog class="app-dialog ant-modal guide-dialog" id="help-dialog" aria-labelledby="help-dialog-title">
    <div class="ant-modal-content">
      <button class="ant-modal-close" data-close-dialog="help-dialog" aria-label="关闭"><i data-lucide="x"></i></button>
      <div class="ant-modal-header"><h2 class="ant-modal-title" id="help-dialog-title">三步完成一个互动页面</h2></div>
      <div class="ant-modal-body">
        <ol class="guide-list">
          <li><span>01</span><div><strong>从脚本容器开始</strong><p>在「脚本」分类拖入容器；只有容器内的积木会被加载执行，每个容器对应一个独立 script 标签。</p></div></li>
          <li><span>02</span><div><strong>创建并连接元素</strong><p>创建 DOM 元素并用变量保存，再连接样式、文本和事件处理积木。</p></div></li>
          <li><span>03</span><div><strong>插入页面并运行</strong><p>使用「追加子元素」把结果插入页面，预览、代码与日志会实时更新。</p></div></li>
        </ol>
        <div class="shortcut-row"><span>运行程序</span><kbd>Ctrl / ⌘</kbd><b>+</b><kbd>Enter</kbd></div>
      </div>
      <div class="ant-modal-footer"><button class="ant-btn ant-btn-primary" data-close-dialog="help-dialog">知道了</button></div>
    </div>
  </dialog>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
`;
