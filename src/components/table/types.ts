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
  exportValue?: (row: TData) => string | number | boolean | null | undefined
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

export interface CsvColumnDef<TData> {
  key: string
  header: string
  accessor: (row: TData) => string | number | boolean | null | undefined
}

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
