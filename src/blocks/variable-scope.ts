import * as Blockly from 'blockly';

/** 函数容器是变量作用域边界；普通循环、条件和脚本容器不会阻断作用域链。 */
const FUNCTION_SCOPE_TYPES = new Set(['js_function_define', 'js_function_expression']);

/** 从任意内部表达式向上查找最近的函数定义，找不到则表示全局作用域。 */
function getFunctionScope(block: Blockly.Block): Blockly.Block | null {
  let current: Blockly.Block | null = block;
  while (current) {
    if (FUNCTION_SCOPE_TYPES.has(current.type)) return current;
    current = current.getParent();
  }
  return null;
}

/** 生成当前位置可访问的作用域链，内层函数可以沿链读取外层函数和全局变量。 */
function getVisibleScopeIds(block: Blockly.Block): Set<string | null> {
  const scopeIds = new Set<string | null>([null]);
  let current = getFunctionScope(block);
  while (current) {
    scopeIds.add(current.id);
    current = getFunctionScope(current.getParent() ?? current);
    if (current && scopeIds.has(current.id)) break;
  }
  return scopeIds;
}

/** 读取变量定义积木引用的 Blockly 变量模型，等待命名或损坏字段返回空。 */
function getDeclarationModel(block: Blockly.Block): Blockly.VariableModel | null {
  if (block.type !== 'js_variable_declare') return null;
  const field = block.getField('NAME');
  if (!(field instanceof VariableDeclarationField)) return null;
  const model = field.getVariable();
  return model instanceof Blockly.VariableModel ? model : null;
}

/**
 * 判断变量引用是否位于声明的可见作用域内。
 * 该函数同时服务下拉选项与代码生成，避免仅依靠 UI 限制造成越权读取。
 */
export function isVariableAccessible(block: Blockly.Block, variableId: string): boolean {
  if (!variableId) return false;
  const visibleScopes = getVisibleScopeIds(block);
  return block.workspace.getAllBlocks(false).some((candidate) => {
    const model = getDeclarationModel(candidate);
    if (!model || model.getId() !== variableId) return false;
    const declarationScope = getFunctionScope(candidate);
    return visibleScopes.has(declarationScope?.id ?? null);
  });
}

/** 变量读取下拉只列出当前作用域链中真实存在定义的变量，不混入其他作用域同名项。 */
function scopedVariableOptions(this: Blockly.FieldDropdown): Array<[string, string] | 'separator'> {
  const block = this.getSourceBlock();
  if (!block) return [Blockly.FieldDropdown.SEPARATOR];
  const models = block.workspace.getVariableMap().getAllVariables()
    .filter((model) => isVariableAccessible(block, model.getId()));
  // “项目”只是字段空态文案，不作为菜单项；无可读变量时仅展示不可选择的分隔状态。
  const options = models.map((model): [string, string] => [model.getName(), model.getId()]);
  return options.length > 0 ? options : [Blockly.FieldDropdown.SEPARATOR];
}

/** 变量读取专用字段：保存真实变量 ID，但不自动创建变量，也不提供重命名或删除动作。 */
export class ScopedVariableField extends Blockly.FieldDropdown {
  constructor(variableId = '') {
    super(scopedVariableOptions);
    this.setValue(variableId);
  }

  /** 将父类可能的 undefined 统一为空字符串，保证字段可稳定放入积木输入。 */
  override getValue(): string {
    return super.getValue() ?? '';
  }

  /** 空值只可用于初始占位；已有真实变量后不允许通过菜单或脚本清空。 */
  protected override doClassValidation_(newValue = ''): string | null {
    if (!newValue) return this.getValue() ? null : '';
    return newValue;
  }

  /** 读取字段对应的变量模型，空占位和已失效引用均返回 null。 */
  getVariable(): Blockly.VariableModel | null {
    const block = this.getSourceBlock();
    const variableId = this.getValue();
    if (!block || !variableId) return null;
    const model = block.workspace.getVariableMap().getVariableById(variableId);
    return model instanceof Blockly.VariableModel ? model : null;
  }

  /** 空值显示“项目”，真实变量始终显示模型中的最新名称。 */
  protected override getText_(): string {
    const variable = this.getVariable();
    if (variable) return variable.getName();
    return this.getValue() || '项目';
  }

  /** 让 Blockly 的依赖分析继续把本字段识别为变量引用。 */
  override referencesVariables(): boolean {
    return true;
  }

  /** 只处理真实变量选择，明确屏蔽重命名、删除、空占位和其他特殊菜单动作。 */
  protected override onItemSelected_(menu: Blockly.Menu, menuItem: Blockly.MenuItem): void {
    const variableId = menuItem.getValue();
    const block = this.getSourceBlock();
    if (typeof variableId !== 'string' || !variableId || !block) return;
    if (!isVariableAccessible(block, variableId)) return;
    super.onItemSelected_(menu, menuItem);
  }
}

const RENAME_VARIABLE = '__rename_variable__';
const DELETE_VARIABLE = '__delete_variable__';

