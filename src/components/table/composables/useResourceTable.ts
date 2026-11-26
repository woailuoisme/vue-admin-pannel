import { computed, readonly, ref, shallowRef, unref, type MaybeRef, type Ref } from 'vue'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  aggregationFn_count,
  aggregationFn_extent,
  aggregationFn_mean,
  aggregationFn_sum,
  columnGroupingFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createGroupedRowModel,
  rowAggregationFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ColumnVisibilityState,
  type ExpandedState,
  type GroupingState,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/vue-table'
import { resourceKeys } from '@/components/resource/keys'
import {
  isFilterAndGroup,
  type FilterValue,
  type ListQueryParams,
  type PaginatedResponse,
} from '@/lib/api-types'
import type { TableDensity, TableViewMode } from '../types'
import { executeClientQuery } from '../utils/client-engine'
import { useTablePreferences } from './useTablePreferences'
import { useUrlQuerySync } from './useUrlQuerySync'

export const adminTableFeatures = tableFeatures({
  rowPaginationFeature,
  rowSortingFeature,
  columnVisibilityFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnResizingFeature,
  rowSelectionFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  rowAggregationFeature,
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  aggregationFns: {
    sum: aggregationFn_sum,
    mean: aggregationFn_mean,
    extent: aggregationFn_extent,
    count: aggregationFn_count,
  },
})

export type AdminTableFeatures = typeof adminTableFeatures

export interface UseResourceTableOptions<TData extends object> {
  resource: string
  // eslint-disable-next-line typescript/no-explicit-any
  columns: MaybeRef<ColumnDef<AdminTableFeatures, TData, any>[]>
  /** Server-side data fetcher (API mode). Omit when supplying local `data`. */
  fetcher?: (params: ListQueryParams, signal?: AbortSignal) => Promise<PaginatedResponse<TData>>
  /** Client-side static/reactive dataset (Filament "Custom data" mode). */
  data?: MaybeRef<readonly TData[]>
  /** Searchable object keys used in local `data` mode. */
  searchFields?: readonly (keyof TData & string)[]
  getRowId?: (row: TData) => string
  syncUrl?: boolean
  initialPageSize?: number
  initialSort?: SortingState
  initialFilters?: Record<string, FilterValue>
  initialPinning?: ColumnPinningState
  initialGrouping?: GroupingState
  defaultColumnOrder?: readonly string[]
  defaultDensity?: TableDensity
  defaultDeferFilters?: boolean
  defaultViewMode?: TableViewMode
  defaultStriped?: boolean
  defaultGroupsOnly?: boolean
  enableRowSelection?: boolean
}

