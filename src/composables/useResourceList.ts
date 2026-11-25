import { computed, readonly, ref, shallowRef } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import {
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnVisibilityState,
  type PaginationState,
  type SortingState,
} from '@tanstack/vue-table'
import type { FilterValue, ListQueryParams, PaginatedResponse } from '@/lib/api-types'

export const adminTableFeatures = tableFeatures({
  rowPaginationFeature,
  rowSortingFeature,
  columnVisibilityFeature,
})

export type AdminTableFeatures = typeof adminTableFeatures

export interface UseResourceListOptions<TData extends object> {
  resource: string
  // eslint-disable-next-line typescript/no-explicit-any
  columns: ColumnDef<AdminTableFeatures, TData, any>[]
  fetcher: (params: ListQueryParams, signal?: AbortSignal) => Promise<PaginatedResponse<TData>>
  initialPageSize?: number
  initialSort?: SortingState
  initialFilters?: Record<string, FilterValue>
}

export function useResourceList<TData extends object>(options: UseResourceListOptions<TData>) {
  const page = shallowRef(1)
  const pageSize = shallowRef(options.initialPageSize ?? 10)
  const search = shallowRef('')
  const sorting = ref<SortingState>(options.initialSort ?? [])
  const filters = ref<Record<string, FilterValue>>({ ...options.initialFilters })
  const columnVisibility = ref<ColumnVisibilityState>({})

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

  const query = useQuery({
    queryKey: computed(() => [options.resource, 'list', queryParams.value] as const),
    queryFn: ({ signal }) => options.fetcher(queryParams.value, signal),
    placeholderData: keepPreviousData,
  })

  const items = computed<TData[]>(() => query.data.value?.items ?? [])
  const total = computed(() => query.data.value?.meta.total ?? 0)
  const totalPages = computed(() => query.data.value?.meta.totalPages ?? 0)

  const paginationState = computed<PaginationState>(() => ({
    pageIndex: page.value - 1,
    pageSize: pageSize.value,
  }))

  const tableState = computed(() => ({
    pagination: paginationState.value,
    sorting: sorting.value,
    columnVisibility: columnVisibility.value,
  }))

  const table = useTable({
    features: adminTableFeatures,
    data: items,
    columns: options.columns,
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
      columnVisibility.value =
        typeof updater === 'function' ? updater(columnVisibility.value) : updater
    },
  })

  function setSearch(value: string) {
    search.value = value
    page.value = 1
  }

  function setFilter(key: string, value: FilterValue) {
    filters.value = { ...filters.value, [key]: value }
    page.value = 1
  }

  function resetFilters() {
    search.value = ''
    filters.value = { ...options.initialFilters }
    sorting.value = options.initialSort ?? []
    page.value = 1
  }

  function setPage(nextPage: number) {
    page.value = Math.max(1, nextPage)
  }

  function setPageSize(nextSize: number) {
    pageSize.value = nextSize
    page.value = 1
  }

  return {
    table,
    query,
    items,
    total,
    totalPages,
    page,
    pageSize,
    search: readonly(search),
    sorting,
    filters,
    setSearch,
    setFilter,
    resetFilters,
    setPage,
    setPageSize,
  }
}
