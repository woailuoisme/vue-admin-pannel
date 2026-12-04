import { defineComponent, effectScope, nextTick, ref } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { notify } from '@/components/notification'
import {
  computeSummaryValue,
  executeClientQuery,
  formatSummaryValue,
  parseTableQuery,
  parseTernaryChoice,
  serializeTernaryChoice,
  useBulkActions,
  useResourceTable,
  useTablePreferences,
  TextColumn,
} from '@/components/table'
import { toSummaryNumber } from '@/components/table/utils/summary'
import { ApiError } from '@/lib/api-error'
import { escapeCsvCell } from '@/lib/csv'
import { formatUtcDateTime } from '@/lib/date'
import { i18n } from '@/locales'

const readAmount = (r: { amount: number }) => r.amount
const readNullableVal = (r: { val: number | string | null | undefined }) => toSummaryNumber(r.val)

describe('DataTable composables, client engine, summaries & export utilities', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('escapes CSV formula injection cells and formats UTC datetimes reliably', () => {
    expect(escapeCsvCell('机械键盘, Pro')).toBe('"机械键盘, Pro"')
    expect(escapeCsvCell('包含"双引号"')).toBe('"包含""双引号"""')
    expect(escapeCsvCell(-42.5)).toBe('-42.5')
    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe(`"'=HYPERLINK(""http://evil"")"`)
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc")
    expect(formatUtcDateTime('2026-01-15T00:30:00Z', 'zh-CN')).toContain('00:30')
    expect(formatUtcDateTime('2026-01-15T00:30:00Z', 'en-US')).toContain('01/15/2026')
  })

  it('parses URL query params including OR arrays, repeated AND arrays, and clamps pageSize', () => {
    const parsed = parseTableQuery(
      {
        page: '3',
        pageSize: '250',
        search: 'aura',
        sort: '-totalCents,orderNo',
        'filter[status]': 'paid,shipped',
        'filter[categoryId]': 'cat_01',
        'filter[priceCents]': ['>=100', '<=500'],
        'filter[parentId]': 'isNull:true',
      },
      {
        defaultPageSize: 10,
        defaultSort: [{ id: 'createdAt', desc: true }],
      },
    )

    expect(parsed.page).toBe(3)
    expect(parsed.pageSize).toBe(100)
    expect(parsed.search).toBe('aura')
    expect(parsed.sorting).toEqual([
      { id: 'totalCents', desc: true },
      { id: 'orderNo', desc: false },
    ])
    expect(parsed.filters).toEqual({
      status: ['paid', 'shipped'],
      categoryId: 'cat_01',
      priceCents: { and: ['>=100', '<=500'] },
      parentId: 'isNull:true',
    })
  })

  it('persists column order/visibility, density, viewMode, striped, grouping, and deferFilters', () => {
    const scope = effectScope()
    try {
      const prefs = scope.run(() =>
        useTablePreferences({
          resource: 'test-products',
          defaultColumnOrder: ['name', 'price', 'stock'],
        }),
      )!

      expect(prefs.density.value).toBe('default')
      expect(prefs.deferFilters.value).toBe(true)
      expect(prefs.viewMode.value).toBe('table')
      expect(prefs.striped.value).toBe(false)

      prefs.moveColumnOrder('stock', 'up', ['name', 'price', 'stock'])
      expect(prefs.columnOrder.value).toEqual(['name', 'stock', 'price'])

      prefs.setDensity('compact')
      prefs.setDeferFilters(false)
      prefs.setViewMode('grid')
      prefs.setStriped(true)
      prefs.setGrouping(['status'])
      prefs.setGroupsOnly(true)
      prefs.setColumnVisibility({ stock: false })
      prefs.setColumnSizing({ name: 280 })
      prefs.setColumnPinning({ start: ['select', 'name'], end: ['actions'] })

      const reloaded = scope.run(() =>
        useTablePreferences({
          resource: 'test-products',
          defaultColumnOrder: ['name', 'price', 'stock'],
        }),
      )!
      expect(reloaded.columnOrder.value).toEqual(['name', 'stock', 'price'])
      expect(reloaded.density.value).toBe('compact')
      expect(reloaded.deferFilters.value).toBe(false)
      expect(reloaded.viewMode.value).toBe('grid')
      expect(reloaded.striped.value).toBe(true)
      expect(reloaded.grouping.value).toEqual(['status'])
      expect(reloaded.groupsOnly.value).toBe(true)
      expect(reloaded.columnVisibility.value).toEqual({ stock: false })
      expect(reloaded.columnSizing.value).toEqual({ name: 280 })
      expect(reloaded.columnPinning.value).toEqual({ start: ['select', 'name'], end: ['actions'] })

      reloaded.resetColumns()
      expect(reloaded.columnOrder.value).toEqual(['name', 'price', 'stock'])
      expect(reloaded.columnVisibility.value).toEqual({})
      expect(reloaded.columnSizing.value).toEqual({})
      expect(reloaded.columnPinning.value).toEqual({ start: ['select'], end: ['actions'] })
    } finally {
      scope.stop()
    }
  })

  it('executes client-side queries with search, AND groups, OR filters, sorting, and pagination', () => {
    const dataset = ref([
      { id: '1', name: 'Alpha Keyboard', status: 'active', price: 300, parentId: null },
      { id: '2', name: 'Beta Mouse', status: 'draft', price: 120, parentId: 'cat_1' },
      { id: '3', name: 'Gamma Monitor', status: 'active', price: 450, parentId: null },
      { id: '4', name: 'Delta Dock', status: 'archived', price: 220, parentId: 'cat_2' },
    ])

    const result = executeClientQuery(dataset.value, {
      page: 1,
      pageSize: 10,
      searchFields: ['name'],
      sorting: [{ id: 'price', desc: true }],
      filters: {
        status: ['active', 'archived'],
        price: { and: ['>=200', '<=400'] },
      },
    })

    expect(result.items.map((r) => r.id)).toEqual(['1', '4'])
    expect(result.meta.total).toBe(2)

    const nullableRes = executeClientQuery(dataset.value, {
      page: 1,
      pageSize: 10,
      filters: { parentId: 'isNull:true' },
    })
    expect(nullableRes.items.map((r) => r.id)).toEqual(['1', '3'])
  })

  it('filters ISO datetime columns accurately against YYYY-MM-DD bounds in executeClientQuery', () => {
    const rows = [
      { id: 'd1', createdAt: '2026-05-01T00:00:00.000Z' },
      { id: 'd2', createdAt: '2026-05-01T23:59:59.000Z' },
      { id: 'd3', createdAt: '2026-05-02T00:00:00.000Z' },
      { id: 'd4', createdAt: '2026-05-05T12:00:00.000Z' },
    ]

    const exactDay = executeClientQuery(rows, {
      page: 1,
      pageSize: 10,
      filters: { createdAt: '2026-05-01' },
    })
    expect(exactDay.items.map((r) => r.id)).toEqual(['d1', 'd2'])

    const explicitEqDay = executeClientQuery(rows, {
      page: 1,
      pageSize: 10,
      filters: { createdAt: '==2026-05-01' },
    })
    expect(explicitEqDay.items.map((r) => r.id)).toEqual(['d1', 'd2'])

    const boundedRange = executeClientQuery(rows, {
      page: 1,
      pageSize: 10,
      filters: { createdAt: { and: ['>=2026-05-02', '<=2026-05-05'] } },
    })
    expect(boundedRange.items.map((r) => r.id)).toEqual(['d3', 'd4'])
  })

  it('computes sum, average, count, and range summaries accurately', () => {
    const rows = [{ amount: 10 }, { amount: 25 }, { amount: 40 }]

    expect(computeSummaryValue(rows, 'sum', readAmount)).toBe(75)
    expect(computeSummaryValue(rows, 'average', readAmount)).toBe(25)
    expect(computeSummaryValue(rows, 'count', readAmount)).toBe(3)
    expect(computeSummaryValue(rows, 'range', readAmount)).toEqual({ min: 10, max: 40 })
    expect(formatSummaryValue(rows, { id: 'range', type: 'range' }, readAmount)).toBe('10 ~ 40')
  })

  it('serializes and parses TernaryFilter boolean and nullable states', () => {
    expect(serializeTernaryChoice('all', 'boolean')).toBeUndefined()
    expect(serializeTernaryChoice('true', 'boolean')).toBe('true')
    expect(serializeTernaryChoice('false', 'boolean')).toBe('false')
    expect(parseTernaryChoice('true', 'boolean')).toBe('true')

    expect(serializeTernaryChoice('true', 'nullable')).toBe('isNull:false')
    expect(serializeTernaryChoice('false', 'nullable')).toBe('isNull:true')
    expect(parseTernaryChoice('isNull:true', 'nullable')).toBe('false')
    expect(parseTernaryChoice('isNull:false', 'nullable')).toBe('true')
  })

  it('reports partial failures and aborts early on 403 in useBulkActions', async () => {
    const queryClient = new QueryClient()
    let batchRunner!: ReturnType<typeof useBulkActions>

    const Host = defineComponent({
      setup() {
        batchRunner = useBulkActions({ resource: 'orders', concurrency: 2 })
        return {}
      },
      template: '<div />',
    })

    const hostWrapper = mount(Host, {
      global: {
        plugins: [[VueQueryPlugin, { queryClient }], i18n],
      },
    })

    const partial = await batchRunner.runBatch('delete', ['1', '2', '3'], async (id) => {
      if (id === '2') {
        throw new ApiError(409, { code: 'CONFLICT', message: '已完成订单不可删除' })
      }
    })
    expect(partial).toEqual({
      total: 3,
      succeeded: 2,
      failed: 1,
      succeededIds: ['1', '3'],
      failedIds: ['2'],
      forbidden: false,
      errors: ['已完成订单不可删除'],
    })

    const spy = vi.fn<(id: string) => Promise<void>>(async () => {
      throw new ApiError(403, { code: 'FORBIDDEN', message: 'Forbidden' })
    })
    const forbiddenResult = await batchRunner.runBatch('delete', ['1', '2', '3', '4'], spy)
    expect(forbiddenResult.forbidden).toBe(true)
    expect(forbiddenResult.failed).toBe(4)
    expect(forbiddenResult.failedIds).toEqual(['1', '2', '3', '4'])
    expect(forbiddenResult.succeededIds).toEqual([])
    expect(spy).toHaveBeenCalledTimes(2)
    hostWrapper.unmount()
  })

  it('prevents invalidate, notify, and onCompleted side effects when useBulkActions scope is disposed', async () => {
    const queryClient = new QueryClient()
    const invalidateSpy = vi.fn<() => Promise<void>>(async () => {})
    const onCompletedSpy = vi.fn<() => void>()
    const notifySuccessSpy = vi.spyOn(notify, 'success').mockImplementation(() => '')

    let batchRunner!: ReturnType<typeof useBulkActions>
    const Host = defineComponent({
      setup() {
        batchRunner = useBulkActions({
          resource: 'orders',
          concurrency: 1,
          invalidate: invalidateSpy,
          onCompleted: onCompletedSpy,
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

    let resolveTask!: () => void
    const pendingPromise = batchRunner.runBatch('archive', ['1', '2'], async () => {
      await new Promise<void>((resolve) => {
        resolveTask = resolve
      })
    })

    await nextTick()
    hostWrapper.unmount()
    resolveTask()

    const summary = await pendingPromise
    expect(summary.total).toBe(2)
    expect(invalidateSpy).not.toHaveBeenCalled()
    expect(onCompletedSpy).not.toHaveBeenCalled()
    expect(notifySuccessSpy).not.toHaveBeenCalled()
  })

  it('preserves trailing search spaces, avoids sorting/filters cascade on self router.replace, and guards route.path', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/orders', component: { template: '<div />' } },
        { path: '/other', component: { template: '<div />' } },
      ],
    })
    await router.push('/orders')
    await router.isReady()

    let tableApi!: ReturnType<typeof useResourceTable<{ id: string; name: string }>>
    const Host = defineComponent({
      setup() {
        tableApi = useResourceTable({
          resource: 'orders-url-sync',
          columns: [TextColumn.make<{ id: string; name: string }, string>('name').label('Name')],
          data: [{ id: '1', name: 'Keyboard' }],
          syncUrl: true,
          initialSort: [{ id: 'name', desc: false }],
          initialFilters: { status: 'active' },
        })
        return { tableApi }
      },
      template: '<div />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [i18n, router] },
    })
    await flushPromises()

    const initialSortingRef = tableApi.sorting.value
    const initialFiltersRef = tableApi.filters.value

    // 1. Typing search with trailing space updates URL with trimmed value while keeping trailing space in state
    tableApi.setSearch('aura ')
    await flushPromises()
    expect(router.currentRoute.value.query.search).toBe('aura')
    expect(tableApi.search.value).toBe('aura ')

    // 2. Self-triggered URL update must not recreate sorting/filters refs
    expect(tableApi.sorting.value).toBe(initialSortingRef)
    expect(tableApi.filters.value).toBe(initialFiltersRef)

    // 3. Navigating to another route does not overwrite this table state (KeepAlive / route switch guard)
    await router.push('/other?page=9&search=foreign&filter[status]=archived')
    await flushPromises()
    expect(tableApi.page.value).toBe(1)
    expect(tableApi.search.value).toBe('aura ')
    expect(tableApi.filters.value).toEqual({ status: 'active' })

    // 4. Back-to-back mutations on the synced route queue self URLs cleanly without reverting latest search/page
    await router.push('/orders')
    await flushPromises()
    tableApi.setPage(2)
    tableApi.setSearch('nova')
    await flushPromises()
    expect(tableApi.search.value).toBe('nova')
    expect(tableApi.page.value).toBe(1)
    expect(router.currentRoute.value.query.search).toBe('nova')

    wrapper.unmount()
  })

  it('does not coerce null, undefined, or empty string to 0 in toSummaryNumber and summaries', () => {
    expect(toSummaryNumber(null)).toBeNull()
    expect(toSummaryNumber(undefined)).toBeNull()
    expect(toSummaryNumber('')).toBeNull()
    expect(toSummaryNumber('   ')).toBeNull()
    expect(toSummaryNumber(0)).toBe(0)
    expect(toSummaryNumber('42.5')).toBe(42.5)

    const rows = [{ val: 10 }, { val: null }, { val: undefined }, { val: '' }, { val: 20 }]

    expect(computeSummaryValue(rows, 'sum', readNullableVal)).toBe(30)
    expect(computeSummaryValue(rows, 'average', readNullableVal)).toBe(15)
    expect(computeSummaryValue(rows, 'range', readNullableVal)).toEqual({ min: 10, max: 20 })
    expect(computeSummaryValue([{ val: null }, { val: '' }], 'average', readNullableVal)).toBeNull()
  })
})
