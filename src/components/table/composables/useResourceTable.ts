import { computed, shallowReadonly, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { keepPreviousData, queryOptions, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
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
import { isFilterAndGroup, type FilterValue, type ListQueryParams, type PaginatedResponse } from '@/lib/api-types'
import type { DeepKeyOf } from '@/lib/path'
import { useAppTable } from '../features'
import { areFilterMapsEqual, cloneFilterMap, hasNonEmptyFilterValue, normalizeFilterMap } from '../filters/filter-state'
import type { TableColumnDef, TableColumnMeta, TableDensity, TableSavedView, TableViewMode } from '../types'
import { executeClientQuery } from '../utils/client-engine'
import { useTablePreferences } from './useTablePreferences'
import { useUrlQuerySync } from './useUrlQuerySync'

export interface UseResourceTableOptions<TData extends object> {
  resource: string
  columns: MaybeRefOrGetter<readonly TableColumnDef<TData>[]>
  /** Server-side data fetcher (API mode). Omit when supplying local `data`. */
  fetcher?: (params: ListQueryParams, signal?: AbortSignal) => Promise<PaginatedResponse<TData>>
  /** Client-side static/reactive dataset (Filament "Custom data" mode). */
  data?: MaybeRefOrGetter<readonly TData[]>
  /** Searchable object keys used in local `data` mode. */
  searchFields?: readonly DeepKeyOf<TData>[]
  buildListQueryKey?: (params: ListQueryParams) => readonly unknown[]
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
    throw new Error('useResourceTable requires either `fetcher` (server mode) or `data` (local mode)')
  }

  const isServerMode = typeof options.fetcher === 'function'
  const defaultPageSize = options.initialPageSize ?? 10
  const defaultSort = options.initialSort ?? []

  const page = shallowRef(1)
  const pageSize = shallowRef(defaultPageSize)
  const search = shallowRef('')
  const sorting = shallowRef<SortingState>([...defaultSort])
  const filters = shallowRef<Record<string, FilterValue>>(cloneFilterMap(options.initialFilters ?? {}))
  const rowSelection = shallowRef<RowSelectionState>({})
  const expanded = shallowRef<ExpandedState>(true)

  useUrlQuerySync({
    enabled: options.syncUrl ?? isServerMode,
    defaultPageSize,
    defaultSort,
    defaultFilters: cloneFilterMap(options.initialFilters ?? {}),
    page,
    pageSize,
    search,
    sorting,
    filters,
  })

  const resolvedColumns = computed(() => [...toValue(options.columns)])

  const defaultColumnVisibility = computed<ColumnVisibilityState>(() => {
    const vis: ColumnVisibilityState = {}
    for (const col of resolvedColumns.value) {
      const meta = col.meta as TableColumnMeta<TData> | undefined
      if (meta?.defaultHidden && col.id) {
        vis[col.id] = false
      }
    }
    return vis
  })

  const prefs = useTablePreferences({
    resource: options.resource,
    defaultColumnVisibility,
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

  const buildListQueryKey =
    options.buildListQueryKey ?? ((params: ListQueryParams) => [options.resource, 'list', params] as const)

  function createListQueryOptions(params: ListQueryParams, staleTime?: number) {
    return queryOptions({
      queryKey: buildListQueryKey(params),
      queryFn: ({ signal }) => options.fetcher!(params, signal),
      placeholderData: keepPreviousData,
      ...(staleTime !== undefined ? { staleTime } : {}),
    })
  }

  const serverQuery = isServerMode
    ? useQuery({
        queryKey: computed(() => buildListQueryKey(queryParams.value)),
        queryFn: ({ signal }) => options.fetcher!(queryParams.value, signal),
        placeholderData: keepPreviousData,
      })
    : null

  const clientResult = computed<PaginatedResponse<TData>>(() => {
    const source = toValue(options.data) ?? []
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

  const liveColumnSizing = shallowRef<ColumnSizingState | null>(null)
  const commitColumnSizingDebouncer = useDebouncer(
    (next: ColumnSizingState) => {
      prefs.setColumnSizing(next)
      liveColumnSizing.value = null
    },
    { wait: 180 },
  )

  const effectiveColumnSizing = computed(() => liveColumnSizing.value ?? prefs.columnSizing.value)

  const tableState = computed(() => ({
    pagination: paginationState.value,
    sorting: sorting.value,
    columnVisibility: prefs.columnVisibility.value,
    columnOrder: prefs.columnOrder.value,
    columnPinning: prefs.columnPinning.value,
    columnSizing: effectiveColumnSizing.value,
    rowSelection: rowSelection.value,
    grouping: prefs.grouping.value,
    expanded: expanded.value,
  }))

  const resolveRowId = options.getRowId ?? ((row: TData) => String((row as { id?: string | number }).id ?? ''))

  const table = useAppTable({
    data: items,
    columns: resolvedColumns,
    getRowId: resolveRowId,
    enableRowSelection: options.enableRowSelection ?? true,
    manualPagination: true,
    manualSorting: true,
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
      const next: ColumnOrderState = typeof updater === 'function' ? updater(prefs.columnOrder.value) : updater
      prefs.setColumnOrder(next)
    },
    onColumnPinningChange: (updater) => {
      const next: ColumnPinningState = typeof updater === 'function' ? updater(prefs.columnPinning.value) : updater
      prefs.setColumnPinning(next)
    },
    onColumnSizingChange: (updater) => {
      const next: ColumnSizingState = typeof updater === 'function' ? updater(effectiveColumnSizing.value) : updater
      liveColumnSizing.value = next
      commitColumnSizingDebouncer.maybeExecute(next)
    },
    onRowSelectionChange: (updater) => {
      rowSelection.value = typeof updater === 'function' ? updater(rowSelection.value) : updater
    },
    onGroupingChange: (updater) => {
      const next: GroupingState = typeof updater === 'function' ? updater(prefs.grouping.value) : updater
      prefs.setGrouping(next)
      expanded.value = true
    },
    onExpandedChange: (updater) => {
      expanded.value = typeof updater === 'function' ? updater(expanded.value) : updater
    },
  })

  const selectedIds = computed(() => Object.keys(rowSelection.value).filter((id) => Boolean(rowSelection.value[id])))

  const hasUserFilters = computed(
    () => search.value.trim().length > 0 || !areFilterMapsEqual(filters.value, options.initialFilters),
  )

  function setSearch(value: string) {
    search.value = value
    page.value = 1
  }

  function setFilter(key: string, value: FilterValue) {
    const next = cloneFilterMap(filters.value)
    if (!hasNonEmptyFilterValue(value)) {
      delete next[key]
    } else {
      next[key] = value
    }
    filters.value = next
    page.value = 1
  }

  function applyFilters(nextFilters: Record<string, FilterValue>) {
    filters.value = normalizeFilterMap(nextFilters)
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

  function resetFilters(resetOptions?: { keepSorting?: boolean }) {
    search.value = ''
    filters.value = cloneFilterMap(options.initialFilters ?? {})
    if (!resetOptions?.keepSorting) {
      sorting.value = [...defaultSort]
    }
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

  function saveCurrentView(name: string): TableSavedView | null {
    const trimmed = name.trim()
    if (!trimmed) return null
    const normalizedName = trimmed.toLowerCase()
    const existing = prefs.savedViews.value.find((item) => item.name.trim().toLowerCase() === normalizedName)
    const view: TableSavedView = {
      id: existing?.id ?? `view_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      search: search.value,
      filters: normalizeFilterMap(filters.value),
      sorting: sorting.value.map((s) => ({ ...s })),
      grouping: [...prefs.grouping.value],
      groupsOnly: prefs.groupsOnly.value,
    }
    prefs.saveView(view)
    return view
  }

  function applySavedView(id: string): boolean {
    const target = prefs.savedViews.value.find((item) => item.id === id)
    if (!target) return false
    search.value = target.search
    filters.value = cloneFilterMap(target.filters)
    sorting.value = target.sorting.map((s) => ({ ...s }))
    prefs.setGrouping(target.grouping)
    prefs.setGroupsOnly(target.groupsOnly)
    expanded.value = true
    page.value = 1
    return true
  }

  function deleteSavedView(id: string) {
    prefs.deleteView(id)
  }

  function prefetchPage(targetPage: number) {
    if (!isServerMode || !queryClient || !options.fetcher) return
    if (targetPage < 1 || (totalPages.value > 0 && targetPage > totalPages.value) || targetPage === page.value) {
      return
    }
    const targetParams: ListQueryParams = {
      ...queryParams.value,
      page: targetPage,
    }
    void queryClient.query(createListQueryOptions(targetParams, 15_000)).catch(() => {})
  }

  return {
    resource: options.resource,
    isServerMode,
    table,
    query,
    items,
    total,
    totalPages,
    page: shallowReadonly(page),
    pageSize: shallowReadonly(pageSize),
    search: shallowReadonly(search),
    sorting: shallowReadonly(sorting),
    filters: shallowReadonly(filters),
    hasUserFilters,
    rowSelection: shallowReadonly(rowSelection),
    expanded: shallowReadonly(expanded),
    selectedIds,
    columnVisibility: prefs.columnVisibility,
    columnOrder: prefs.columnOrder,
    columnPinning: prefs.columnPinning,
    columnSizing: effectiveColumnSizing,
    density: prefs.density,
    deferFilters: prefs.deferFilters,
    viewMode: prefs.viewMode,
    striped: prefs.striped,
    grouping: prefs.grouping,
    groupsOnly: prefs.groupsOnly,
    savedViews: prefs.savedViews,
    setColumnVisibility: prefs.setColumnVisibility,
    setColumnOrder: prefs.setColumnOrder,
    setColumnPinning: prefs.setColumnPinning,
    setColumnSizing: (next: ColumnSizingState) => {
      commitColumnSizingDebouncer.cancel()
      liveColumnSizing.value = null
      prefs.setColumnSizing(next)
    },
    moveColumnOrder: prefs.moveColumnOrder,
    setDensity: prefs.setDensity,
    setDeferFilters: prefs.setDeferFilters,
    setViewMode: prefs.setViewMode,
    setStriped: prefs.setStriped,
    setGrouping,
    setGroupsOnly: prefs.setGroupsOnly,
    expandAllGroups,
    collapseAllGroups,
    saveCurrentView,
    applySavedView,
    deleteSavedView,
    resetColumns: () => {
      commitColumnSizingDebouncer.cancel()
      liveColumnSizing.value = null
      prefs.resetColumns()
    },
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
