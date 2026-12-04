import { defineComponent, effectScope, isReadonly, nextTick, ref } from 'vue'
import { Package, ShoppingCart, Users } from '@lucide/vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TextColumn, useBulkActions, useResourceTable } from '@/components/table'
import { useCrudMutations } from '@/composables/useCrudMutations'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { useGlobalSearch } from '@/composables/useGlobalSearch'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { defineResourceMeta } from '@/lib/resource-meta'
import { i18n } from '@/locales'

const { mockToastSuccess, mockToastError } = vi.hoisted(() => ({
  mockToastSuccess: vi.fn<(...args: unknown[]) => unknown>(),
  mockToastError: vi.fn<(...args: unknown[]) => unknown>(),
}))

vi.mock('vue-sonner', () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
    warning: vi.fn<(...args: unknown[]) => unknown>(),
  },
}))

interface DemoRow {
  id: string
  name: string
  status: 'draft' | 'active'
}

function createListResponse<T>(items: T[], page = 1, total = 20, pageSize = 10): PaginatedResponse<T> {
  return {
    items,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  }
}

const productKeys = {
  all: ['products'] as const,
  lists: ['products', 'list'] as const,
  detail: (id: string) => ['products', 'detail', id] as const,
}

describe('UX Pacer & Query composables', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockToastSuccess.mockReset()
    mockToastError.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  it('prevents skeleton flash under 150ms and enforces minDurationMs once visible', async () => {
    const scope = effectScope()
    const isLoading = ref(true)
    const showSkeleton = scope.run(() => useDelayedLoading(isLoading, { delayMs: 150, minDurationMs: 250 }))!

    expect(isReadonly(showSkeleton)).toBe(true)
    expect(showSkeleton.value).toBe(false)

    vi.advanceTimersByTime(100)
    expect(isReadonly(showSkeleton)).toBe(true)
    expect(showSkeleton.value).toBe(false)
    isLoading.value = false
    await nextTick()
    vi.advanceTimersByTime(200)
    expect(isReadonly(showSkeleton)).toBe(true)
    expect(showSkeleton.value).toBe(false)

    isLoading.value = true
    await nextTick()
    vi.advanceTimersByTime(149)
    expect(isReadonly(showSkeleton)).toBe(true)
    expect(showSkeleton.value).toBe(false)
    vi.advanceTimersByTime(1)
    expect(showSkeleton.value).toBe(true)

    isLoading.value = false
    await nextTick()
    vi.advanceTimersByTime(200)
    expect(showSkeleton.value).toBe(true)
    vi.advanceTimersByTime(50)
    expect(isReadonly(showSkeleton)).toBe(true)
    expect(showSkeleton.value).toBe(false)

    scope.stop()
  })

  it('optimistically updates list/detail caches, rolls back on error, and executes Sonner Undo', async () => {
    vi.useRealTimers()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const listKey = ['products', 'list', { page: 1 }] as const
    const detailKey = ['products', 'detail', 'p1'] as const
    const initialRow: DemoRow = { id: 'p1', name: 'Keyboard', status: 'active' }

    queryClient.setQueryData(listKey, createListResponse([initialRow], 1, 1))
    queryClient.setQueryData(detailKey, initialRow)

    let resolvePatch!: (value: DemoRow) => void
    const updateMock = vi.fn<(id: string, data: unknown) => Promise<DemoRow>>(
      () =>
        new Promise<DemoRow>((resolve) => {
          resolvePatch = resolve
        }),
    )

    let patcher!: ReturnType<typeof useCrudMutations<DemoRow, Partial<DemoRow>, { status: 'draft' | 'active' }>>
    const Host = defineComponent({
      setup() {
        patcher = useCrudMutations<DemoRow, Partial<DemoRow>, { status: 'draft' | 'active' }>({
          keys: productKeys,
          updateFn: updateMock,
        })
        return {}
      },
      template: '<div />',
    })

    const hostWrapper = mount(Host, {
      global: {
        plugins: [[VueQueryPlugin, { queryClient }], i18n],
      },
    })

    const pendingMutation = patcher.optimisticPatch({
      id: 'p1',
      data: { status: 'draft' },
      successMessage: '已下架',
      undoData: { status: 'active' },
      undoMessage: '已恢复上架',
    })

    await vi.waitFor(() => {
      expect(queryClient.getQueryData<PaginatedResponse<DemoRow>>(listKey)?.items[0]?.status).toBe('draft')
    })
    expect(queryClient.getQueryData<DemoRow>(detailKey)?.status).toBe('draft')
    expect(updateMock).toHaveBeenCalledTimes(1)

    resolvePatch({ id: 'p1', name: 'Keyboard', status: 'draft' })
    await pendingMutation

    expect(mockToastSuccess).toHaveBeenCalledTimes(1)
    const toastOptions = mockToastSuccess.mock.calls[0]?.[1] as {
      action?: { label: string; onClick: () => void }
    }
    expect(toastOptions?.action?.label).toBeTruthy()

    updateMock.mockResolvedValueOnce({ id: 'p1', name: 'Keyboard', status: 'active' })
    toastOptions.action?.onClick()
    await vi.waitFor(() => {
      expect(updateMock).toHaveBeenLastCalledWith('p1', { status: 'active' })
    })
    await vi.waitFor(() => {
      expect(queryClient.getQueryData<PaginatedResponse<DemoRow>>(listKey)?.items[0]?.status).toBe('active')
    })

    updateMock.mockRejectedValueOnce(new Error('Network failure'))
    await expect(
      patcher.optimisticPatch({
        id: 'p1',
        data: { status: 'draft' },
      }),
    ).rejects.toThrow('Network failure')

    expect(queryClient.getQueryData<PaginatedResponse<DemoRow>>(listKey)?.items[0]?.status).toBe('active')
    expect(queryClient.getQueryData<DemoRow>(detailKey)?.status).toBe('active')
    expect(mockToastError).toHaveBeenCalledWith('Network failure')
    hostWrapper.unmount()
  })

  it('rolls back only the failing record when concurrent optimisticPatch calls target distinct rows', async () => {
    vi.useRealTimers()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const listKey = ['products', 'list', { page: 1 }] as const
    const rowA: DemoRow = { id: 'p1', name: 'Keyboard', status: 'active' }
    const rowB: DemoRow = { id: 'p2', name: 'Mouse', status: 'active' }
    queryClient.setQueryData(listKey, createListResponse([rowA, rowB], 2, 1))

    let rejectA!: (err: Error) => void
    let resolveB!: (row: DemoRow) => void
    const updateMock = vi.fn<(id: string, data: unknown) => Promise<DemoRow>>((id) => {
      if (id === 'p1') {
        return new Promise<DemoRow>((_resFn, rej) => {
          rejectA = rej
        })
      }
      return new Promise<DemoRow>((res) => {
        resolveB = res
      })
    })

    let patcher!: ReturnType<typeof useCrudMutations<DemoRow, Partial<DemoRow>, { status: 'draft' | 'active' }>>
    const Host = defineComponent({
      setup() {
        patcher = useCrudMutations<DemoRow, Partial<DemoRow>, { status: 'draft' | 'active' }>({
          keys: productKeys,
          updateFn: updateMock,
        })
        return {}
      },
      template: '<div />',
    })
    const hostWrapper = mount(Host, {
      global: { plugins: [[VueQueryPlugin, { queryClient }], i18n] },
    })

    const patchA = patcher.optimisticPatch({ id: 'p1', data: { status: 'draft' } })
    const patchB = patcher.optimisticPatch({ id: 'p2', data: { status: 'draft' } })

    await vi.waitFor(() => {
      const items = queryClient.getQueryData<PaginatedResponse<DemoRow>>(listKey)?.items
      expect(items?.[0]?.status).toBe('draft')
      expect(items?.[1]?.status).toBe('draft')
    })

    resolveB({ id: 'p2', name: 'Mouse', status: 'draft' })
    await patchB
    rejectA(new Error('Conflict on p1'))
    await expect(patchA).rejects.toThrow('Conflict on p1')

    const finalItems = queryClient.getQueryData<PaginatedResponse<DemoRow>>(listKey)?.items
    expect(finalItems?.[0]?.status).toBe('active')
    expect(finalItems?.[1]?.status).toBe('draft')
    hostWrapper.unmount()
  })

  it('bounds concurrency and emits settled/total progress in useBulkActions', async () => {
    vi.useRealTimers()
    const queryClient = new QueryClient()
    let runner!: ReturnType<typeof useBulkActions>

    const Host = defineComponent({
      setup() {
        runner = useBulkActions({ resource: 'orders', concurrency: 2 })
        return {}
      },
      template: '<div />',
    })

    const hostWrapper = mount(Host, {
      global: {
        plugins: [[VueQueryPlugin, { queryClient }], i18n],
      },
    })

    let inFlight = 0
    let maxInFlight = 0
    const settledSnapshots: number[] = []

    const summary = await runner.runBatch('approve', ['1', '2', '3', '4', '5'], async () => {
      inFlight += 1
      maxInFlight = Math.max(maxInFlight, inFlight)
      await new Promise<void>((resolve) => setTimeout(resolve, 10))
      inFlight -= 1
      settledSnapshots.push(runner.progress.value.total)
    })

    expect(summary).toEqual({
      total: 5,
      succeeded: 5,
      failed: 0,
      succeededIds: expect.arrayContaining(['1', '2', '3', '4', '5']),
      failedIds: [],
      forbidden: false,
      errors: [],
    })
    expect(summary.succeededIds).toHaveLength(5)
    expect(maxInFlight).toBeLessThanOrEqual(2)
    expect(settledSnapshots).toContain(5)
    expect(runner.progress.value).toEqual({ total: 0, settled: 0 })
    hostWrapper.unmount()
  })

  it('prefetches target page cache and ignores invalid or current pages in useResourceTable', async () => {
    vi.useRealTimers()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const fetcher = vi.fn<(params: ListQueryParams, signal?: AbortSignal) => Promise<PaginatedResponse<DemoRow>>>(
      async (params) =>
        createListResponse(
          [{ id: `id-${params.page ?? 1}`, name: `Page ${params.page ?? 1}`, status: 'active' }],
          params.page ?? 1,
          20,
        ),
    )

    let tableState!: ReturnType<typeof useResourceTable<DemoRow>>

    const Host = defineComponent({
      setup() {
        tableState = useResourceTable<DemoRow>({
          resource: 'demo',
          columns: [TextColumn.make<DemoRow>('name').label('Name')],
          fetcher,
          syncUrl: false,
        })
        return {}
      },
      template: '<div />',
    })

    const hostWrapper = mount(Host, {
      global: {
        plugins: [[VueQueryPlugin, { queryClient }], i18n],
      },
    })

    await vi.waitFor(() => {
      expect(tableState.totalPages.value).toBe(2)
    })

    expect(fetcher).toHaveBeenCalledTimes(1)

    tableState.prefetchPage(1)
    tableState.prefetchPage(0)
    tableState.prefetchPage(3)
    expect(fetcher).toHaveBeenCalledTimes(1)

    tableState.prefetchPage(2)
    await vi.waitFor(() => {
      expect(fetcher).toHaveBeenCalledTimes(2)
    })
    expect(fetcher).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), expect.any(AbortSignal))
    hostWrapper.unmount()
  })

  it('debounces concurrent cross-entity search in useGlobalSearch and resets cleanly', async () => {
    const searchOrdersSpy = vi.fn<
      (
        q: string,
        limit: number,
        signal?: AbortSignal,
      ) => Promise<Array<{ id: string; orderNo: string; customerName: string }>>
    >(async () => [{ id: 'o1', orderNo: 'ORD-100', customerName: 'Alice' }])
    const searchProductsSpy = vi.fn<() => Promise<Array<{ id: string; sku: string; name: string }>>>(async () => [
      { id: 'p1', sku: 'SKU-1', name: 'Mouse' },
    ])
    const searchUsersSpy = vi.fn<() => Promise<Array<{ id: string; name: string; email: string }>>>(async () => [
      { id: 'u1', name: 'Bob', email: 'bob@example.com' },
    ])

    const ordersRes = defineResourceMeta<{ id: string; orderNo: string; customerName: string }>({
      name: 'orders',
      routes: { list: '/orders', show: (id) => `/orders/${id}` },
      meta: {
        icon: ShoppingCart,
        label: () => 'Orders',
        title: () => 'Orders',
      },
      globalSearch: {
        groupLabel: () => 'Orders',
        search: searchOrdersSpy,
        getTitle: (r) => r.orderNo,
        getSubtitle: (r) => r.customerName,
        getTo: (r) => `/orders/${r.id}`,
      },
    })
    const productsRes = defineResourceMeta<{ id: string; sku: string; name: string }>({
      name: 'products',
      routes: { list: '/products' },
      meta: {
        icon: Package,
        label: () => 'Products',
        title: () => 'Products',
      },
      globalSearch: {
        groupLabel: () => 'Products',
        search: searchProductsSpy,
        getTitle: (r) => r.name,
        getSubtitle: (r) => r.sku,
        getTo: (r) => `/products?search=${r.sku}`,
      },
    })
    const usersRes = defineResourceMeta<{ id: string; name: string; email: string }>({
      name: 'users',
      routes: { list: '/users' },
      meta: {
        icon: Users,
        label: () => 'Users',
        title: () => 'Users',
      },
      globalSearch: {
        groupLabel: () => 'Users',
        search: searchUsersSpy,
        getTitle: (r) => r.name,
        getSubtitle: (r) => r.email,
        getTo: (r) => `/users?search=${r.email}`,
      },
    })

    let commandSearch!: ReturnType<typeof useGlobalSearch>
    const Host = defineComponent({
      setup() {
        commandSearch = useGlobalSearch({
          resources: [ordersRes, productsRes, usersRes],
          canList: () => true,
        })
        return {}
      },
      template: '<div />',
    })

    const searchHostWrapper = mount(Host, {
      global: {
        plugins: [i18n],
      },
    })

    commandSearch.keyword.value = 'ORD'
    await nextTick()
    expect(searchOrdersSpy).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(180)
    await Promise.resolve()

    expect(searchOrdersSpy).toHaveBeenCalledWith('ORD', 4, expect.any(AbortSignal))
    expect(commandSearch.groups.value).toHaveLength(3)
    expect(commandSearch.groups.value[0]?.items[0]?.title).toBe('ORD-100')

    commandSearch.resetSearch()
    expect(commandSearch.keyword.value).toBe('')
    expect(commandSearch.groups.value).toEqual([])
    searchHostWrapper.unmount()
  })
})
