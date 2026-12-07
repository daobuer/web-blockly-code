import * as Blockly from 'blockly';

/** 注册顶层脚本容器；它只提供内部语句连接，不与外部前后语句拼接。 */
export function defineScriptBlocks(): void {
  Blockly.defineBlocksWithJsonArray([
    {
      type: 'script_container',
      message0: '脚本',
      message1: '%1',
      args1: [{ type: 'input_statement', name: 'DO' }],
      style: 'script_blocks',
      tooltip: '只有放入脚本容器的积木才会执行。每个脚本容器都会生成并加载一个独立的 script 标签。',
    },
  ]);
}
