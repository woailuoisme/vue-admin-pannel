import { computed, defineComponent, h, shallowRef } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import type { ColumnDef } from '@tanstack/vue-table'
import { Pencil, Star, Trash2 } from '@lucide/vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { notify } from '@/components/notification'
import {
  actionsColumn,
  booleanColumn,
  checkboxColumn,
  colorColumn,
  customColumn,
  DataTableRoot,
  dateTimeColumn,
  iconColumn,
  imageColumn,
  indexColumn,
  linkColumn,
  moneyColumn,
  numberColumn,
  progressColumn,
  ratingColumn,
  selectColumn,
  selectionColumn,
  sparklineColumn,
  statusColumn,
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

const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

describe('Filament 5 All Column Builders, Industrial UX & Filter Layouts', () => {
  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
    vi.restoreAllMocks()
    if (originalClipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor)
    } else {
      Reflect.deleteProperty(navigator, 'clipboard')
    }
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
    wrapper.unmount()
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
    const radios = wrapper.findAll('[aria-label="Hierarchy"] button')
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
    wrapper.unmount()
  })

  it('renders statusColumn, booleanColumn, linkColumn, numberColumn, ratingColumn, and sparklineColumn', async () => {
    interface ExtendedRow {
      id: string
      state: 'online' | 'offline'
      verified: boolean
      website: string
      email: string
      phone: string
      growthRate: number
      quantity: number
      score: number
      reviews: number
      trend: number[]
    }

    const rows: ExtendedRow[] = [
      {
        id: 'e1',
        state: 'online',
        verified: true,
        website: 'https://example.com/docs/',
        email: 'ops@example.com',
        phone: '+86-13800000000',
        growthRate: 12.5,
        quantity: 20,
        score: 4.3,
        reviews: 128,
        trend: [100, 125],
      },
      {
        id: 'e2',
        state: 'offline',
        verified: false,
        website: 'sub.example.org',
        email: 'support@example.org',
        phone: '010-88886666',
        growthRate: -4.2,
        quantity: 30,
        score: 2,
        reviews: 5,
        trend: [200, 150],
      },
    ]

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/extended', component: { template: '<div />' } }],
    })
    await router.push('/extended')
    await router.isReady()

    const Host = defineComponent({
      setup() {
        // eslint-disable-next-line typescript/no-explicit-any
        const columns = computed<ColumnDef<AdminTableFeatures, ExtendedRow, any>[]>(() => [
          statusColumn<ExtendedRow, ExtendedRow['state']>({
            accessorKey: 'state',
            header: 'State',
            options: {
              online: { label: 'OnlineNow', variant: 'outline', dot: 'success' },
              offline: { label: 'OfflineNow', variant: 'destructive', dot: 'danger' },
            },
          }),
          booleanColumn<ExtendedRow, boolean>({
            id: 'verifiedBadge',
            accessorKey: 'verified',
            header: 'VerifiedBadge',
            trueLabel: 'VerifiedYes',
            falseLabel: 'VerifiedNo',
          }),
          booleanColumn<ExtendedRow, boolean>({
            id: 'verifiedIcon',
            accessorKey: 'verified',
            header: 'VerifiedIcon',
            variant: 'icon',
            trueLabel: 'IconYes',
            falseLabel: 'IconNo',
          }),
          booleanColumn<ExtendedRow, boolean>({
            id: 'verifiedText',
            accessorKey: 'verified',
            header: 'VerifiedText',
            variant: 'text',
            trueLabel: 'TextYes',
            falseLabel: 'TextNo',
          }),
          linkColumn<ExtendedRow, string>({
            accessorKey: 'website',
            header: 'Website',
            stripProtocol: true,
          }),
          linkColumn<ExtendedRow, string>({
            accessorKey: 'email',
            header: 'Email',
            kind: 'email',
          }),
          linkColumn<ExtendedRow, string>({
            accessorKey: 'phone',
            header: 'Phone',
            kind: 'phone',
          }),
          numberColumn<ExtendedRow, number>({
            accessorKey: 'growthRate',
            header: 'Growth',
            decimals: 1,
            suffix: '%',
            delta: true,
          }),
          numberColumn<ExtendedRow, number>({
            accessorKey: 'quantity',
            header: 'Qty',
            summary: ['sum'],
          }),
          ratingColumn<ExtendedRow, number>({
            accessorKey: 'score',
            header: 'Score',
            reviewCount: (r) => r.reviews,
          }),
          sparklineColumn<ExtendedRow, number[]>({
            accessorKey: 'trend',
            header: 'Trend',
          }),
        ])

        const list = useResourceTable({
          resource: 'extended-cols',
          columns,
          data: rows,
        })

        return { list }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [i18n, router] },
    })
    await flushPromises()

    // statusColumn & booleanColumn modes
    expect(wrapper.text()).toContain('OnlineNow')
    expect(wrapper.text()).toContain('OfflineNow')
    expect(wrapper.text()).toContain('VerifiedYes')
    expect(wrapper.text()).toContain('VerifiedNo')
    expect(wrapper.text()).toContain('TextYes')
    expect(wrapper.text()).toContain('TextNo')
    expect(wrapper.html()).toContain('bg-chart-2')
    expect(wrapper.html()).toContain('bg-destructive')

    // linkColumn formats href & strips protocol
    const websiteLink = wrapper.find('a[href="https://example.com/docs/"]')
    expect(websiteLink.exists()).toBe(true)
    expect(websiteLink.text()).toBe('example.com/docs')
    expect(websiteLink.attributes('target')).toBe('_blank')
    expect(wrapper.find('a[href="https://sub.example.org"]').exists()).toBe(true)
    expect(wrapper.find('a[href="mailto:ops@example.com"]').exists()).toBe(true)
    expect(wrapper.find('a[href="tel:+86-13800000000"]').exists()).toBe(true)

    // numberColumn delta formatting & summary footer
    expect(wrapper.text()).toContain('+12.5%')
    expect(wrapper.text()).toContain('-4.2%')
    expect(wrapper.text()).toContain('50')

    // ratingColumn score & reviewCount
    expect(wrapper.text()).toContain('4.3')
    expect(wrapper.text()).toContain('(128)')
    expect(wrapper.text()).toContain('2.0')
    expect(wrapper.text()).toContain('(5)')

    // sparklineColumn SVG, latest values, and +25.0% / -25.0%
    const svgs = wrapper.findAll('tbody svg polyline')
    expect(svgs.length).toBe(2)
    expect(wrapper.text()).toContain('+25.0%')
    expect(wrapper.text()).toContain('-25.0%')
    wrapper.unmount()
  })

  it('shows 1.5s Check feedback in CellCopyButton and shared error toast on failed editable cell mutations', async () => {
    vi.useFakeTimers()

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/ux', component: { template: '<div />' } }],
    })
    await router.push('/ux')
    await router.isReady()

    const writeTextSpy = vi.fn<(text: string) => Promise<void>>(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    })

    const errorSpy = vi.spyOn(notify, 'error').mockImplementation(() => '')
    const failingUpdate = vi.fn<(row: ShowcaseRow, next: boolean) => Promise<void>>(async () => {
      throw new Error('Server rejected update')
    })
    const failingTextUpdate = vi.fn<(row: ShowcaseRow, next: string) => Promise<void>>(async () => {
      throw new Error('Save failed')
    })

    const Host = defineComponent({
      setup() {
        // eslint-disable-next-line typescript/no-explicit-any
        const columns = computed<ColumnDef<AdminTableFeatures, ShowcaseRow, any>[]>(() => [
          textColumn<ShowcaseRow, string>({
            accessorKey: 'sku',
            header: 'SKU',
            copyable: true,
          }),
          toggleColumn<ShowcaseRow, boolean>({
            accessorKey: 'active',
            header: 'Active',
            onUpdate: failingUpdate,
          }),
          textInputColumn<ShowcaseRow, number>({
            accessorKey: 'sortOrder',
            header: 'Order',
            onUpdate: failingTextUpdate,
          }),
        ])

        const list = useResourceTable({
          resource: 'ux-cols',
          columns,
          data: SAMPLE_ROWS,
        })

        return { list }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [i18n, router] },
    })
    await flushPromises()

    // Copy button enters copied state for 1500ms then resets
    const copyBtn = wrapper.find('button[aria-label*="SKU-001"]')
    expect(copyBtn.attributes('title')).toBe('点击复制')
    await copyBtn.trigger('click')
    await flushPromises()
    expect(copyBtn.attributes('title')).toBe('已复制到剪贴板')

    vi.advanceTimersByTime(1500)
    await flushPromises()
    expect(copyBtn.attributes('title')).toBe('点击复制')

    // Failed toggle mutation shows toast via shared runCellMutation
    await wrapper.find('[role="switch"]').trigger('click')
    await flushPromises()
    expect(errorSpy).toHaveBeenCalledWith('Server rejected update')

    // Failed textInput mutation shows toast and keeps editor open on error
    await wrapper.find('button[aria-label*="Order"]').trigger('click')
    await flushPromises()
    const input = wrapper.find('tbody input')
    await input.setValue('99')
    await input.trigger('keydown.enter')
    await flushPromises()
    expect(errorSpy).toHaveBeenCalledWith('Save failed')
    expect(wrapper.find('tbody input').exists()).toBe(true)
    wrapper.unmount()
  })

  it('renders single & multi imageColumn with matching shapes, aspects, error fallback, and Lightbox preview', async () => {
    interface MediaRow {
      id: string
      banner: string
      gallery: Array<string | { url?: string; src?: string; alt?: string }>
      staticThumb: string
      brokenThumb: string
    }

    const mediaRows: MediaRow[] = [
      {
        id: 'm1',
        banner: 'https://example.com/banner.png',
        gallery: [
          { src: 'https://example.com/g1.png', alt: 'Front view' },
          { url: 'https://example.com/g2.png', alt: 'Side view' },
          'https://example.com/g3.png',
        ],
        staticThumb: 'https://example.com/static.png',
        brokenThumb: 'https://example.com/missing.png',
      },
    ]

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/media', component: { template: '<div />' } }],
    })
    await router.push('/media')
    await router.isReady()

    const rowClickSpy = vi.fn<(row: MediaRow) => void>()

    const Host = defineComponent({
      setup() {
        // eslint-disable-next-line typescript/no-explicit-any
        const columns = computed<ColumnDef<AdminTableFeatures, MediaRow, any>[]>(() => [
          imageColumn<MediaRow, string>({
            accessorKey: 'banner',
            header: 'Banner',
            shape: 'rounded',
            aspect: 'video',
            thumbSize: 'lg',
            alt: 'Main Banner',
          }),
          imageColumn<MediaRow, MediaRow['gallery']>({
            accessorKey: 'gallery',
            header: 'ProductGallery',
            layout: 'strip',
            shape: 'rounded',
            limit: 1,
          }),
          imageColumn<MediaRow, string>({
            accessorKey: 'staticThumb',
            header: 'StaticThumb',
            preview: false,
            circular: true,
          }),
          imageColumn<MediaRow, string>({
            accessorKey: 'brokenThumb',
            header: 'BrokenThumb',
            fallback: 'NF',
          }),
        ])

        const list = useResourceTable({
          resource: 'media-cols',
          columns,
          data: mediaRows,
        })

        return { list, rowClickSpy }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" :on-row-click="rowClickSpy" />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [i18n, router] },
    })
    await flushPromises()

    // Video banner renders button with aspect-video + rounded-md + h-10
    const bannerBtn = wrapper.find('button[aria-label="Main Banner"]')
    expect(bannerBtn.exists()).toBe(true)
    expect(bannerBtn.classes()).toContain('aspect-video')
    expect(bannerBtn.classes()).toContain('rounded-md')
    expect(bannerBtn.classes()).toContain('h-10')

    // Gallery strip renders +2 badge matching rounded-md (not rounded-full)
    const moreBtn = wrapper.find('button[aria-label="查看其余 2 张图片"]')
    expect(moreBtn.exists()).toBe(true)
    expect(moreBtn.text()).toBe('+2')
    expect(moreBtn.classes()).toContain('rounded-md')
    expect(moreBtn.classes()).not.toContain('rounded-full')

    // Static preview:false does not render a button
    expect(wrapper.find('img[src="https://example.com/static.png"]').exists()).toBe(true)
    expect(wrapper.findAll('tbody button img[src="https://example.com/static.png"]')).toHaveLength(
      0,
    )

    // Broken image transitions cleanly to fallback text on error event
    const brokenImg = wrapper.find('img[src="https://example.com/missing.png"]')
    expect(brokenImg.exists()).toBe(true)
    await brokenImg.trigger('error')
    await flushPromises()
    expect(wrapper.find('img[src="https://example.com/missing.png"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('NF')

    // Clicking gallery thumbnail opens Lightbox Dialog & stops rowClick propagation
    const firstGalleryBtn = wrapper.find('button[aria-label="预览第 1 张图片（共 3 张）"]')
    await firstGalleryBtn.trigger('click')
    await flushPromises()

    expect(rowClickSpy).not.toHaveBeenCalled()
    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog!.textContent).toContain('Front view')
    expect(dialog!.textContent).toContain('1 / 3')

    // Next image button cycles to 2 / 3 (Side view)
    const nextBtn = dialog!.querySelector('button[aria-label="下一张"]') as HTMLButtonElement | null
    expect(nextBtn).not.toBeNull()
    nextBtn!.click()
    await flushPromises()
    expect(dialog!.textContent).toContain('Side view')
    expect(dialog!.textContent).toContain('2 / 3')

    // Original link matches active image url
    const originalLink = dialog!.querySelector('a[target="_blank"]') as HTMLAnchorElement | null
    expect(originalLink?.getAttribute('href')).toBe('https://example.com/g2.png')

    // ArrowLeft keyboard switches back to 1 / 3
    dialog!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    await flushPromises()
    expect(dialog!.textContent).toContain('1 / 3')

    wrapper.unmount()
  })
})
