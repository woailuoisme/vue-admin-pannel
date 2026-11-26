import { computed, defineComponent, h, shallowRef } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import type { ColumnDef } from '@tanstack/vue-table'
import { Pencil, Star, Trash2 } from '@lucide/vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  actionsColumn,
  checkboxColumn,
  colorColumn,
  customColumn,
  DataTableRoot,
  dateTimeColumn,
  iconColumn,
  imageColumn,
  indexColumn,
  moneyColumn,
  progressColumn,
  selectColumn,
  selectionColumn,
  textColumn,
  textInputColumn,
  toggleColumn,
  useResourceTable,
  type AdminTableFeatures,
  type FiltersLayout,
  type TableFilterConfig,
} from '@/components/table'
import { Input } from '@/components/ui/input'
import { i18n } from '@/locales'

interface ShowcaseRow {
  id: string
  name: string
  sku: string
  tags: string[]
  coverUrl: string
  galleryUrls: string[]
  hexColor: string
  featured: boolean
  active: boolean
  sortOrder: number
  priceCents: number
  stock: number
  updatedAt: string
  status: 'active' | 'draft' | 'archived'
  parentId: string | null
  note: string | null
}

const SAMPLE_ROWS: ShowcaseRow[] = [
  {
    id: 's1',
    name: 'Very Long Mechanical Keyboard Product Title That Exceeds Limit',
    sku: 'SKU-001',
    tags: ['Wireless', 'HotSwap', 'RGB', 'PBT'],
    coverUrl: 'https://example.com/a.png',
    galleryUrls: [
      'https://example.com/1.png',
      'https://example.com/2.png',
      'https://example.com/3.png',
      'https://example.com/4.png',
    ],
    hexColor: '#2563eb',
    featured: true,
    active: true,
    sortOrder: 10,
    priceCents: 29900,
    stock: 8,
    updatedAt: new Date(Date.now() - 180_000).toISOString(),
    status: 'active',
    parentId: null,
    note: null,
  },
]

