import { computed, defineComponent, h, ref } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useI18n } from 'vue-i18n'
import { Action } from '@/components/action'
import {
  ActionsColumn,
  DataTableRoot,
  SelectFilter,
  SelectionColumn,
  TableTab,
  TextColumn,
  useResourceTable,
  type BulkAction,
  type TableColumnInput,
  type TableEmptyStateConfig,
  type TableFilterInput,
  type TableGridConfig,
  type TableGroupingOption,
  type TableTabInput,
} from '@/components/table'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { i18n } from '@/locales'

interface DemoRow {
  id: string
  name: string
  category: string
  amount: number
  status: 'active' | 'draft'
}

const ALL_ROWS: DemoRow[] = [
  { id: 'r1', name: 'Aura Keyboard', category: 'Peripherals', amount: 150, status: 'active' },
  { id: 'r2', name: 'DockX Pro', category: 'Peripherals', amount: 250, status: 'draft' },
  { id: 'r3', name: 'Studio Mic', category: 'Audio', amount: 200, status: 'active' },
]

describe('DataTableRoot Scoped Context UI & Filament 5 Modes', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('syncs URL filters via Tabs, renders active chips, toggles BulkBar, and reacts to i18n', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/demo', component: { template: '<div />' } },
        { path: '/demo/:id', component: { template: '<div />' } },
      ],
    })
    await router.push('/demo')
    await router.isReady()

    const fetcherSpy = vi.fn<(params: ListQueryParams) => Promise<PaginatedResponse<DemoRow>>>(
      async (params) => {
        const statusFilter = params.filter?.status
        const filtered = ALL_ROWS.filter((row) => {
          if (!statusFilter) return true
          if (Array.isArray(statusFilter)) return statusFilter.includes(row.status)
          return row.status === statusFilter
        })
        return {
          items: filtered,
          meta: { page: 1, pageSize: 10, total: filtered.length, totalPages: 1 },
        }
      },
    )

    const bulkDeleteSpy = vi.fn<(ids: readonly string[]) => Promise<void>>(async () => {})

    const Host = defineComponent({
      setup() {
        const { t } = useI18n()
        const columns = computed<TableColumnInput<DemoRow>[]>(() => [
          SelectionColumn.make<DemoRow>()
            .selectAllLabel(() => t('table.selectAll'))
            .selectRowLabel(() => t('table.selectRow')),
          TextColumn.make<DemoRow, string>('name').label(() => t('products.columns.name')),
          TextColumn.make<DemoRow, number>('amount')
            .label('Amount')
            .numeric()
            .summarizers([{ id: 'sumAmount', type: 'sum', accessor: (r) => r.amount }]),
          TextColumn.make<DemoRow, DemoRow['status']>('status')
            .label(() => t('products.columns.status'))
            .format((val) => t(`products.status.${val}`)),
        ])

        const list = useResourceTable({
          resource: 'demo-products',
          columns,
          fetcher: fetcherSpy,
        })

        const tabs = computed<TableTabInput[]>(() => [
          TableTab.make('all').label(() => t('products.tabs.all')),
          TableTab.make('active')
            .label(() => t('products.tabs.active'))
            .filter('status', 'active'),
        ])

        const filters = computed<TableFilterInput[]>(() => [
          SelectFilter.make('status')
            .label(() => t('products.facets.status'))
            .options([
              { label: () => t('products.status.active'), value: 'active' },
              { label: () => t('products.status.draft'), value: 'draft' },
            ]),
        ])

        const bulkActions = computed<BulkAction[]>(() => [
          Action.make<readonly string[]>('delete')
            .label(() => t('products.bulk.delete'))
            .variant('destructive')
            .handler(bulkDeleteSpy),
        ])

        return { list, tabs, filters, bulkActions }
      },
      components: { DataTableRoot },
      template: `
        <DataTableRoot
          :list="list"
          :tabs="tabs"
          :filters="filters"
          :bulk-actions="bulkActions"
          :record-url="(row) => '/demo/' + row.id"
        />
      `,
    })

    const wrapper = mount(Host, {
      global: {
        plugins: [
          [
            VueQueryPlugin,
            { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
          ],
          i18n,
          router,
        ],
      },
    })

    await flushPromises()
    expect(wrapper.text()).toContain('Aura Keyboard')
    expect(wrapper.text()).toContain('DockX Pro')
    expect(wrapper.text()).toContain('共 3 条记录')
    // Summaries footer row (150 + 250 + 200 = 600)
    expect(wrapper.text()).toContain('600')

    // Click row selection checkbox -> BulkBar appears (does not trigger row recordUrl click)
    const rowCheckboxes = wrapper.findAll('tbody [role="checkbox"]')
    expect(rowCheckboxes).toHaveLength(3)
    await rowCheckboxes[0]!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('已选 1 项')
    expect(router.currentRoute.value.path).toBe('/demo')

    // Filter via Tabs -> updates URL query and renders Active Filter Chip
    const tabButtons = wrapper.findAll('[role="tab"]')
    await tabButtons[1]!.trigger('mousedown', { button: 0 })
    await flushPromises()

    expect(router.currentRoute.value.query['filter[status]']).toBe('active')
    expect(wrapper.text()).toContain('在售')
    expect(wrapper.text()).toContain('已启用筛选')
    expect(wrapper.text()).not.toContain('DockX Pro')

    // Live locale switch updates column headers, pagination, and bulk bar text
    i18n.global.locale.value = 'en-US'
    await flushPromises()
    expect(wrapper.text()).toContain('1 selected')
    expect(wrapper.text()).toContain('2 records total')
    expect(wrapper.text()).toContain('Product')
    wrapper.unmount()
  })

  it('supports Custom data mode, Grouping rows + groupsOnly, Grid layout toggle, and EmptyState actions', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/local', component: { template: '<div />' } }],
    })
    await router.push('/local')
    await router.isReady()

    const localData = ref<DemoRow[]>([...ALL_ROWS])
    const emptyActionSpy = vi.fn<() => void>()

    const Host = defineComponent({
      setup() {
        const columns = computed<TableColumnInput<DemoRow>[]>(() => [
          TextColumn.make<DemoRow, string>('name').label('Name'),
          TextColumn.make<DemoRow, string>('category').label('Category'),
          TextColumn.make<DemoRow, number>('amount')
            .label('Amount')
            .summarizers([{ id: 'sum', type: 'sum', accessor: (r) => r.amount }]),
        ])

        const list = useResourceTable({
          resource: 'local-demo',
          columns,
          data: localData,
          searchFields: ['name', 'category'],
          initialGrouping: ['category'],
          defaultStriped: true,
        })

        const groupingOptions: TableGroupingOption[] = [{ columnId: 'category', label: 'Category' }]

        const gridConfig: TableGridConfig<DemoRow> = {
          columns: { md: 2, xl: 3 },
          title: (row) => h('span', row.name),
          subtitle: (row) => row.category,
          badge: (row) => h('span', String(row.amount)),
          stack: [{ label: 'Status', render: (row) => row.status }],
        }

        const emptyState: TableEmptyStateConfig = {
          heading: 'Nothing yet',
          description: 'Create your first entry',
          actions: [{ key: 'create', label: 'Add Sample', onClick: emptyActionSpy }],
        }

        return { list, groupingOptions, gridConfig, emptyState }
      },
      components: { DataTableRoot },
      template: `
        <DataTableRoot
          :list="list"
          :grouping-options="groupingOptions"
          :grid-config="gridConfig"
          :empty-state="emptyState"
        />
      `,
    })

    const wrapper = mount(Host, {
      global: {
        plugins: [
          [
            VueQueryPlugin,
            { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
          ],
          i18n,
          router,
        ],
      },
    })

    await flushPromises()
    // Grouped headers visible for Peripherals (2) and Audio (1)
    expect(wrapper.text()).toContain('Peripherals')
    expect(wrapper.text()).toContain('Audio')
    expect(wrapper.text()).toContain('Aura Keyboard')

    // Enable groupsOnly -> leaf row titles hidden while group headers stay
    wrapper.vm.list.setGroupsOnly(true)
    await flushPromises()
    expect(wrapper.text()).toContain('Peripherals')
    expect(wrapper.text()).not.toContain('Aura Keyboard')

    // Switch to Grid view
    wrapper.vm.list.setGroupsOnly(false)
    wrapper.vm.list.setViewMode('grid')
    await flushPromises()
    expect(wrapper.text()).toContain('Aura Keyboard')
    expect(wrapper.text()).toContain('Status')

    // Clear data -> custom EmptyState & action callback works
    localData.value = []
    await flushPromises()
    expect(wrapper.text()).toContain('Nothing yet')
    const addBtn = wrapper.findAll('button').find((b) => b.text().includes('Add Sample'))
    expect(addBtn).toBeDefined()
    await addBtn!.trigger('click')
    expect(emptyActionSpy).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('pins actions column right by default with toggle, renders summary strip, and localizes pagination', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/items', component: { template: '<div />' } }],
    })
    await router.push('/items')
    await router.isReady()

    const Host = defineComponent({
      setup() {
        const { t } = useI18n()
        const columns = computed<TableColumnInput<DemoRow>[]>(() => [
          SelectionColumn.make<DemoRow>()
            .selectAllLabel(() => t('table.selectAll'))
            .selectRowLabel(() => t('table.selectRow')),
          TextColumn.make<DemoRow, string>('name').label(() => t('products.columns.name')),
          TextColumn.make<DemoRow, number>('amount')
            .label(() => t('products.columns.priceCents'))
            .numeric()
            .summarizers([{ id: 'sumAmount', type: 'sum', accessor: (r) => r.amount }]),
          ActionsColumn.make<DemoRow>(() => t('products.columns.actions')).actions([
            Action.make<DemoRow>('view')
              .label(() => t('actions.view'))
              .handler(() => {}),
          ]),
        ])

        const list = useResourceTable({
          resource: 'pinned-localized-demo',
          columns,
          data: ref([...ALL_ROWS]),
        })

        return { list }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: {
        plugins: [
          [
            VueQueryPlugin,
            { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
          ],
          i18n,
          router,
        ],
      },
    })

    await flushPromises()

    // 1. Summary strip renders outside <table> with localized column title and KPI badge
    const summaryBar = wrapper.find('[data-slot="table-summary-bar"]')
    expect(summaryBar.exists()).toBe(true)
    expect(wrapper.find('table tfoot').exists()).toBe(false)
    expect(summaryBar.text()).toContain('当前页汇总')
    expect(summaryBar.text()).toContain('共 3 条')
    expect(summaryBar.text()).toContain('单价')
    expect(summaryBar.text()).toContain('合计')
    expect(summaryBar.text()).toContain('600')

    // 2. Pagination controls render localized zh-CN text
    const paginationNav = wrapper.find('[data-slot="pagination"]')
    expect(paginationNav.exists()).toBe(true)
    expect(paginationNav.text()).toContain('上一页')
    expect(paginationNav.text()).toContain('下一页')
    expect(paginationNav.text()).not.toContain('Previous')
    expect(paginationNav.text()).not.toContain('Next')

    // 3. Actions column is pinned right ('end') by default and toggleable via header button
    const headers = wrapper.findAll('thead th')
    const actionsHeader = headers[headers.length - 1]!
    expect(actionsHeader.classes()).toContain('sticky')
    expect(actionsHeader.attributes('style')).toContain('right: 0px')

    const unpinBtn = actionsHeader.find('button[aria-label="取消固定"]')
    expect(unpinBtn.exists()).toBe(true)
    await unpinBtn.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('thead th').at(-1)!.classes()).not.toContain('sticky')

    const rePinBtn = wrapper.findAll('thead th').at(-1)!.find('button[aria-label="固定到右侧"]')
    expect(rePinBtn.exists()).toBe(true)
    await rePinBtn.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('thead th').at(-1)!.classes()).toContain('sticky')

    // 4. Switching locale updates summary strip & pagination
    i18n.global.locale.value = 'en-US'
    await flushPromises()
    expect(summaryBar.text()).toContain('Page Summary')
    expect(summaryBar.text()).toContain('3 rows')
    expect(summaryBar.text()).toContain('Price · Sum')
    expect(paginationNav.text()).toContain('Previous')
    expect(paginationNav.text()).toContain('Next')

    wrapper.unmount()
  })
})