export function useResourceTable<TData extends object>(options: UseResourceTableOptions<TData>) {
  if (!options.fetcher && options.data === undefined) {
    throw new Error(
      'useResourceTable requires either `fetcher` (server mode) or `data` (local mode)',
    )
  }

  const isServerMode = typeof options.fetcher === 'function'
  const defaultPageSize = options.initialPageSize ?? 10
  const defaultSort = options.initialSort ?? []

  const page = shallowRef(1)
  const pageSize = shallowRef(defaultPageSize)
  const search = shallowRef('')
  const sorting = ref<SortingState>([...defaultSort])
  const filters = ref<Record<string, FilterValue>>({ ...options.initialFilters })
  const rowSelection = ref<RowSelectionState>({})
  const expanded = ref<ExpandedState>(true)

  useUrlQuerySync({
    enabled: options.syncUrl ?? isServerMode,
    defaultPageSize,
    defaultSort,
    defaultFilters: options.initialFilters,
    page,
    pageSize,
    search,
    sorting,
    filters,
  })

  const prefs = useTablePreferences({
    resource: options.resource,
    defaultColumnOrder: options.defaultColumnOrder,
    defaultColumnPinning: options.initialPinning,
    defaultDensity: options.defaultDensity,
    defaultDeferFilters: options.defaultDeferFilters,
    defaultViewMode: options.defaultViewMode,
    defaultStriped: options.defaultStriped,
    defaultGrouping: options.initialGrouping,
    defaultGroupsOnly: options.defaultGroupsOnly,
  })

  const sortParam = computed(() => {
    if (sorting.value.length === 0) {
      return undefined
    }
    return sorting.value.map((s) => (s.desc ? `-${s.id}` : s.id)).join(',')
  })

  const queryParams = computed<ListQueryParams>(() => ({
    page: page.value,
    pageSize: pageSize.value,
    search: search.value.trim() || undefined,
    sort: sortParam.value,
    filter: filters.value,
  }))

  const queryClient = isServerMode ? useQueryClient() : null

  const serverQuery = isServerMode
    ? useQuery({
        queryKey: computed(() => resourceKeys.list(options.resource, queryParams.value)),
        queryFn: ({ signal }) => options.fetcher!(queryParams.value, signal),
        placeholderData: keepPreviousData,
      })
    : null

  const clientResult = computed<PaginatedResponse<TData>>(() => {
    const source = unref(options.data) ?? []
    return executeClientQuery(source, {
      page: page.value,
      pageSize: pageSize.value,
      search: search.value,
      searchFields: options.searchFields,
      sorting: sorting.value,
      filters: filters.value,
    })
  })

  const responseData = computed<PaginatedResponse<TData> | undefined>(() =>
    isServerMode ? serverQuery?.data.value : clientResult.value,
  )

  const query = {
    data: responseData,
    isPending: computed(() => (isServerMode ? Boolean(serverQuery?.isPending.value) : false)),
    isFetching: computed(() => (isServerMode ? Boolean(serverQuery?.isFetching.value) : false)),
    isError: computed(() => (isServerMode ? Boolean(serverQuery?.isError.value) : false)),
    error: computed(() => (isServerMode ? (serverQuery?.error.value ?? null) : null)),
    refetch: async () => (isServerMode && serverQuery ? serverQuery.refetch() : clientResult.value),
  }

  const items = computed<TData[]>(() => responseData.value?.items ?? [])
  const total = computed(() => responseData.value?.meta.total ?? 0)
  const totalPages = computed(() => responseData.value?.meta.totalPages ?? 0)

  const paginationState = computed<PaginationState>(() => ({
    pageIndex: page.value - 1,
    pageSize: pageSize.value,
  }))

  const tableState = computed(() => ({
    pagination: paginationState.value,
    sorting: sorting.value,
    columnVisibility: prefs.columnVisibility.value,
    columnOrder: prefs.columnOrder.value,
    columnPinning: prefs.columnPinning.value,
    columnSizing: prefs.columnSizing.value,
    rowSelection: rowSelection.value,
    grouping: prefs.grouping.value,
    expanded: expanded.value,
  }))

  const resolveRowId =
    options.getRowId ?? ((row: TData) => String((row as { id?: string | number }).id ?? ''))

  const table = useTable({
    features: adminTableFeatures,
    data: items,
    columns: options.columns,
    getRowId: resolveRowId,
    enableRowSelection: options.enableRowSelection ?? true,
    columnResizeMode: 'onChange',
    manualPagination: true,
    manualSorting: true,
    groupedColumnMode: false,
    rowCount: total,
    state: tableState,
    onPaginationChange: (updater) => {
      const next = typeof updater === 'function' ? updater(paginationState.value) : updater
      page.value = next.pageIndex + 1
      pageSize.value = next.pageSize
    },
    onSortingChange: (updater) => {
      sorting.value = typeof updater === 'function' ? updater(sorting.value) : updater
      page.value = 1
    },
    onColumnVisibilityChange: (updater) => {
      const next: ColumnVisibilityState =
        typeof updater === 'function' ? updater(prefs.columnVisibility.value) : updater
      prefs.setColumnVisibility(next)
    },
    onColumnOrderChange: (updater) => {
      const next: ColumnOrderState =
        typeof updater === 'function' ? updater(prefs.columnOrder.value) : updater
      prefs.setColumnOrder(next)
    },
    onColumnPinningChange: (updater) => {
      const next: ColumnPinningState =
        typeof updater === 'function' ? updater(prefs.columnPinning.value) : updater
      prefs.setColumnPinning(next)
    },
    onColumnSizingChange: (updater) => {
      const next: ColumnSizingState =
        typeof updater === 'function' ? updater(prefs.columnSizing.value) : updater
      prefs.setColumnSizing(next)
    },
    onRowSelectionChange: (updater) => {
      rowSelection.value = typeof updater === 'function' ? updater(rowSelection.value) : updater
    },
    onGroupingChange: (updater) => {
      const next: GroupingState =
        typeof updater === 'function' ? updater(prefs.grouping.value) : updater
      prefs.setGrouping(next)
      expanded.value = true
    },
    onExpandedChange: (updater) => {
      expanded.value = typeof updater === 'function' ? updater(expanded.value) : updater
    },
  })

  const selectedIds = computed(() =>
    Object.keys(rowSelection.value).filter((id) => Boolean(rowSelection.value[id])),
  )

  function setSearch(value: string) {
    search.value = value
    page.value = 1
  }

  function setFilter(key: string, value: FilterValue) {
    const next = { ...filters.value }
    if (
      value === undefined ||
      value === null ||
      value === '' ||
      (Array.isArray(value) && value.length === 0)
    ) {
      delete next[key]
    } else {
      next[key] = value
    }
    filters.value = next
    page.value = 1
  }

  function applyFilters(nextFilters: Record<string, FilterValue>) {
    const cleaned: Record<string, FilterValue> = {}
    for (const [key, val] of Object.entries(nextFilters)) {
      if (
        val !== undefined &&
        val !== null &&
        val !== '' &&
        (!Array.isArray(val) || val.length > 0)
      ) {
        cleaned[key] = val
      }
    }
    filters.value = cleaned
    page.value = 1
  }

  function removeFilterValue(key: string, valueToRemove?: string) {
    const current = filters.value[key]
    if (valueToRemove && isFilterAndGroup(current)) {
      const remaining = current.and.filter((item) => item !== valueToRemove)
      const nextVal: FilterValue = remaining.length > 1 ? { and: remaining } : remaining[0]
      setFilter(key, nextVal)
      return
    }
    if (!valueToRemove || !Array.isArray(current)) {
      setFilter(key, undefined)
      return
    }
    const remaining = current.map(String).filter((item) => item !== valueToRemove)
    setFilter(key, remaining.length > 0 ? remaining : undefined)
  }

  function resetFilters() {
    search.value = ''
    filters.value = { ...options.initialFilters }
    sorting.value = [...defaultSort]
    page.value = 1
  }

  function setPage(nextPage: number) {
    page.value = Math.max(1, nextPage)
  }

  function setPageSize(nextSize: number) {
    pageSize.value = nextSize
    page.value = 1
  }

  function clearSelection() {
    rowSelection.value = {}
  }

  function pruneSelection(ids: readonly string[]) {
    if (ids.length === 0) return
    const next = { ...rowSelection.value }
    for (const id of ids) {
      delete next[id]
    }
    rowSelection.value = next
  }

  function setGrouping(next: GroupingState) {
    prefs.setGrouping(next)
    expanded.value = true
  }

  function expandAllGroups() {
    expanded.value = true
  }

  function collapseAllGroups() {
    expanded.value = {}
  }

  function prefetchPage(targetPage: number) {
    if (!isServerMode || !queryClient || !options.fetcher) return
    if (
      targetPage < 1 ||
      (totalPages.value > 0 && targetPage > totalPages.value) ||
      targetPage === page.value
    ) {
      return
    }
    const targetParams: ListQueryParams = {
      ...queryParams.value,
      page: targetPage,
    }
    void queryClient.prefetchQuery({
      queryKey: resourceKeys.list(options.resource, targetParams),
      queryFn: ({ signal }) => options.fetcher!(targetParams, signal),
      staleTime: 15_000,
    })
  }

  return {
    resource: options.resource,
    isServerMode,
    table,
    query,
    items,
    total,
    totalPages,
    page: readonly(page) as Readonly<Ref<number>>,
    pageSize: readonly(pageSize) as Readonly<Ref<number>>,
    search: readonly(search) as Readonly<Ref<string>>,
    sorting: readonly(sorting),
    filters: readonly(filters) as Readonly<Ref<Record<string, FilterValue>>>,
    rowSelection: readonly(rowSelection),
    expanded: readonly(expanded),
    selectedIds,
    columnVisibility: prefs.columnVisibility,
    columnOrder: prefs.columnOrder,
    columnPinning: prefs.columnPinning,
    columnSizing: prefs.columnSizing,
    density: prefs.density,
    deferFilters: prefs.deferFilters,
    viewMode: prefs.viewMode,
    striped: prefs.striped,
    grouping: prefs.grouping,
    groupsOnly: prefs.groupsOnly,
    setColumnVisibility: prefs.setColumnVisibility,
    setColumnOrder: prefs.setColumnOrder,
    setColumnPinning: prefs.setColumnPinning,
    setColumnSizing: prefs.setColumnSizing,
    moveColumnOrder: prefs.moveColumnOrder,
    setDensity: prefs.setDensity,
    setDeferFilters: prefs.setDeferFilters,
    setViewMode: prefs.setViewMode,
    setStriped: prefs.setStriped,
    setGrouping,
    setGroupsOnly: prefs.setGroupsOnly,
    expandAllGroups,
    collapseAllGroups,
    resetColumns: prefs.resetColumns,
    setSearch,
    setFilter,
    applyFilters,
    removeFilterValue,
    resetFilters,
    setPage,
    setPageSize,
    prefetchPage,
    clearSelection,
    pruneSelection,
    refetch: query.refetch,
  }
}

export type UseResourceTableReturn<TData extends object = Record<string, unknown>> = ReturnType<
  typeof useResourceTable<TData>
>
