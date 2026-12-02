import type { Component } from 'vue'
import type { Action } from '@/components/action'
import type { LayoutColumnSpan, LayoutGridColumns, ResponsiveGridColumns } from '@/lib/layout-grid'

export type SchemaTextOrFn = string | (() => string)
export type SchemaOperation = 'create' | 'edit' | 'view'
export type SchemaReactiveOpt<T, TCtx = Record<string, unknown>> = T | ((ctx: TCtx) => T)

export type SchemaGridColumns = ResponsiveGridColumns
export type SchemaGridInput = LayoutGridColumns
export type SchemaColumnSpan = LayoutColumnSpan

export interface BaseSchemaNode<TCtx = Record<string, unknown>> {
  key?: string
  hidden?: SchemaReactiveOpt<boolean, TCtx>
  visible?: SchemaReactiveOpt<boolean, TCtx>
  hiddenOn?: SchemaOperation | readonly SchemaOperation[]
  visibleOn?: SchemaOperation | readonly SchemaOperation[]
  disabled?: SchemaReactiveOpt<boolean, TCtx>
  columnSpan?: LayoutColumnSpan
  /** 是否在提交载荷中包含该字段（设为 false 时提交前自动剔除） */
  dehydrated?: SchemaReactiveOpt<boolean, TCtx>
  /** 当节点变为隐藏态时是否重置并在提交时剔除 */
  clearOnHide?: boolean
}

export interface SchemaTypedNode<TCtx = Record<string, unknown>> extends BaseSchemaNode<TCtx> {
  kind: string
}

export interface SchemaGridConfig<
  TNode = SchemaTypedNode,
  TCtx = Record<string, unknown>,
> extends BaseSchemaNode<TCtx> {
  kind: 'grid'
  columns?: LayoutGridColumns
  children: readonly TNode[]
}

export interface SchemaSectionConfig<
  TNode = SchemaTypedNode,
  TCtx = Record<string, unknown>,
> extends BaseSchemaNode<TCtx> {
  kind: 'section'
  heading?: SchemaTextOrFn
  description?: SchemaTextOrFn
  icon?: Component
  // eslint-disable-next-line typescript/no-explicit-any
  headerActions?: readonly Action<any>[]
  collapsible?: boolean
  defaultOpen?: boolean
  compact?: boolean
  columns?: LayoutGridColumns
  children: readonly TNode[]
}

export interface SchemaFieldsetConfig<
  TNode = SchemaTypedNode,
  TCtx = Record<string, unknown>,
> extends BaseSchemaNode<TCtx> {
  kind: 'fieldset'
  label: SchemaTextOrFn
  columns?: LayoutGridColumns
  children: readonly TNode[]
}

export interface SchemaFlexConfig<
  TNode = SchemaTypedNode,
  TCtx = Record<string, unknown>,
> extends BaseSchemaNode<TCtx> {
  kind: 'flex'
  from?: 'sm' | 'md' | 'lg'
  gap?: 'sm' | 'md' | 'lg'
  children: readonly TNode[]
}

export interface SchemaCalloutConfig<TCtx = Record<string, unknown>> extends BaseSchemaNode<TCtx> {
  kind: 'callout'
  title: SchemaTextOrFn
  description?: SchemaTextOrFn
  variant?: 'default' | 'destructive'
  icon?: Component
}

export interface SchemaTabItemConfig<TNode = SchemaTypedNode> {
  key: string
  label: SchemaTextOrFn
  badge?: SchemaTextOrFn
  icon?: Component
  columns?: LayoutGridColumns
  children: readonly TNode[]
}

export interface SchemaTabsConfig<
  TNode = SchemaTypedNode,
  TCtx = Record<string, unknown>,
> extends BaseSchemaNode<TCtx> {
  kind: 'tabs'
  tabs: readonly SchemaTabItemConfig<TNode>[]
}

export type SchemaLayoutNode<TNode = SchemaTypedNode, TCtx = Record<string, unknown>> =
  | SchemaGridConfig<TNode, TCtx>
  | SchemaSectionConfig<TNode, TCtx>
  | SchemaFieldsetConfig<TNode, TCtx>
  | SchemaFlexConfig<TNode, TCtx>
  | SchemaCalloutConfig<TCtx>
  | SchemaTabsConfig<TNode, TCtx>

export type SchemaLayoutKind = SchemaLayoutNode['kind']

const SCHEMA_LAYOUT_KINDS = new Set<string>(['grid', 'section', 'fieldset', 'flex', 'callout', 'tabs'])

export function isSchemaLayoutKind(kind: string): kind is SchemaLayoutKind {
  return SCHEMA_LAYOUT_KINDS.has(kind)
}

export function isSchemaLayoutNode<TNode = SchemaTypedNode, TCtx = Record<string, unknown>>(node: {
  kind: string
}): node is SchemaLayoutNode<TNode, TCtx> {
  return SCHEMA_LAYOUT_KINDS.has(node.kind)
}

export interface SchemaNodeBuilderLike<TNode = SchemaTypedNode> {
  toConfig: () => TNode
}

export type SchemaNodeInput<TNode = SchemaTypedNode> = SchemaNodeBuilderLike<TNode> | TNode