describe('Filament 5 All Column Builders, Industrial UX & Filter Layouts', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('renders all 10 column builders, editable inputs with validation, copyable button, and grouped ActionGroup', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/showcase', component: { template: '<div />' } }],
    })
    await router.push('/showcase')
    await router.isReady()

    const writeTextSpy = vi.fn<(text: string) => Promise<void>>(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    })

    const toggleSpy = vi.fn<(row: ShowcaseRow, next: boolean) => Promise<void>>(async () => {})
    const checkboxSpy = vi.fn<(row: ShowcaseRow, next: boolean) => Promise<void>>(async () => {})
    const textInputSpy = vi.fn<(row: ShowcaseRow, next: string) => Promise<void>>(async () => {})
    const selectSpy = vi.fn<(row: ShowcaseRow, next: string) => Promise<void>>(async () => {})
    const editSpy = vi.fn<(row: ShowcaseRow) => void>()
    const deleteSpy = vi.fn<(row: ShowcaseRow) => void>()

    const Host = defineComponent({
      setup() {
        // eslint-disable-next-line typescript/no-explicit-any
        const columns = computed<ColumnDef<AdminTableFeatures, ShowcaseRow, any>[]>(() => [
          selectionColumn(
            () => 'Select all',
            () => 'Select row',
          ),
          indexColumn(),
          textColumn<ShowcaseRow, string>({
            accessorKey: 'name',
            header: 'Name',
            limit: 12,
            leading: { fallback: 'KB', circular: false },
            copyable: { format: (r) => r.sku, mode: 'hover' },
            description: (r) => r.sku,
          }),
          textColumn<ShowcaseRow, string[]>({
            accessorKey: 'tags',
            header: 'Tags',
            limitList: 2,
          }),
          moneyColumn<ShowcaseRow, number>({
            accessorKey: 'priceCents',
            header: 'Price',
            headerTooltip: 'Unit price info',
            summary: ['sum'],
          }),
          progressColumn<ShowcaseRow, number>({
            accessorKey: 'stock',
            header: 'StockLevel',
            max: 100,
            lowThreshold: 10,
          }),
          dateTimeColumn<ShowcaseRow, string>({
            accessorKey: 'updatedAt',
            header: 'Updated',
            since: true,
          }),
          iconColumn<ShowcaseRow, boolean>({
            accessorKey: 'featured',
            header: 'Featured',
            boolean: true,
            resolveIcon: (v) => (v ? Star : undefined),
          }),
          imageColumn<ShowcaseRow, string>({
            accessorKey: 'coverUrl',
            header: 'Cover',
            circular: true,
            alt: (r) => r.name,
            fallback: 'KB',
          }),
          imageColumn<ShowcaseRow, string[]>({
            id: 'gallery',
            accessorKey: 'galleryUrls',
            header: 'Gallery',
            limit: 2,
          }),
          colorColumn<ShowcaseRow, string>({
            accessorKey: 'hexColor',
            header: 'Color',
            copyable: true,
          }),
          selectColumn<ShowcaseRow, ShowcaseRow['status']>({
            accessorKey: 'status',
            header: 'Status',
            statusDot: 'success',
            badgeVariant: () => 'default',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'Draft', value: 'draft' },
            ],
            onUpdate: selectSpy,
          }),
          toggleColumn<ShowcaseRow, boolean>({
            accessorKey: 'active',
            header: 'Active',
            onUpdate: toggleSpy,
          }),
          textInputColumn<ShowcaseRow, number>({
            accessorKey: 'sortOrder',
            header: 'Order',
            type: 'number',
            validate: (v) => (/^\d+$/.test(v) ? null : 'Must be integer'),
            onUpdate: textInputSpy,
          }),
          checkboxColumn<ShowcaseRow, boolean>({
            id: 'featuredCheck',
            accessorKey: 'featured',
            header: 'Check',
            onUpdate: checkboxSpy,
          }),
          customColumn<ShowcaseRow, string | null>({
            accessorKey: 'note',
            header: 'CustomNote',
            cell: ({ getValue }) => h('span', { class: 'italic' }, getValue() ?? 'EmptyNote'),
          }),
          actionsColumn<ShowcaseRow>({
            header: 'Actions',
            actions: [
              { key: 'edit', label: 'Edit', icon: Pencil, onClick: editSpy },
              {
                key: 'delete',
                label: 'Delete',
                icon: Trash2,
                grouped: true,
                variant: 'destructive',
                onClick: deleteSpy,
              },
            ],
          }),
        ])

        const list = useResourceTable({
          resource: 'showcase-cols',
          columns,
          data: SAMPLE_ROWS,
        })

        return { list }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" />',
    })

    const wrapper = mount(Host, {
      global: {
        plugins: [i18n, router],
      },
    })

    await flushPromises()
    const html = wrapper.html()

    // Truncated text + leading + limitList tags + moneyColumn + progress + relative time + color + Gallery +2
    expect(wrapper.text()).toContain('Very Long Me…')
    expect(wrapper.text()).toContain('SKU-001')
    expect(wrapper.text()).toContain('Wireless')
    expect(wrapper.text()).toContain('299.00')
    expect(wrapper.text()).toContain('8 / 100')
    expect(wrapper.text()).toContain('#2563eb')
    expect(wrapper.text()).toContain('+2')
    expect(wrapper.text()).toContain('EmptyNote')
    expect(html).toContain('background-color: rgb(37, 99, 235)')
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(true)
    expect(wrapper.findAll('thead [role="separator"]').length).toBeGreaterThan(0)
    expect(wrapper.findAll('thead button[aria-label="列操作菜单"]').length).toBeGreaterThan(0)

    // Copy button writes SKU to clipboard
    const copyBtns = wrapper.findAll('button[aria-label*="SKU-001"]')
    expect(copyBtns.length).toBeGreaterThan(0)
    await copyBtns[0]!.trigger('click')
    expect(writeTextSpy).toHaveBeenCalledWith('SKU-001')

    // Toggle Switch mutates
    const switchBtn = wrapper.find('[role="switch"]')
    await switchBtn.trigger('click')
    await flushPromises()
    expect(toggleSpy).toHaveBeenCalledWith(SAMPLE_ROWS[0], false)

    // Checkbox column mutates
    const bodyCheckboxes = wrapper.findAll('tbody [role="checkbox"]')
    expect(bodyCheckboxes.length).toBe(2) // selection checkbox + checkboxColumn
    await bodyCheckboxes[1]!.trigger('click')
    await flushPromises()
    expect(checkboxSpy).toHaveBeenCalledWith(SAMPLE_ROWS[0], false)

    // TextInputColumn defaults to Click-to-Edit: resting state has button, no <input> until clicked
    expect(wrapper.find('input[type="number"]').exists()).toBe(false)
    const editOrderBtn = wrapper.find('button[aria-label*="Order"]')
    expect(editOrderBtn.exists()).toBe(true)
    await editOrderBtn.trigger('click')
    await flushPromises()

    const orderInput = wrapper.find('input[type="number"]')
    expect(orderInput.exists()).toBe(true)
    await orderInput.setValue('-5')
    await orderInput.trigger('blur')
    await flushPromises()
    expect(wrapper.text()).toContain('Must be integer')
    expect(textInputSpy).not.toHaveBeenCalled()

    await orderInput.setValue('42')
    await orderInput.trigger('keydown.enter')
    await flushPromises()
    expect(textInputSpy).toHaveBeenCalledWith(SAMPLE_ROWS[0], '42')

    // Inline Edit button + grouped More Actions trigger exist
    const editBtn = wrapper.find('button[aria-label="Edit"]')
    await editBtn.trigger('click')
    expect(editSpy).toHaveBeenCalledWith(SAMPLE_ROWS[0])
    expect(wrapper.find('button[aria-label="更多操作"]').exists()).toBe(true)
  })

  it('supports TernaryFilter, CustomFilter, QueryBuilder AND groups, and above-content / collapsible / modal FiltersLayout', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/filters', component: { template: '<div />' } }],
    })
    await router.push('/filters')
    await router.isReady()

    const layoutMode = shallowRef<FiltersLayout>('above-content')

    const Host = defineComponent({
      setup() {
        // eslint-disable-next-line typescript/no-explicit-any
        const columns = computed<ColumnDef<AdminTableFeatures, ShowcaseRow, any>[]>(() => [
          textColumn<ShowcaseRow, string>({ accessorKey: 'name', header: 'Name' }),
        ])

        const list = useResourceTable({
          resource: 'showcase-filters',
          columns,
          data: SAMPLE_ROWS,
          defaultDeferFilters: false,
        })

        const filters: TableFilterConfig[] = [
          {
            kind: 'ternary',
            key: 'active',
            label: 'ActiveFlag',
            mode: 'boolean',
          },
          {
            kind: 'ternary',
            key: 'parentId',
            label: 'Hierarchy',
            mode: 'nullable',
          },
          {
            kind: 'custom',
            key: 'sku',
            label: 'CustomSKU',
            formatChipValue: (v) => `SKU~${String(v)}`,
            render: ({ value, setValue }) =>
              h(Input, {
                modelValue: typeof value === 'string' ? value : '',
                placeholder: 'Custom SKU filter',
                'onUpdate:modelValue': (val: string | number) => setValue(String(val) || undefined),
              }),
          },
          {
            kind: 'query-builder',
            key: 'qb',
            label: 'Builder',
            constraints: [
              { field: 'sortOrder', label: 'Order', type: 'number' },
              { field: 'name', label: 'Name', type: 'text' },
            ],
          },
        ]

        return { list, filters, layoutMode }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" :filters="filters" :filters-layout="layoutMode" />',
    })

    const wrapper = mount(Host, {
      global: {
        plugins: [i18n, router],
      },
    })

    await flushPromises()
    // Above-content renders filters inline immediately
    expect(wrapper.text()).toContain('ActiveFlag')
    expect(wrapper.text()).toContain('Hierarchy')
    expect(wrapper.text()).toContain('CustomSKU')

    // Click Ternary nullable "未设置" -> filters parentId=isNull:true and renders active chip
    const radios = wrapper.findAll('[role="radiogroup"] button')
    const blankBtn = radios.find((b) => b.text() === '未设置')
    expect(blankBtn).toBeDefined()
    await blankBtn!.trigger('click')
    await flushPromises()
    expect(wrapper.vm.list.filters.value.parentId).toBe('isNull:true')
    expect(wrapper.text()).toContain('Hierarchy: 未设置')

    // QueryBuilder multiple rules on sortOrder -> emits FilterAndGroup and renders 2 chips
    wrapper.vm.list.setFilter('sortOrder', { and: ['>=5', '<=20'] })
    await flushPromises()
    expect(wrapper.text()).toContain('Order: >= 5')
    expect(wrapper.text()).toContain('Order: <= 20')

    // Remove one rule from FilterAndGroup keeps sibling rule
    wrapper.vm.list.removeFilterValue('sortOrder', '>=5')
    await flushPromises()
    expect(wrapper.vm.list.filters.value.sortOrder).toBe('<=20')

    // Switch layout to above-content-collapsible & modal renders cleanly without error
    layoutMode.value = 'above-content-collapsible'
    await flushPromises()
    expect(wrapper.text()).toContain('展开筛选条件')

    layoutMode.value = 'modal'
    await flushPromises()
    expect(wrapper.text()).toContain('筛选')
  })
})