/** 变量定义字段：空值不创建模型，菜单只提供重命名以及命名后的删除操作。 */
export class VariableDeclarationField extends Blockly.FieldDropdown {
  constructor(variableId = '') {
    super([[RENAME_VARIABLE, RENAME_VARIABLE]]);
    this.menuGenerator_ = () => {
      const options: Array<[string, string]> = [['重命名变量', RENAME_VARIABLE]];
      if (this.getVariable()) options.push(['删除变量', DELETE_VARIABLE]);
      return options;
    };
    this.setValue(variableId);
  }

  override getValue(): string {
    return super.getValue() ?? '';
  }

  /** 定义字段允许初始为空，也允许删除真实变量后恢复“等待命名”。 */
  protected override doClassValidation_(newValue = ''): string {
    return newValue;
  }

  getVariable(): Blockly.VariableModel | null {
    const block = this.getSourceBlock();
    const variableId = this.getValue();
    if (!block || !variableId) return null;
    const model = block.workspace.getVariableMap().getVariableById(variableId);
    return model instanceof Blockly.VariableModel ? model : null;
  }

  protected override getText_(): string {
    return this.getVariable()?.getName() || '等待命名';
  }

  override referencesVariables(): boolean {
    return Boolean(this.getValue());
  }

  /** 兼容旧 XML 中的变量 id/name，并在当前工作区恢复缺失的变量模型。 */
  override fromXml(fieldElement: Element): void {
    const block = this.getSourceBlock();
    const legacyId = fieldElement.getAttribute('id') || fieldElement.textContent || '';
    const legacyName = fieldElement.textContent?.trim() || '';
    if (block && legacyName) {
      const variableMap = block.workspace.getVariableMap();
      const existing = variableMap.getVariableById(legacyId) || variableMap.getVariable(legacyName);
      const model = existing || variableMap.createVariable(legacyName, '', legacyId);
      this.setValue(model.getId());
      return;
    }
    this.setValue('');
  }

  /** XML 写出时保存变量 ID 和真实名称，未命名字段保持空内容。 */
  override toXml(fieldElement: Element): Element {
    const model = this.getVariable();
    if (model) {
      fieldElement.setAttribute('id', model.getId());
      fieldElement.textContent = model.getName();
    } else {
      fieldElement.textContent = '';
    }
    return fieldElement;
  }

  /** 重命名始终可用；未命名时创建第一个真实变量，已命名时保留变量 ID 更新名称。 */
  private renameVariable(): void {
    const block = this.getSourceBlock();
    if (!block) return;
    const current = this.getVariable();
    Blockly.dialog.prompt('重命名变量', current?.getName() || '', (result) => {
      const name = result?.trim() || '';
      if (!name || !block.workspace) return;
      const variableMap = block.workspace.getVariableMap();
      const conflict = variableMap.getVariable(name);
      if (conflict && conflict.getId() !== current?.getId()) {
        Blockly.dialog.alert(`变量“${name}”已经存在，请使用其他名称。`);
        return;
      }
      if (current) {
        variableMap.renameVariable(current, name);
      } else {
        const created = variableMap.createVariable(name);
        this.setValue(created.getId());
      }
    });
  }

  /** 只有字段能解析到真实变量时才显示和执行删除，删除后恢复空占位。 */
  private deleteVariable(): void {
    const block = this.getSourceBlock();
    const model = this.getVariable();
    if (!block || !model) return;
    Blockly.dialog.confirm(`确定删除变量“${model.getName()}”及其引用吗？`, (confirmed) => {
      if (!confirmed) return;
      block.workspace.getVariableMap().deleteVariable(model);
      this.setValue('');
    });
  }

  protected override onItemSelected_(_menu: Blockly.Menu, menuItem: Blockly.MenuItem): void {
    const action = menuItem.getValue();
    if (action === RENAME_VARIABLE) this.renameVariable();
    if (action === DELETE_VARIABLE) this.deleteVariable();
  }
}

/** 定义带作用域的变量读取，以及等待命名语义的变量定义积木。 */
export function defineScopedVariableBlocks(): void {
  Blockly.Blocks.js_variable_declare = {
    init(this: Blockly.Block): void {
      const nameField = new VariableDeclarationField() as Blockly.Field<string>;
      this.appendValueInput('VALUE')
        .appendField('定义')
        .appendField(new Blockly.FieldDropdown([['let', 'let'], ['const', 'const']]), 'KIND')
        .appendField('变量')
        .appendField(nameField, 'NAME')
        .appendField('初始值');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('data_blocks');
      this.setTooltip('初始“等待命名”不会定义变量；通过下拉重命名创建真实变量，命名后可删除。let 可重新赋值，const 为常量绑定。');
    },
  };

  Blockly.Blocks.variables_get = {
    init(this: Blockly.Block): void {
      const variableField = new ScopedVariableField() as Blockly.Field<string>;
      this.appendDummyInput('VARIABLE').appendField(variableField, 'VAR');
      this.setOutput(true, null);
      this.setStyle('variable_blocks');
      this.setTooltip('读取当前作用域链中的变量：函数内可读取外层变量，函数外不可读取函数内部变量。');
    },
  };
}
