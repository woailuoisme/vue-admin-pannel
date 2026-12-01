import {
  defineComponent,
  inject,
  provide,
  type InjectionKey,
  type PropType,
  type VNodeChild,
} from 'vue'
import { resolveReactiveOpt, type LayoutGridColumns } from '@/lib/layout-grid'
import type {
  BaseSchemaNode,
  SchemaNodeBuilderLike,
  SchemaNodeInput,
  SchemaOperation,
} from './types'

export type SchemaNodeRenderFn = (node: unknown) => VNodeChild

const SCHEMA_RENDERER_KEY: InjectionKey<SchemaNodeRenderFn> = Symbol('admin-schema-node-renderer')
const SCHEMA_ACTION_CTX_KEY: InjectionKey<() => unknown> = Symbol('admin-schema-action-context')
const SCHEMA_DEFAULT_COLS_KEY: InjectionKey<LayoutGridColumns> = Symbol('admin-schema-default-cols')

function matchesOperation(
  rule: SchemaOperation | readonly SchemaOperation[] | undefined,
  operation: SchemaOperation,
): boolean {
  if (!rule) return false
  return Array.isArray(rule) ? rule.includes(operation) : rule === operation
}

export function isSchemaNodeVisible<TCtx = Record<string, unknown>>(
  node: BaseSchemaNode<TCtx>,
  ctx: TCtx,
  operation: SchemaOperation = 'view',
): boolean {
  if (node.hiddenOn && matchesOperation(node.hiddenOn, operation)) return false
  if (node.visibleOn && !matchesOperation(node.visibleOn, operation)) return false
  if (node.hidden !== undefined && resolveReactiveOpt(node.hidden, ctx)) return false
  if (node.visible !== undefined && !resolveReactiveOpt(node.visible, ctx)) return false
  return true
}

export function provideSchemaNodeRenderer(
  renderFn: SchemaNodeRenderFn,
  options?: { defaultColumns?: LayoutGridColumns },
): void {
  provide(SCHEMA_RENDERER_KEY, renderFn)
  if (options?.defaultColumns !== undefined) {
    provide(SCHEMA_DEFAULT_COLS_KEY, options.defaultColumns)
  }
}

export function useSchemaDefaultColumns(fallback: LayoutGridColumns = 1): LayoutGridColumns {
  return inject(SCHEMA_DEFAULT_COLS_KEY, fallback)
}

export function provideSchemaActionContext(contextGetter: () => unknown): void {
  provide(SCHEMA_ACTION_CTX_KEY, contextGetter)
}

export function useSchemaActionContext(): () => unknown {
  return inject(SCHEMA_ACTION_CTX_KEY, () => undefined)
}

export const RenderSchemaNode = defineComponent({
  name: 'RenderSchemaNode',
  props: {
    node: {
      type: null as unknown as PropType<unknown>,
      required: true,
    },
  },
  setup(props) {
    const renderFn = inject(SCHEMA_RENDERER_KEY, null)
    if (!renderFn) {
      throw new Error(
        'RenderSchemaNode must be rendered inside a Schema host providing a node renderer',
      )
    }
    return () => renderFn(props.node)
  },
})

export function isSchemaBuilder<TNode>(
  item: SchemaNodeInput<TNode>,
): item is SchemaNodeBuilderLike<TNode> {
  return typeof (item as SchemaNodeBuilderLike<TNode>).toConfig === 'function'
}

export function resolveSchemaNodes<TNode>(items: readonly SchemaNodeInput<TNode>[]): TNode[] {
  return items.map((item) => (isSchemaBuilder(item) ? item.toConfig() : item))
}
