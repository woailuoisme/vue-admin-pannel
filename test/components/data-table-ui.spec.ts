import { computed, defineComponent, h, ref, type PropType } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ActionModalHost, defineAction } from '@/components/action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DataTableRoot,
  actionsColumn,
  selectFilter,
  selectionColumn,
  tableTab,
  textColumn,
  useResourceTable,
  type BulkAction,
  type TableColumnDef,
  type TableEmptyStateConfig,
  type TableFilterConfig,
  type TableGridConfig,
  type TableGroupingOption,
  type TableTabConfig,
} from '@/components/table'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { setAppLocale } from '@/locales'
import { m } from '@/paraglide/messages'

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
    setAppLocale('zh-CN')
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

    const fetcherSpy = vi.fn<(params: ListQueryParams) => Promise<PaginatedResponse<DemoRow>>>(async (params) => {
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
    })

    const bulkDeleteSpy = vi.fn<(ids: readonly string[]) => Promise<void>>(async () => {})

    const Host = defineComponent({
      setup() {
        const columns = computed<TableColumnDef<DemoRow>[]>(() => [
          selectionColumn<DemoRow>({
            selectAllLabel: () => m.table_select_all(),
            selectRowLabel: () => m.table_select_row(),
          }),
          textColumn<DemoRow, string>('name', { label: () => m.products_columns_name() }),
          textColumn<DemoRow, number>('amount', {
            label: 'Amount',
            numeric: true,
            summarizers: [{ id: 'sumAmount', type: 'sum', accessor: (r) => r.amount }],
          }),
          textColumn<DemoRow, DemoRow['status']>('status', {
            label: () => m.products_columns_status(),
            format: (val) => (val === 'active' ? m.products_status_active() : m.products_status_draft()),
          }),
        ])

        const list = useResourceTable({
          resource: 'demo-products',
          columns,
          fetcher: fetcherSpy,
        })

        const tabs = computed<TableTabConfig[]>(() => [
          tableTab('all', { label: () => m.products_tabs_all() }),
          tableTab('active', {
            label: () => m.products_tabs_active(),
            filterKey: 'status',
            value: 'active',
          }),
        ])

        const filters = computed<TableFilterConfig[]>(() => [
          selectFilter('status', {
            label: () => m.products_facets_status(),
            options: [
              { label: () => m.products_status_active(), value: 'active' },
              { label: () => m.products_status_draft(), value: 'draft' },
            ],
          }),
        ])

        const bulkActions = computed<BulkAction[]>(() => [
          defineAction<readonly string[]>({
            key: 'delete',
            label: () => m.products_bulk_delete(),
            variant: 'destructive',
            handler: bulkDeleteSpy,
          }),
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
          [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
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
    setAppLocale('en-US')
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
        const columns = computed<TableColumnDef<DemoRow>[]>(() => [
          textColumn<DemoRow, string>('name', { label: 'Name' }),
          textColumn<DemoRow, string>('category', { label: 'Category' }),
          textColumn<DemoRow, number>('amount', {
            label: 'Amount',
            summarizers: [{ id: 'sum', type: 'sum', accessor: (r) => r.amount }],
          }),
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
          [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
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
        const columns = computed<TableColumnDef<DemoRow>[]>(() => [
          selectionColumn<DemoRow>({
            selectAllLabel: () => m.table_select_all(),
            selectRowLabel: () => m.table_select_row(),
          }),
          textColumn<DemoRow, string>('name', { label: () => m.products_columns_name() }),
          textColumn<DemoRow, number>('amount', {
            label: () => m.products_columns_price_cents(),
            numeric: true,
            summarizers: [{ id: 'sumAmount', type: 'sum', accessor: (r) => r.amount }],
          }),
          actionsColumn<DemoRow>({
            label: () => m.products_columns_actions(),
            actions: [
              defineAction<DemoRow>({
                key: 'view',
                label: () => m.actions_view(),
                handler: () => {},
              }),
            ],
          }),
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
          [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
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
    setAppLocale('en-US')
    await flushPromises()
    expect(summaryBar.text()).toContain('Page Summary')
    expect(summaryBar.text()).toContain('3 rows')
    expect(summaryBar.text()).toContain('Price · Sum')
    expect(paginationNav.text()).toContain('Previous')
    expect(paginationNav.text()).toContain('Next')

    wrapper.unmount()
  })

  it('mounts a single scoped ActionModalHost for all CellActions rows and supports modal on BulkAction', async () => {
    const bulkModalSpy = vi.fn<(ids: readonly string[], formValues?: Record<string, unknown>) => Promise<void>>(
      async () => {},
    )

    const BatchNoteModal = defineComponent({
      components: { Button, Input },
      props: {
        onSubmit: { type: Function as PropType<(payload?: unknown) => void>, required: true },
      },
      setup() {
        const note = ref('')
        return { note }
      },
      template: `
        <form class="flex flex-col gap-3" @submit.prevent="onSubmit({ note })">
          <Input v-model="note" />
          <div class="flex justify-end">
            <Button type="submit">确认备注</Button>
          </div>
        </form>
      `,
    })

    const Host = defineComponent({
      components: { DataTableRoot },
      setup() {
        const list = useResourceTable<DemoRow>({
          resource: 'demo-scoped-actions',
          columns: [
            selectionColumn<DemoRow>(),
            textColumn<DemoRow, string>('name', { label: 'Name' }),
            actionsColumn<DemoRow>({
              actions: [
                defineAction<DemoRow>({
                  key: 'ping',
                  label: 'Ping',
                  requiresConfirmation: true,
                  handler: () => {},
                }),
              ],
            }),
          ],
          fetcher: async () => ({
            items: ALL_ROWS,
            meta: { page: 1, pageSize: 10, total: ALL_ROWS.length, totalPages: 1 },
          }),
        })

        const bulkActions: BulkAction[] = [
          defineAction<readonly string[]>({
            key: 'batchNote',
            label: '批量备注',
            modal: {
              title: (ids) => `为 ${ids.length} 条记录添加备注`,
              component: BatchNoteModal,
            },
            handler: (ids, payload) => bulkModalSpy(ids, payload as Record<string, unknown> | undefined),
          }),
        ]

        return { list, bulkActions }
      },
      template: '<DataTableRoot :list="list" :bulk-actions="bulkActions" />',
    })

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [[VueQueryPlugin, { queryClient }]] },
    })

    await flushPromises()

    // 3 rows render 3 CellActions triggers, yet DataTableRoot mounts only ONE ActionModalHost
    expect(wrapper.findAllComponents(ActionModalHost)).toHaveLength(1)

    // Select first row and trigger modal BulkAction
    const checkboxes = wrapper.findAll('[role="checkbox"]')
    expect(checkboxes.length).toBeGreaterThan(1)
    await checkboxes[1]!.trigger('click')
    await flushPromises()

    const bulkBtn = wrapper.findAll('button').find((b) => b.text().includes('批量备注'))
    expect(bulkBtn).toBeTruthy()
    await bulkBtn!.trigger('click')
    await flushPromises()

    const input = document.body.querySelector('form input') as HTMLInputElement
    expect(input).toBeTruthy()
    input.value = '统一处理'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('blur', { bubbles: true }))
    await flushPromises()

    const submitBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('确认备注'),
    ) as HTMLButtonElement
    expect(submitBtn).toBeTruthy()
    submitBtn.click()
    await flushPromises()

    expect(bulkModalSpy).toHaveBeenCalledWith(['r1'], { note: '统一处理' })
    wrapper.unmount()
  })

  it('evaluates static filter/tab getters lazily on locale switch and keeps above-content panel user-toggleable', async () => {
    const staticTabs: TableTabConfig[] = [
      tableTab('all', { label: () => m.products_tabs_all() }),
      tableTab('active', {
        label: () => m.products_status_active(),
        filterKey: 'status',
        value: 'active',
      }),
    ]
    const staticFilters: TableFilterConfig[] = [
      selectFilter('status', {
        label: () => m.products_facets_status(),
        options: [
          { label: () => m.products_status_active(), value: 'active' },
          { label: () => m.products_status_draft(), value: 'draft' },
        ],
      }),
    ]

    const Host = defineComponent({
      components: { DataTableRoot },
      setup() {
        const list = useResourceTable<DemoRow>({
          resource: 'demo-lazy-filters',
          initialFilters: { status: 'active' },
          columns: [textColumn<DemoRow, string>('name', { label: 'Name' })],
          data: ALL_ROWS,
        })
        return { list, staticTabs, staticFilters }
      },
      template:
        '<DataTableRoot :list="list" :tabs="staticTabs" :filters="staticFilters" filters-layout="above-content" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain(m.products_facets_status())
    expect(wrapper.text()).toContain(m.products_status_active())

    // Collapse the above-content filter panel while status='active' chip is active
    const toggleBtn = wrapper.findAll('button').find((b) => b.text().includes(m.table_filter()))
    expect(toggleBtn).toBeTruthy()
    expect(toggleBtn!.attributes('aria-expanded')).toBe('true')
    await toggleBtn!.trigger('click')
    await flushPromises()
    expect(toggleBtn!.attributes('aria-expanded')).toBe('false')

    // Expand again and switch locale on static (non-computed) filter/tab definitions
    await toggleBtn!.trigger('click')
    setAppLocale('en-US')
    await flushPromises()

    expect(wrapper.text()).toContain(m.products_tabs_all())
    expect(wrapper.text()).toContain(m.products_facets_status())
    expect(wrapper.text()).toContain(m.products_status_draft())
    wrapper.unmount()
  })

  it('supports floating BulkBar Esc clear, Saved Views persistence, and filtered vs true EmptyState split', async () => {
    const emptyCreateSpy = vi.fn<() => void>()
    const localRows = ref<DemoRow[]>([...ALL_ROWS])
    const bulkSpy = vi.fn<(ids: readonly string[]) => Promise<void>>(async () => {})

    const Host = defineComponent({
      components: { DataTableRoot },
      setup() {
        const list = useResourceTable<DemoRow>({
          resource: 'demo-ux-views',
          columns: [
            selectionColumn<DemoRow>(),
            textColumn<DemoRow, string>('name', { label: 'Name' }),
            textColumn<DemoRow, string>('status', { label: 'Status' }),
          ],
          data: localRows,
          searchFields: ['name'],
        })
        const filters: TableFilterConfig[] = [
          selectFilter('status', {
            label: 'Status',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'Draft', value: 'draft' },
            ],
          }),
        ]
        const bulkActions: BulkAction[] = [
          defineAction<readonly string[]>({ key: 'archive', label: 'Archive', handler: bulkSpy }),
        ]
        const emptyState: TableEmptyStateConfig = {
          heading: 'Business Empty Title',
          description: 'Business Empty Desc',
          actions: [{ key: 'new', label: 'Create Item', onClick: emptyCreateSpy }],
        }
        return { list, filters, bulkActions, emptyState }
      },
      template:
        '<DataTableRoot :list="list" :filters="filters" :bulk-actions="bulkActions" :empty-state="emptyState" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    // 1. Floating BulkBar renders and clears on Escape key (ignored when dialog exists)
    const firstCheck = wrapper.findAll('tbody [role="checkbox"]')[0]!
    await firstCheck.trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-slot="data-table-bulk-bar"]').exists()).toBe(true)

    const mockDialog = document.createElement('div')
    mockDialog.setAttribute('role', 'dialog')
    document.body.appendChild(mockDialog)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(wrapper.vm.list.selectedIds.value).toHaveLength(1)
    mockDialog.remove()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(wrapper.vm.list.selectedIds.value).toHaveLength(0)

    // 2. Saved Views save/apply/delete & localStorage persistence
    wrapper.vm.list.setSearch('Aura')
    await flushPromises()
    const saved = wrapper.vm.list.saveCurrentView('Aura Search')
    expect(saved?.name).toBe('Aura Search')
    expect(wrapper.vm.list.savedViews.value).toHaveLength(1)

    wrapper.vm.list.resetFilters()
    await flushPromises()
    expect(wrapper.vm.list.search.value).toBe('')

    expect(wrapper.vm.list.applySavedView(saved!.id)).toBe(true)
    await flushPromises()
    expect(wrapper.vm.list.search.value).toBe('Aura')

    // 3. EmptyState split: active search shows filtered empty + reset button instead of business CTA
    wrapper.vm.list.setSearch('NoSuchItem999')
    await flushPromises()
    expect(wrapper.text()).toContain(m.table_filtered_empty_title())
    expect(wrapper.text()).not.toContain('Business Empty Title')
    expect(wrapper.text()).not.toContain('Create Item')

    const resetBtn = wrapper.findAll('button').find((b) => b.text().includes(m.table_reset_filters()))
    expect(resetBtn).toBeTruthy()
    await resetBtn!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Aura Keyboard')

    // 4. True business empty shows customEmpty CTA
    localRows.value = []
    await flushPromises()
    expect(wrapper.text()).toContain('Business Empty Title')
    expect(wrapper.text()).toContain('Create Item')

    wrapper.vm.list.deleteSavedView(saved!.id)
    expect(wrapper.vm.list.savedViews.value).toHaveLength(0)
    wrapper.unmount()
  })

  it('distinguishes initialFilters from user filters, normalizes SavedViews case-insensitively, and guards hotkeys behind open overlays', async () => {
    const emptyRows = ref<DemoRow[]>([])
    const InitialHost = defineComponent({
      components: { DataTableRoot },
      setup() {
        const list = useResourceTable<DemoRow>({
          resource: 'orders-initial-filters',
          columns: [textColumn<DemoRow, string>('name', { label: 'Name' })],
          data: emptyRows,
          initialFilters: { status: 'active' },
          syncUrl: false,
        })
        const emptyState: TableEmptyStateConfig = {
          heading: 'No Matching Business Records',
          description: 'Nothing yet',
        }
        return { list, emptyState }
      },
      template: '<DataTableRoot :list="list" :empty-state="emptyState" />',
    })

    const initialWrapper = mount(InitialHost, {
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()
    expect(initialWrapper.vm.list.hasUserFilters.value).toBe(false)
    expect(initialWrapper.text()).toContain('No Matching Business Records')
    expect(initialWrapper.text()).not.toContain(m.table_filtered_empty_title())

    initialWrapper.vm.list.setSearch('extra')
    await flushPromises()
    expect(initialWrapper.vm.list.hasUserFilters.value).toBe(true)
    expect(initialWrapper.text()).toContain(m.table_filtered_empty_title())
    initialWrapper.unmount()

    // SavedViews key-order equality & case-insensitive upsert + open popover guard
    const seededRows = ref<DemoRow[]>([
      { id: '1', name: 'Keyboard', category: 'peripherals', amount: 120, status: 'active' },
    ])
    const GuardHost = defineComponent({
      components: { DataTableRoot },
      setup() {
        const list = useResourceTable<DemoRow>({
          resource: 'saved-views-guard-test',
          columns: [selectionColumn<DemoRow>(), textColumn<DemoRow, string>('name', { label: 'Name' })],
          data: seededRows,
          syncUrl: false,
        })
        const bulkActions: BulkAction[] = [
          defineAction<readonly string[]>({
            key: 'archive',
            label: 'Archive',
            handler: vi.fn<() => Promise<void>>(),
          }),
        ]
        return { list, bulkActions }
      },
      template: '<DataTableRoot :list="list" :bulk-actions="bulkActions" />',
    })

    const guardWrapper = mount(GuardHost, {
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    guardWrapper.vm.list.applyFilters({ status: 'active', category: 'peripherals' })
    const v1 = guardWrapper.vm.list.saveCurrentView('vip view')
    expect(v1).toBeTruthy()
    guardWrapper.vm.list.applyFilters({ category: 'peripherals', status: 'active' })
    await flushPromises()
    const v2 = guardWrapper.vm.list.saveCurrentView('VIP View')
    expect(v2?.id).toBe(v1?.id)
    expect(guardWrapper.vm.list.savedViews.value).toHaveLength(1)

    await guardWrapper.find('tbody [role="checkbox"]').trigger('click')
    await flushPromises()
    const bulkRegion = guardWrapper.find('[data-slot="data-table-bulk-bar"] [role="region"]')
    expect(bulkRegion.classes()).toContain('mr-14')
    expect(bulkRegion.classes()).toContain('md:mr-0')

    const mockMenu = document.createElement('div')
    mockMenu.setAttribute('role', 'menu')
    document.body.appendChild(mockMenu)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(document.activeElement?.tagName).not.toBe('INPUT')
    expect(guardWrapper.vm.list.selectedIds.value).toHaveLength(1)

    mockMenu.remove()
    guardWrapper.unmount()
  })

  it('keeps trailing space in DataTableToolbar search input across URL sync and reacts to recordUrl/onRowClick changes after mount', async () => {
    vi.useFakeTimers()
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/reactive-rows', component: { template: '<div />' } },
        { path: '/reactive-rows/:id', component: { template: '<div />' } },
      ],
    })
    await router.push('/reactive-rows')
    await router.isReady()

    const rowClickHandler = ref<((row: DemoRow) => void) | undefined>(undefined)
    const recordUrlGetter = ref<((row: DemoRow) => string | undefined) | undefined>(undefined)

    const Host = defineComponent({
      components: { DataTableRoot },
      setup() {
        const list = useResourceTable<DemoRow>({
          resource: 'reactive-row-url',
          columns: [textColumn<DemoRow, string>('name', { label: 'Name' })],
          fetcher: async (params) => {
            const q = (params.search ?? '').toLowerCase()
            const filtered = ALL_ROWS.filter((r) => !q || r.name.toLowerCase().includes(q))
            return {
              items: filtered,
              meta: { page: 1, pageSize: 10, total: filtered.length, totalPages: 1 },
            }
          },
          syncUrl: true,
        })
        return { list, rowClickHandler, recordUrlGetter }
      },
      template: '<DataTableRoot :list="list" :on-row-click="rowClickHandler" :record-url="recordUrlGetter" />',
    })

    const wrapper = mount(Host, {
      global: {
        plugins: [
          [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
          router,
        ],
      },
    })
    await flushPromises()

    try {
      // 1. Trailing whitespace in DataTableToolbar search stays intact after debounce + URL sync
      const searchInput = wrapper.find(`input[placeholder="${m.table_search_placeholder()}"]`)
      expect(searchInput.exists()).toBe(true)
      await searchInput.setValue('Aura ')
      vi.advanceTimersByTime(260)
      await flushPromises()

      expect((searchInput.element as HTMLInputElement).value).toBe('Aura ')
      expect(router.currentRoute.value.query.search).toBe('Aura')

      // 2. Initially neither onRowClick nor recordUrl is set -> rows are not clickable
      const firstRow = () => wrapper.findAll('tbody tr')[0]!
      expect(firstRow().classes()).not.toContain('cursor-pointer')

      // 3. Dynamically assign onRowClick after mount -> rows become clickable and invoke handler
      const clickSpy = vi.fn<(row: DemoRow) => void>()
      rowClickHandler.value = clickSpy
      await flushPromises()
      expect(firstRow().classes()).toContain('cursor-pointer')
      await firstRow().trigger('click')
      expect(clickSpy).toHaveBeenCalledTimes(1)

      // 4. Switch from onRowClick to recordUrl after mount -> clicking navigates
      rowClickHandler.value = undefined
      recordUrlGetter.value = (row) => `/reactive-rows/${row.id}`
      await flushPromises()
      expect(firstRow().classes()).toContain('cursor-pointer')
      await firstRow().trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/reactive-rows/r1')

      // 5. Clear recordUrl -> cursor-pointer removed
      recordUrlGetter.value = undefined
      await flushPromises()
      expect(firstRow().classes()).not.toContain('cursor-pointer')
    } finally {
      vi.useRealTimers()
      wrapper.unmount()
    }
  })
})
