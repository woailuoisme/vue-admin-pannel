import type { Component, VNodeChild } from 'vue'
import type { ColumnDef, GroupingState, SortingState } from '@tanstack/vue-table'
import type { Action } from '@/components/action'
import type { EmptyStateAction } from '@/components/feedback'
import type { FilterValue, ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import type { AdminTableFeatures } from './features'

export type TableDensity = 'compact' | 'default' | 'comfortable'
export type TableViewMode = 'table' | 'grid'
export type FiltersLayout = 'dropdown' | 'above-content' | 'modal'

export type SummaryType = 'sum' | 'average' | 'count' | 'range'

export interface TableSummarizerConfig<TData extends object = Record<string, unknown>> {
  id: string
  type: SummaryType
  label?: string
  accessor?: (row: TData) => number | null | undefined
  formatter?: (value: number | { min: number; max: number } | null) => string
}

export interface TableColumnMeta<TData extends object = Record<string, unknown>> {
  align?: 'start' | 'center' | 'end'
  wrap?: boolean
  truncate?: boolean
  headerTooltip?: string
  defaultHidden?: boolean
  accessor?: (row: TData) => unknown
  summarizers?: readonly TableSummarizerConfig<TData>[]
  exportable?: boolean
}

export interface ColumnBuilderLike<TData extends object = Record<string, unknown>> {
  toColumnDef: () => ColumnDef<AdminTableFeatures, TData, unknown>
}

export type TableColumnInput<TData extends object = Record<string, unknown>> =
  | ColumnBuilderLike<TData>
  | ColumnDef<AdminTableFeatures, TData>

export type TableTextOrFn = string | (() => string)

export interface TableTabConfig {
  key: string
  label: TableTextOrFn
  icon?: Component
  badge?: string | number | (() => string | number)
  filterKey?: string
  value?: FilterValue
}

export interface TableTabBuilderLike {
  toConfig: () => TableTabConfig
}

export type TableTabInput = TableTabConfig | TableTabBuilderLike

export interface FilterOption {
  label: TableTextOrFn
  value: string
}

export interface SelectFilterConfig {
  kind?: 'select'
  key: string
  label: TableTextOrFn
  multiple?: boolean
  searchable?: boolean
  options: readonly FilterOption[]
}

export interface TernaryFilterConfig {
  kind: 'ternary'
  key: string
  label: TableTextOrFn
  /** 'boolean' emits true/false; 'nullable' emits isNull:false / isNull:true */
  mode?: 'boolean' | 'nullable'
  placeholder?: TableTextOrFn
  trueLabel?: TableTextOrFn
  falseLabel?: TableTextOrFn
}

export type QueryConstraintType = 'text' | 'number' | 'select' | 'boolean' | 'date'

export interface QueryBuilderConstraint {
  field: string
  label: TableTextOrFn
  type: QueryConstraintType
  options?: readonly FilterOption[]
}

export interface QueryConstraintBuilderLike {
  toConfig: () => QueryBuilderConstraint
}

export type QueryConstraintInput = QueryBuilderConstraint | QueryConstraintBuilderLike

export interface QueryBuilderRule {
  id: string
  field: string
  operator: string
  value: string
}

export interface QueryBuilderFilterConfig {
  kind: 'query-builder'
  key: string
  label: TableTextOrFn
  constraints: readonly QueryBuilderConstraint[]
}

export interface CustomFilterRenderContext {
  value: FilterValue
  setValue: (next: FilterValue) => void
}

export interface CustomFilterConfig {
  kind: 'custom'
  key: string
  label: TableTextOrFn
  render: (ctx: CustomFilterRenderContext) => VNodeChild
  formatChipValue?: (value: FilterValue) => string
}

export type TableFilterConfig = SelectFilterConfig | TernaryFilterConfig | QueryBuilderFilterConfig | CustomFilterConfig

export interface FilterBuilderLike {
  toConfig: () => TableFilterConfig
}

export type TableFilterInput = TableFilterConfig | FilterBuilderLike

export interface TableGroupingOption {
  columnId: string
  label: string
}

export interface TableVirtualScrollConfig {
  /** 显式开关；默认在行数达到 `threshold` 时自动启用。 */
  enabled?: boolean
  /** 自动开启虚拟滚动的行数阈值（默认 `50`；传入 `virtualScroll: true` 时为 `1`）。 */
  threshold?: number
  /** 单行预估高度 px（默认 `44`）。 */
  estimateSize?: number
  /** 纵向滚动容器最大高度（默认 `'36rem'`）。 */
  maxHeight?: string
  /** 可视区外上下预渲染行数（默认 `8`）。 */
  overscan?: number
}

export interface TableGridField<TData> {
  label?: string
  render: (row: TData) => VNodeChild
}

export interface TableGridConfig<TData extends object = Record<string, unknown>> {
  columns?: {
    sm?: 1 | 2
    md?: 1 | 2 | 3
    xl?: 2 | 3 | 4
  }
  /** Primary headline rendered at top of card */
  title: (row: TData) => VNodeChild
  /** Secondary subtitle/code rendered next to or below title */
  subtitle?: (row: TData) => VNodeChild
  /** Optional badge rendered at top-right of card Split header */
  badge?: (row: TData) => VNodeChild
  /** Stacked metadata rows inside the card body */
  stack?: readonly TableGridField<TData>[]
}

export interface TableEmptyStateConfig {
  icon?: Component
  heading?: string
  description?: string
  actions?: readonly EmptyStateAction[]
}

export type BulkAction = Action<readonly string[]>

export type ServerFetcher<TData> = (params: ListQueryParams, signal?: AbortSignal) => Promise<PaginatedResponse<TData>>

export interface TableSavedView {
  id: string
  name: string
  search: string
  filters: Record<string, FilterValue>
  sorting: SortingState
  grouping: GroupingState
  groupsOnly: boolean
}
