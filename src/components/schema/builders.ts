import type { Component } from 'vue'
import type { Action } from '@/components/action'
import type { LayoutColumnSpan, LayoutGridColumns } from '@/lib/layout-grid'
import { resolveSchemaNodes } from './context'
import type {
  BaseSchemaNode,
  SchemaCalloutConfig,
  SchemaFieldsetConfig,
  SchemaFlexConfig,
  SchemaGridConfig,
  SchemaNodeBuilderLike,
  SchemaNodeInput,
  SchemaOperation,
  SchemaReactiveOpt,
  SchemaSectionConfig,
  SchemaTabItemConfig,
  SchemaTabsConfig,
  SchemaTextOrFn,
  SchemaTypedNode,
} from './types'

export abstract class BaseSchemaNodeBuilder<
  TCtx extends object,
  TConfig extends BaseSchemaNode<TCtx>,
  TOut = TConfig,
> implements SchemaNodeBuilderLike<TOut> {
  protected readonly config: TConfig

  protected constructor(initial: TConfig) {
    this.config = initial
  }

  key(value: string): this {
    this.config.key = value
    return this
  }

  hidden(predicate: SchemaReactiveOpt<boolean, TCtx> = true): this {
    this.config.hidden = predicate
    return this
  }

  visible(predicate: SchemaReactiveOpt<boolean, TCtx>): this {
    this.config.visible = predicate
    return this
  }

  hiddenOn(operation: SchemaOperation | readonly SchemaOperation[]): this {
    this.config.hiddenOn = operation
    return this
  }

  visibleOn(operation: SchemaOperation | readonly SchemaOperation[]): this {
    this.config.visibleOn = operation
    return this
  }

  disabled(predicate: SchemaReactiveOpt<boolean, TCtx> = true): this {
    this.config.disabled = predicate
    return this
  }

  columnSpan(span: LayoutColumnSpan): this {
    this.config.columnSpan = span
    return this
  }

  colSpan(span: LayoutColumnSpan): this {
    this.config.columnSpan = span
    return this
  }

  dehydrated(enabled: SchemaReactiveOpt<boolean, TCtx> = true): this {
    this.config.dehydrated = enabled
    return this
  }

  clearOnHide(enabled = true): this {
    this.config.clearOnHide = enabled
    return this
  }

  abstract toConfig(): TOut
}

export class Grid<
  TCtx extends object = Record<string, unknown>,
  TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
> extends BaseSchemaNodeBuilder<TCtx, SchemaGridConfig<TChild, TCtx>> {
  static make<
    TCtx extends object = Record<string, unknown>,
    TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
  >(columns?: LayoutGridColumns): Grid<TCtx, TChild> {
    return new Grid<TCtx, TChild>({ kind: 'grid', columns: columns ?? 2, children: [] })
  }

  columns(cols: LayoutGridColumns): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly SchemaNodeInput<TChild>[]): this {
    this.config.children = resolveSchemaNodes(children)
    return this
  }

  override toConfig(): SchemaGridConfig<TChild, TCtx> {
    return this.config
  }
}

export class Section<
  TCtx extends object = Record<string, unknown>,
  TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
> extends BaseSchemaNodeBuilder<TCtx, SchemaSectionConfig<TChild, TCtx>> {
  static make<
    TCtx extends object = Record<string, unknown>,
    TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
  >(heading?: SchemaTextOrFn): Section<TCtx, TChild> {
    return new Section<TCtx, TChild>({ kind: 'section', heading, children: [] })
  }

  heading(text: SchemaTextOrFn): this {
    this.config.heading = text
    return this
  }

  description(text: SchemaTextOrFn): this {
    this.config.description = text
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  // eslint-disable-next-line typescript/no-explicit-any
  headerActions(actions: readonly Action<any>[]): this {
    this.config.headerActions = actions
    return this
  }

  collapsible(enabled = true): this {
    this.config.collapsible = enabled
    return this
  }

  defaultOpen(open = true): this {
    this.config.defaultOpen = open
    return this
  }

  compact(enabled = true): this {
    this.config.compact = enabled
    return this
  }

  columns(cols: LayoutGridColumns): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly SchemaNodeInput<TChild>[]): this {
    this.config.children = resolveSchemaNodes(children)
    return this
  }

  override toConfig(): SchemaSectionConfig<TChild, TCtx> {
    return this.config
  }
}

