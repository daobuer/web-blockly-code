export type ConsoleLevel = 'log' | 'info' | 'warn' | 'error';

export type PreviewEvent =
  | { type: 'console'; level: ConsoleLevel; values: string[] }
  | { type: 'error'; message: string }
  | { type: 'complete' };

interface PreviewMessage {
  source: 'blocklab-preview';
  runId: number;
  type: 'console' | 'error' | 'complete';
  level?: ConsoleLevel;
  values?: string[];
  message?: string;
}

type PreviewEventHandler = (event: PreviewEvent) => void;

/** 把 iframe 回传数据收窄为受信的消息结构，忽略扩展或其他窗口消息。 */
function isPreviewMessage(value: unknown): value is PreviewMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Partial<PreviewMessage>;
  return message.source === 'blocklab-preview'
    && typeof message.runId === 'number'
    && ['console', 'error', 'complete'].includes(String(message.type));
}

/** 转义用户代码中的脚本闭合片段，防止其提前结束 srcdoc 内的 script 标签。 */
function escapeScript(code: string): string {
  return code.replace(/<\/script/gi, '<\\/script');
}

/**
 * 构建每次运行独立的 HTML 文档。
 * 启动脚本代理控制台和全局异常，用户脚本之后发送完成信号。
 */
function createPreviewDocument(scripts: string[], runId: number): string {
  const bootstrap = `
    (() => {
      const send = (type, payload = {}) => parent.postMessage({
        source: 'blocklab-preview', runId: ${runId}, type, ...payload
      }, '*');
      const format = (value) => {
        if (typeof value === 'string') return value;
        if (typeof value === 'undefined') return 'undefined';
        if (typeof value === 'function') return String(value);
        if (value instanceof Error) return value.stack || value.message;
        try {
          const visited = new WeakSet();
          return JSON.stringify(value, (_key, item) => {
            if (typeof item === 'bigint') return String(item) + 'n';
            if (item instanceof Element) return '<' + item.tagName.toLowerCase() + '>';
            if (item && typeof item === 'object') {
              if (visited.has(item)) return '[Circular]';
              visited.add(item);
            }
            return item;
          }, 2);
        } catch (_error) { return String(value); }
      };
      ['log', 'info', 'warn', 'error'].forEach((level) => {
        console[level] = (...values) => send('console', {
          level, values: values.map(format)
        });
      });
      window.addEventListener('error', (event) => {
        send('error', { message: event.message || '未知运行错误' });
      });
      window.addEventListener('unhandledrejection', (event) => {
        send('error', { message: '未处理的 Promise：' + format(event.reason) });
      });
    })();
  `;
  const hasExecutableCode = scripts.some((code) => code.split('\n').some((line) => {
    const statement = line.trim();
    return statement.length > 0 && !statement.startsWith('//');
  }));
  // 数组中每一项对应一个真实 script 标签；某段出错不会阻止浏览器解析后续标签。
  const userScriptTags = scripts.map((code, index) => `
  <script data-blocklab-script="${index + 1}">
${escapeScript(code)}
  </script>`).join('');
  const emptyState = hasExecutableCode ? '' : `
    <div class="preview-empty">
      <span>&lt;/&gt;</span>
      <strong>页面等待可执行脚本</strong>
      <p>将需要运行的积木放入「脚本」容器，结果会显示在这里。</p>
    </div>`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    /* 预览页提供轻量排版基线，不覆盖用户积木设置的内联样式。 */
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #fff; color: #20241f; font-family: Arial, "Microsoft YaHei", sans-serif; }
    button, input { font: inherit; }
    /* 空程序提示只在没有任何积木代码时出现。 */
    .preview-empty { max-width: 300px; text-align: center; color: #83877f; }
    .preview-empty span { display: block; margin-bottom: 14px; color: #c5c7c0; font: 32px monospace; }
    .preview-empty strong { display: block; color: #555a51; font-size: 15px; }
    .preview-empty p { margin: 8px 0 0; font-size: 13px; line-height: 1.7; }
  </style>
</head>
<body>
  <main id="app"></main>
  ${emptyState}
  <script>${bootstrap}</script>
  ${userScriptTags}
  <script>parent.postMessage({ source: 'blocklab-preview', runId: ${runId}, type: 'complete' }, '*');</script>
</body>
</html>`;
}

/** 管理预览生命周期，确保只有最新一次运行可以向界面发送日志。 */
export class PreviewRuntime {
  private readonly frame: HTMLIFrameElement;
  private readonly onEvent: PreviewEventHandler;
  private runId = 0;

  private readonly handleMessage = (event: MessageEvent<unknown>): void => {
    if (event.source !== this.frame.contentWindow || !isPreviewMessage(event.data)) return;
    const message = event.data;
    if (message.runId !== this.runId) return;
    if (message.type === 'console') {
      const level = message.level ?? 'log';
      this.onEvent({ type: 'console', level, values: message.values ?? [] });
    } else if (message.type === 'error') {
      this.onEvent({ type: 'error', message: message.message ?? '未知运行错误' });
    } else {
      this.onEvent({ type: 'complete' });
    }
  };

  constructor(frame: HTMLIFrameElement, onEvent: PreviewEventHandler) {
    this.frame = frame;
    this.onEvent = onEvent;
    window.addEventListener('message', this.handleMessage);
  }

  /** 通过替换 srcdoc 完整重置 DOM、定时器与事件监听器，并按数组创建独立脚本标签。 */
  run(scripts: string[]): void {
    this.runId += 1;
    this.frame.srcdoc = createPreviewDocument(scripts, this.runId);
  }

  /** 页面卸载时移除全局消息监听，避免残留引用。 */
  destroy(): void {
    window.removeEventListener('message', this.handleMessage);
  }
}
