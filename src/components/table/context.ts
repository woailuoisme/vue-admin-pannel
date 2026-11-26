import { inject, provide, type InjectionKey } from 'vue'
import type { BulkProgressState } from './composables/useBulkActions'
import type { UseResourceTableReturn } from './composables/useResourceTable'
import type {
  CsvColumnDef,
  FiltersLayout,
  SelectFilterConfig,
  TableBulkAction,
  TableEmptyStateConfig,
  TableFilterConfig,
  TableGridConfig,
  TableGroupingOption,
  TableTabConfig,
} from './types'

export interface DataTableContext<TData extends object = Record<string, unknown>> {
  list: UseResourceTableReturn<TData>
  searchPlaceholder?: () => string
  tabs?: () => readonly TableTabConfig[]
  /** Unified filter definitions (Select, Ternary, QueryBuilder, Custom). */
  filters?: () => readonly TableFilterConfig[]
  /** Backward-compatible alias for `filters` when using select facets only. */
  facets?: () => readonly SelectFilterConfig[]
  filtersLayout?: () => FiltersLayout
  groupingOptions?: () => readonly TableGroupingOption[]
  gridConfig?: () => TableGridConfig<TData> | undefined
  bulkActions?: () => readonly TableBulkAction[]
  bulkPending?: () => boolean
  bulkProgress?: () => BulkProgressState | undefined
  onRowHover?: (row: TData) => void
  onRowLeave?: () => void
  exportColumns?: () => readonly CsvColumnDef<TData>[]
  exportFilename?: () => string
  emptyTitle?: () => string | undefined
  emptyDescription?: () => string | undefined
  emptyState?: () => TableEmptyStateConfig | undefined
  recordUrl?: (row: TData) => string | undefined
  onRowClick?: (row: TData) => void
}

const DATA_TABLE_KEY: InjectionKey<DataTableContext<Record<string, unknown>>> =
  Symbol('admin-data-table')

export function provideDataTableContext<TData extends object>(context: DataTableContext<TData>) {
  provide(DATA_TABLE_KEY, context as unknown as DataTableContext<Record<string, unknown>>)
}

export function useDataTableContext<TData extends object = Record<string, unknown>>() {
  const context = inject(DATA_TABLE_KEY)
  if (!context) {
    throw new Error('useDataTableContext must be called inside <DataTableRoot>')
  }
  return context as unknown as DataTableContext<TData>
}