export class Fieldset<
  TCtx extends object = Record<string, unknown>,
  TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
> extends BaseSchemaNodeBuilder<TCtx, SchemaFieldsetConfig<TChild, TCtx>> {
  static make<
    TCtx extends object = Record<string, unknown>,
    TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
  >(label: SchemaTextOrFn): Fieldset<TCtx, TChild> {
    return new Fieldset<TCtx, TChild>({ kind: 'fieldset', label, children: [] })
  }

  columns(cols: LayoutGridColumns): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly SchemaNodeInput<TChild>[]): this {
    this.config.children = resolveSchemaNodes(children)
    return this
  }

  override toConfig(): SchemaFieldsetConfig<TChild, TCtx> {
    return this.config
  }
}

export class Flex<
  TCtx extends object = Record<string, unknown>,
  TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
> extends BaseSchemaNodeBuilder<TCtx, SchemaFlexConfig<TChild, TCtx>> {
  static make<
    TCtx extends object = Record<string, unknown>,
    TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
  >(options?: { from?: 'sm' | 'md' | 'lg'; gap?: 'sm' | 'md' | 'lg' }): Flex<TCtx, TChild> {
    return new Flex<TCtx, TChild>({
      kind: 'flex',
      from: options?.from,
      gap: options?.gap,
      children: [],
    })
  }

  from(breakpoint: 'sm' | 'md' | 'lg'): this {
    this.config.from = breakpoint
    return this
  }

  gap(size: 'sm' | 'md' | 'lg'): this {
    this.config.gap = size
    return this
  }

  schema(children: readonly SchemaNodeInput<TChild>[]): this {
    this.config.children = resolveSchemaNodes(children)
    return this
  }

  override toConfig(): SchemaFlexConfig<TChild, TCtx> {
    return this.config
  }
}

export class Callout<TCtx extends object = Record<string, unknown>> extends BaseSchemaNodeBuilder<
  TCtx,
  SchemaCalloutConfig<TCtx>
> {
  static make<TCtx extends object = Record<string, unknown>>(title: SchemaTextOrFn): Callout<TCtx> {
    return new Callout<TCtx>({ kind: 'callout', title })
  }

  description(text: SchemaTextOrFn): this {
    this.config.description = text
    return this
  }

  variant(v: 'default' | 'destructive'): this {
    this.config.variant = v
    return this
  }

  danger(): this {
    this.config.variant = 'destructive'
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  override toConfig(): SchemaCalloutConfig<TCtx> {
    return this.config
  }
}

export class Tab<
  TCtx extends object = Record<string, unknown>,
  TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
> {
  private readonly config: SchemaTabItemConfig<TChild>

  private constructor(key: string) {
    this.config = { key, label: key, children: [] }
  }

  static make<
    TCtx extends object = Record<string, unknown>,
    TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
  >(key: string): Tab<TCtx, TChild> {
    return new Tab<TCtx, TChild>(key)
  }

  label(text: SchemaTextOrFn): this {
    this.config.label = text
    return this
  }

  badge(text: SchemaTextOrFn): this {
    this.config.badge = text
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  columns(cols: LayoutGridColumns): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly SchemaNodeInput<TChild>[]): this {
    this.config.children = resolveSchemaNodes(children)
    return this
  }

  toConfig(): SchemaTabItemConfig<TChild> {
    return this.config
  }
}

export class Tabs<
  TCtx extends object = Record<string, unknown>,
  TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
> extends BaseSchemaNodeBuilder<TCtx, SchemaTabsConfig<TChild, TCtx>> {
  static make<
    TCtx extends object = Record<string, unknown>,
    TChild extends SchemaTypedNode<TCtx> = SchemaTypedNode<TCtx>,
  >(tabs: readonly (Tab<TCtx, TChild> | SchemaTabItemConfig<TChild>)[] = []): Tabs<TCtx, TChild> {
    return new Tabs<TCtx, TChild>({
      kind: 'tabs',
      tabs: tabs.map((t) => (t instanceof Tab ? t.toConfig() : t)),
    })
  }

  tabs(items: readonly (Tab<TCtx, TChild> | SchemaTabItemConfig<TChild>)[]): this {
    this.config.tabs = items.map((t) => (t instanceof Tab ? t.toConfig() : t))
    return this
  }

  override toConfig(): SchemaTabsConfig<TChild, TCtx> {
    return this.config
  }
}
