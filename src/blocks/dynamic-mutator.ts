import * as Blockly from 'blockly';

/** 动态积木需要由具体积木实现的形状刷新方法。 */
export interface DynamicItemBlock extends Blockly.Block {
  itemCount_: number;
  updateShape_(): void;
}

/** Mutator 子项临时保存主工作区连接，避免增删项目时丢失已连接的积木。 */
interface MutatorItemBlock extends Blockly.BlockSvg {
  valueConnection_: Blockly.Connection | null;
}

/** 热更新可能重复执行模块初始化，已注册的扩展直接复用，避免 Blockly 抛出重复注册错误。 */
export function registerMutatorOnce(
  name: string,
  mixin: Parameters<typeof Blockly.Extensions.registerMutator>[1],
  helper: Parameters<typeof Blockly.Extensions.registerMutator>[2],
  itemTypes: string[],
): void {
  if (!Blockly.Extensions.isRegistered(name)) {
    Blockly.Extensions.registerMutator(name, mixin, helper, itemTypes);
  }
}

/** 创建动态积木时可复用的结构、输入命名和项目数量约束。 */
interface DynamicMutatorOptions {
  containerType: string;
  itemType: string;
  inputPrefix: string;
  defaultItemCount: number;
  minimumItemCount?: number;
  updateShape(this: DynamicItemBlock): void;
}

/** 把外部状态中的项目数量限制在有效范围内，防止损坏的本地数据拖垮工作区。 */
function normalizeItemCount(value: unknown, fallback: number, minimum: number): number {
  const numericValue = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numericValue)) return fallback;
  return Math.max(minimum, Math.min(50, Math.floor(numericValue)));
}

/**
 * 创建一套完整的 Blockly Mutator 行为。
 * 文本拼接和 CSS 类共用增删、连接恢复、撤销重做与 JSON 序列化逻辑，
 * 具体输入外观由 updateShape 回调分别实现，避免两份容易不一致的样板代码。
 */
export function createDynamicMutator(options: DynamicMutatorOptions) {
  const minimum = options.minimumItemCount ?? 1;
  const fallback = Math.max(minimum, options.defaultItemCount);

  return {
    itemCount_: fallback,
    updateShape_: options.updateShape,

    /** 兼容 XML 示例：把动态项目数量写入 mutation 节点。 */
    mutationToDom(this: DynamicItemBlock): Element {
      const mutation = Blockly.utils.xml.createElement('mutation');
      mutation.setAttribute('items', String(this.itemCount_));
      return mutation;
    },

    /** 兼容 XML 示例：读取数量后立即重建对应数量的输入。 */
    domToMutation(this: DynamicItemBlock, mutation: Element): void {
      this.itemCount_ = normalizeItemCount(mutation.getAttribute('items'), fallback, minimum);
      this.updateShape_();
    },

    /** 官方 JSON 持久化只保存动态数量，实际连接仍由 Blockly 标准序列化负责。 */
    saveExtraState(this: DynamicItemBlock): { itemCount: number } {
      return { itemCount: this.itemCount_ };
    },

    /** 从 localStorage 恢复时先重建输入，再由 Blockly 恢复各输入中的子积木。 */
    loadExtraState(this: DynamicItemBlock, state: { itemCount?: number }): void {
      this.itemCount_ = normalizeItemCount(state.itemCount, fallback, minimum);
      this.updateShape_();
    },

    /** 把主积木拆解成 Mutator 迷你工作区里的容器和纵向子项。 */
    decompose(this: DynamicItemBlock, workspace: Blockly.WorkspaceSvg): Blockly.BlockSvg {
      const container = workspace.newBlock(options.containerType);
      container.initSvg();
      let statementConnection = container.getInput('STACK')?.connection;
      for (let index = 0; index < this.itemCount_; index += 1) {
        const item = workspace.newBlock(options.itemType) as MutatorItemBlock;
        item.valueConnection_ = null;
        item.initSvg();
        if (statementConnection && item.previousConnection) {
          statementConnection.connect(item.previousConnection);
        }
        statementConnection = item.nextConnection;
      }
      return container;
    },

    /** 按迷你工作区子项数量重排主积木，并恢复原输入连接。 */
    compose(this: DynamicItemBlock, container: Blockly.Block): void {
      const connections: Array<Blockly.Connection | null> = [];
      let item = container.getInputTargetBlock('STACK') as MutatorItemBlock | null;
      while (item && !item.isInsertionMarker()) {
        connections.push(item.valueConnection_ ?? null);
        item = item.getNextBlock() as MutatorItemBlock | null;
      }

      this.itemCount_ = Math.max(minimum, connections.length);
      this.updateShape_();
      for (let index = 0; index < this.itemCount_; index += 1) {
        const childConnection = connections[index];
        const parentConnection = this.getInput(`${options.inputPrefix}${index}`)?.connection;
        if (childConnection && parentConnection && !childConnection.isConnected()) {
          parentConnection.connect(childConnection);
        }
      }
    },

    /** 打开或拖动 Mutator 子项时保存当前输入连接，供 compose 恢复。 */
    saveConnections(this: DynamicItemBlock, container: Blockly.Block): void {
      let item = container.getInputTargetBlock('STACK') as MutatorItemBlock | null;
      let index = 0;
      while (item && !item.isInsertionMarker()) {
        const inputConnection = this.getInput(`${options.inputPrefix}${index}`)?.connection;
        item.valueConnection_ = inputConnection?.targetConnection ?? null;
        item = item.getNextBlock() as MutatorItemBlock | null;
        index += 1;
      }
    },
  };
}

/** 在 Mutator 扩展混入后调用具体形状函数，生成初始输入槽。 */
export function initializeDynamicShape(this: DynamicItemBlock): void {
  // 混入对象已经写入各类型的默认数量；此处保留 0 参数调用等合法空配置。
  this.itemCount_ = Math.max(0, Math.floor(this.itemCount_ || 0));
  this.updateShape_();
}
