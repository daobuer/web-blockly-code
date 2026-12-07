import { javascriptGenerator } from 'blockly/javascript';

/** 脚本积木只生成其 DO 分支，外层 script 标签由预览运行时负责创建。 */
export function registerScriptGenerators(): void {
  javascriptGenerator.forBlock.script_container = (block) => {
    return javascriptGenerator.statementToCode(block, 'DO');
  };
}
