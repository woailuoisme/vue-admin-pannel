import { computed, defineComponent, h, shallowRef } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import { Pencil, Star, Trash2 } from '@lucide/vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { notify } from '@/components/notification'
import { defineAction } from '@/components/action'
import {
  actionsColumn,
  booleanColumn,
  checkboxColumn,
  colorColumn,
  customColumn,
  customFilter,
  DataTableRoot,
  dateTimeColumn,
  deriveServerExportColumns,
  iconColumn,
  imageColumn,
  indexColumn,
  linkColumn,
  moneyColumn,
  numberColumn,
  numberConstraint,
  progressColumn,
  queryBuilderFilter,
  ratingColumn,
  selectColumn,
  selectionColumn,
  sparklineColumn,
  statusColumn,
  ternaryFilter,
  textColumn,
  textConstraint,
  textInputColumn,
  toggleColumn,
  useResourceTable,
  type FiltersLayout,
  type TableColumnDef,
  type TableFilterConfig,
} from '@/components/table'
import { Input } from '@/components/ui/input'
import { m } from '@/paraglide/messages'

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
    document.body.innerHTML = ''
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
        const columns = computed<TableColumnDef<ShowcaseRow>[]>(() => [
          selectionColumn<ShowcaseRow>({
            selectAllLabel: () => 'Select all',
            selectRowLabel: () => 'Select row',
          }),
          indexColumn<ShowcaseRow>(),
          textColumn<ShowcaseRow, string>('name', {
            label: 'Name',
            limit: 12,
            leading: { fallback: 'KB', circular: false },
            copyable: { format: (r) => r.sku, mode: 'hover' },
            description: (r) => r.sku,
          }),
          textColumn<ShowcaseRow, string[]>('tags', { label: 'Tags', limitList: 2 }),
          moneyColumn<ShowcaseRow>('priceCents', {
            label: 'Price',
            headerTooltip: 'Unit price info',
            summary: ['sum'],
          }),
          progressColumn<ShowcaseRow>('stock', { label: 'StockLevel', max: 100, lowThreshold: 10 }),
          dateTimeColumn<ShowcaseRow>('updatedAt', { label: 'Updated', since: true }),
          iconColumn<ShowcaseRow, boolean>('featured', {
            label: 'Featured',
            boolean: true,
            resolveIcon: (v) => (v ? Star : undefined),
          }),
          imageColumn<ShowcaseRow, string>('coverUrl', {
            label: 'Cover',
            circular: true,
            alt: (r) => r.name,
            fallback: 'KB',
          }),
          imageColumn<ShowcaseRow, string[]>('galleryUrls', {
            id: 'gallery',
            label: 'Gallery',
            limit: 2,
          }),
          colorColumn<ShowcaseRow, string>('hexColor', { label: 'Color', copyable: true }),
          selectColumn<ShowcaseRow, ShowcaseRow['status']>('status', {
            label: 'Status',
            statusDot: 'success',
            badgeVariant: () => 'default',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'Draft', value: 'draft' },
            ],
            onUpdate: selectSpy,
          }),
          toggleColumn<ShowcaseRow>('active', { label: 'Active', onUpdate: toggleSpy }),
          textInputColumn<ShowcaseRow, number>('sortOrder', {
            label: 'Order',
            inputType: 'number',
            validate: (v) => (/^\d+$/.test(v) ? null : 'Must be integer'),
            onUpdate: textInputSpy,
          }),
          checkboxColumn<ShowcaseRow>('featured', {
            id: 'featuredCheck',
            label: 'Check',
            onUpdate: checkboxSpy,
          }),
          customColumn<ShowcaseRow, string | null>('note', {
            label: 'CustomNote',
            cell: ({ getValue }) => h('span', { class: 'italic' }, getValue() ?? 'EmptyNote'),
          }),
          actionsColumn<ShowcaseRow>({
            label: 'Actions',
            actions: [
              defineAction<ShowcaseRow>({ key: 'edit', label: 'Edit', icon: Pencil, handler: editSpy }),
              defineAction<ShowcaseRow>({
                key: 'delete',
                label: 'Delete',
                icon: Trash2,
                grouped: true,
                variant: 'destructive',
                handler: deleteSpy,
              }),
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
        plugins: [router],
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
    expect(orderInput.attributes('aria-invalid')).toBe('true')
    const alertEl = document.body.querySelector('[role="alert"]')
    expect(alertEl?.textContent).toContain('Must be integer')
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

  it('supports TernaryFilter, CustomFilter, QueryBuilder AND groups, and collapsible above-content / modal FiltersLayout', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/filters', component: { template: '<div />' } }],
    })
    await router.push('/filters')
    await router.isReady()

    const layoutMode = shallowRef<FiltersLayout>('above-content')

    const Host = defineComponent({
      setup() {
        const columns = computed<TableColumnDef<ShowcaseRow>[]>(() => [
          textColumn<ShowcaseRow, string>('name', { label: 'Name' }),
        ])

        const list = useResourceTable({
          resource: 'showcase-filters',
          columns,
          data: SAMPLE_ROWS,
          defaultDeferFilters: false,
        })

        const filters: TableFilterConfig[] = [
          ternaryFilter('active', { label: 'ActiveFlag' }),
          ternaryFilter('parentId', { label: 'Hierarchy', mode: 'nullable' }),
          customFilter('sku', {
            label: 'CustomSKU',
            formatChipValue: (v) => `SKU~${String(v)}`,
            render: ({ value, setValue }) =>
              h(Input, {
                modelValue: typeof value === 'string' ? value : '',
                placeholder: 'Custom SKU filter',
                'onUpdate:modelValue': (val: string | number) => setValue(String(val) || undefined),
              }),
          }),
          queryBuilderFilter('qb', {
            label: 'Builder',
            constraints: [numberConstraint('sortOrder', 'Order'), textConstraint('name', 'Name')],
          }),
        ]

        return { list, filters, layoutMode }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" :filters="filters" :filters-layout="layoutMode" />',
    })

    const wrapper = mount(Host, {
      global: {
        plugins: [router],
      },
    })

    await flushPromises()
    // Above-content starts collapsed when no filters are active; toolbar trigger expands it
    expect(wrapper.text()).not.toContain('ActiveFlag')
    const filterToggle = wrapper.find('button[aria-expanded="false"]')
    expect(filterToggle.exists()).toBe(true)
    await filterToggle.trigger('click')
    await flushPromises()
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

    // Removing the last chip keeps the bar mounted for the leave transition, then unmounts
    vi.useFakeTimers()
    try {
      wrapper.vm.list.resetFilters({ keepSorting: true })
      await flushPromises()
      await vi.advanceTimersByTimeAsync(200)
      await flushPromises()
      expect(wrapper.text()).not.toContain('Hierarchy: 未设置')
    } finally {
      vi.useRealTimers()
    }

    // Collapse panel, then verify activating a filter auto-expands it
    const expandedToggle = wrapper.find('button[aria-expanded="true"]')
    expect(expandedToggle.exists()).toBe(true)
    await expandedToggle.trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('ActiveFlag')

    wrapper.vm.list.setFilter('active', 'true')
    await flushPromises()
    expect(wrapper.find('button[aria-expanded="true"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('ActiveFlag')

    layoutMode.value = 'modal'
    await flushPromises()
    expect(wrapper.text()).toContain('筛选')
    wrapper.unmount()

    // Verify filtersDefaultOpen: true and initialFilters auto-expand on mount
    const DefaultOpenHost = defineComponent({
      setup() {
        const columns = computed<TableColumnDef<ShowcaseRow>[]>(() => [
          textColumn<ShowcaseRow, string>('name', { label: 'Name' }),
        ])
        const list = useResourceTable({
          resource: 'showcase-filters-default-open',
          columns,
          data: SAMPLE_ROWS,
          defaultDeferFilters: false,
          initialFilters: { active: 'true' },
        })
        const filters: TableFilterConfig[] = [ternaryFilter('active', { label: 'ActiveFlag' })]
        return { list, filters }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" :filters="filters" filters-layout="above-content" />',
    })

    const autoExpandedWrapper = mount(DefaultOpenHost, {
      global: { plugins: [router] },
    })
    await flushPromises()
    expect(autoExpandedWrapper.find('button[aria-expanded="true"]').exists()).toBe(true)
    expect(autoExpandedWrapper.text()).toContain('ActiveFlag')
    autoExpandedWrapper.unmount()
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
        const columns = computed<TableColumnDef<ExtendedRow>[]>(() => [
          statusColumn<ExtendedRow, ExtendedRow['state']>('state', {
            label: 'State',
            options: {
              online: { label: 'OnlineNow', variant: 'outline', dot: 'success' },
              offline: { label: 'OfflineNow', variant: 'destructive', dot: 'danger' },
            },
          }),
          booleanColumn<ExtendedRow>('verified', {
            id: 'verifiedBadge',
            label: 'VerifiedBadge',
            trueLabel: 'VerifiedYes',
            falseLabel: 'VerifiedNo',
          }),
          booleanColumn<ExtendedRow>('verified', {
            id: 'verifiedIcon',
            label: 'VerifiedIcon',
            variant: 'icon',
            trueLabel: 'IconYes',
            falseLabel: 'IconNo',
          }),
          booleanColumn<ExtendedRow>('verified', {
            id: 'verifiedText',
            label: 'VerifiedText',
            variant: 'text',
            trueLabel: 'TextYes',
            falseLabel: 'TextNo',
          }),
          linkColumn<ExtendedRow, string>('website', { label: 'Website', stripProtocol: true }),
          linkColumn<ExtendedRow, string>('email', { label: 'Email', kind: 'email' }),
          linkColumn<ExtendedRow, string>('phone', { label: 'Phone', kind: 'phone' }),
          numberColumn<ExtendedRow>('growthRate', { label: 'Growth', decimals: 1, suffix: '%', delta: true }),
          numberColumn<ExtendedRow>('quantity', { label: 'Qty', summary: ['sum'] }),
          ratingColumn<ExtendedRow>('score', {
            label: 'Score',
            reviewCount: (r) => r.reviews,
          }),
          sparklineColumn<ExtendedRow>('trend', { label: 'Trend' }),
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
      global: { plugins: [router] },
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
        const columns = computed<TableColumnDef<ShowcaseRow>[]>(() => [
          textColumn<ShowcaseRow, string>('sku', { label: 'SKU', copyable: true }),
          toggleColumn<ShowcaseRow>('active', { label: 'Active', onUpdate: failingUpdate }),
          textInputColumn<ShowcaseRow, number>('sortOrder', { label: 'Order', onUpdate: failingTextUpdate }),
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
      global: { plugins: [router] },
    })
    await flushPromises()

    // Copy button enters copied state for 1500ms then resets (indicated by primary tone, no native title)
    const copyBtn = wrapper.find('button[aria-label*="SKU-001"]')
    expect(copyBtn.attributes('title')).toBeUndefined()
    expect(copyBtn.classes()).toContain('text-muted-foreground')
    await copyBtn.trigger('click')
    await flushPromises()
    expect(copyBtn.classes()).toContain('text-primary')

    vi.advanceTimersByTime(1500)
    await flushPromises()
    expect(copyBtn.classes()).toContain('text-muted-foreground')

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
        const columns = computed<TableColumnDef<MediaRow>[]>(() => [
          imageColumn<MediaRow, string>('banner', {
            label: 'Banner',
            shape: 'rounded',
            aspect: 'video',
            thumbSize: 'lg',
            alt: 'Main Banner',
          }),
          imageColumn<MediaRow, MediaRow['gallery']>('gallery', {
            label: 'ProductGallery',
            layout: 'strip',
            shape: 'rounded',
            limit: 1,
          }),
          imageColumn<MediaRow, string>('staticThumb', {
            label: 'StaticThumb',
            preview: false,
            circular: true,
          }),
          imageColumn<MediaRow, string>('brokenThumb', {
            label: 'BrokenThumb',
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
      global: { plugins: [router] },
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
    expect(wrapper.findAll('tbody button img[src="https://example.com/static.png"]')).toHaveLength(0)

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

  it('supports dot-path access, default() vs placeholder(), prefix/suffix, hiddenByDefault(), derived summaries, and auto export derivation', async () => {
    interface NestedOrderRow {
      id: string
      customer: { name: string | null; tier: string | null }
      unitPrice: number
      qty: number
      secretNote: string
    }

    const nestedRows: NestedOrderRow[] = [
      {
        id: 'n1',
        customer: { name: 'Alice', tier: null },
        unitPrice: 20,
        qty: 3,
        secretNote: 'INTERNAL-1',
      },
      {
        id: 'n2',
        customer: { name: null, tier: 'vip' },
        unitPrice: 15,
        qty: 2,
        secretNote: 'INTERNAL-2',
      },
    ]

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/nested', component: { template: '<div />' } }],
    })
    await router.push('/nested')
    await router.isReady()

    const Host = defineComponent({
      setup() {
        const columns = computed<TableColumnDef<NestedOrderRow>[]>(() => [
          textColumn<NestedOrderRow>('customer.name', {
            label: 'Customer',
            placeholder: 'GuestUser',
            prefix: '@',
          }),
          statusColumn<NestedOrderRow, string>('customer.tier', {
            label: 'Tier',
            defaultValue: 'standard',
            options: {
              vip: { label: 'VIP', variant: 'default', dot: 'success' },
              standard: { label: 'Standard', variant: 'outline' },
            },
          }),
          numberColumn<NestedOrderRow>('lineTotal', {
            accessor: (row) => row.unitPrice * row.qty,
            label: 'LineTotal',
            prefix: '¥',
            summary: ['sum'],
          }),
          textColumn<NestedOrderRow>('secretNote', {
            label: 'SecretNote',
            hiddenByDefault: true,
            exportable: false,
          }),
        ])

        const list = useResourceTable({
          resource: 'nested-cols',
          columns,
          data: nestedRows,
        })

        return { list }
      },
      components: { DataTableRoot },
      template: '<DataTableRoot :list="list" />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [router] },
    })
    await flushPromises()

    // 1. Dot-path + prefix + placeholder vs default()
    expect(wrapper.text()).toContain('@Alice')
    expect(wrapper.text()).toContain('GuestUser')
    expect(wrapper.text()).toContain('Standard')
    expect(wrapper.text()).toContain('VIP')

    // 2. Derived accessorFn summary calculates (20*3 + 15*2) = 90 cleanly without NaN
    const summaryBar = wrapper.find('[data-slot="table-summary-bar"]')
    expect(summaryBar.text()).toContain('¥90')
    expect(summaryBar.text()).not.toContain('NaN')

    // 3. hiddenByDefault hides secretNote initially and resetColumns preserves defaultHidden
    expect(wrapper.text()).not.toContain('INTERNAL-1')
    wrapper.vm.list.setColumnVisibility({ secretNote: true })
    await flushPromises()
    expect(wrapper.text()).toContain('INTERNAL-1')
    wrapper.vm.list.resetColumns()
    await flushPromises()
    expect(wrapper.text()).not.toContain('INTERNAL-1')

    // 4. Server export column derivation excludes exportable(false) and preserves visibility state
    const serverExportCols = deriveServerExportColumns(wrapper.vm.list.table)
    expect(serverExportCols).toEqual([
      { key: 'customer.name', label: 'Customer', visible: true },
      { key: 'customer.tier', label: 'Tier', visible: true },
      { key: 'lineTotal', label: 'LineTotal', visible: true },
    ])

    wrapper.unmount()
  })

  it('derives server export columns cleanly for MoneyColumn and StatusColumn', async () => {
    interface ExportRow {
      id: string
      amountCents: number
      status: 'paid' | 'pending'
    }

    const exportRows: ExportRow[] = [
      { id: '1', amountCents: 12850, status: 'paid' },
      { id: '2', amountCents: 500, status: 'pending' },
    ]

    const Host = defineComponent({
      setup() {
        const list = useResourceTable<ExportRow>({
          resource: 'export-defaults',
          columns: [
            moneyColumn<ExportRow>('amountCents', { label: '金额' }),
            statusColumn<ExportRow, ExportRow['status']>('status', {
              label: '状态',
              options: {
                paid: { label: '已支付', variant: 'default' },
                pending: { label: '待处理', variant: 'secondary' },
              },
            }),
          ],
          data: exportRows,
        })
        return { list }
      },
      template: '<div />',
    })

    const wrapper = mount(Host, { global: { plugins: [] } })
    await flushPromises()

    const cols = deriveServerExportColumns(wrapper.vm.list.table)
    expect(cols).toEqual([
      { key: 'amountCents', label: '金额', visible: true },
      { key: 'status', label: '状态', visible: true },
    ])
    wrapper.unmount()
  })

  it('prevents double submission on Enter + blur in EditableTextInputCell, ignores empty summary cells, and sets QueryBuilder aria-labels', async () => {
    interface InlineRow {
      id: string
      title: string
      amount: number | string | null
      category: string
    }

    const rows: InlineRow[] = [
      { id: '1', title: 'Item A', amount: 10, category: 'A' },
      { id: '2', title: 'Item B', amount: null, category: 'A' },
      { id: '3', title: 'Item C', amount: '', category: 'A' },
      { id: '4', title: 'Item D', amount: 30, category: 'A' },
    ]

    let resolveCommit!: () => void
    const commitSpy = vi.fn<(row: InlineRow, next: string) => Promise<void>>(
      () =>
        new Promise<void>((resolve) => {
          resolveCommit = resolve
        }),
    )

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/inline', component: { template: '<div />' } }],
    })
    await router.push('/inline')
    await router.isReady()

    const Host = defineComponent({
      components: { DataTableRoot },
      setup() {
        const list = useResourceTable<InlineRow>({
          resource: 'inline-double-submit',
          columns: [
            textInputColumn<InlineRow, string>('title', { label: 'Title', onUpdate: commitSpy }),
            numberColumn<InlineRow>('amount', { label: 'Amount', summary: ['sum', 'average', 'range'] }),
          ],
          data: rows,
          initialGrouping: ['category'],
        })

        const filters: TableFilterConfig[] = [
          queryBuilderFilter('qb', {
            label: 'Builder',
            constraints: [textConstraint('title', 'Title')],
          }),
        ]

        return { list, filters }
      },
      template:
        '<DataTableRoot :list="list" :filters="filters" filters-layout="above-content" :filters-default-open="true" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [router] },
    })
    await flushPromises()

    // 1. Summary bar & group summary must ignore null/'' instead of coercing to 0 (sum=40, avg=20, range=10 ~ 30)
    const summaryBar = wrapper.find('[data-slot="table-summary-bar"]')
    expect(summaryBar.text()).toContain('40')
    expect(summaryBar.text()).toContain('20')
    expect(summaryBar.text()).toContain('10 ~ 30')

    // 2. Pressing Enter then immediately triggering blur while pending only calls onUpdate once
    const editBtn = wrapper.find('button[aria-label*="Title"]')
    await editBtn.trigger('click')
    await flushPromises()

    const input = wrapper.find('tbody input')
    await input.setValue('Item A Updated')
    await input.trigger('keydown.enter')
    await input.trigger('blur')
    await flushPromises()

    expect(commitSpy).toHaveBeenCalledTimes(1)
    resolveCommit()
    await flushPromises()

    // 3. QueryBuilder rule controls expose accessible aria-label attributes
    const addRuleBtn = wrapper.findAll('button').find((b) => b.text().includes(m.table_query_builder_add_rule()))
    expect(addRuleBtn).toBeDefined()
    await addRuleBtn!.trigger('click')
    await flushPromises()

    const qbTriggers = wrapper.findAll('button[role="combobox"]')
    expect(qbTriggers.length).toBeGreaterThanOrEqual(2)
    for (const trigger of qbTriggers) {
      expect(trigger.attributes('aria-label')).toBeTruthy()
    }
    const qbValueInput = wrapper.find(`input[placeholder="${m.table_query_builder_value_placeholder()}"]`)
    expect(qbValueInput.exists()).toBe(true)
    expect(qbValueInput.attributes('aria-label')).toBeTruthy()

    wrapper.unmount()
  })

  it('renders DateTimeColumn invalid dates as placeholder and applies QueryBuilder edits immediately in deferred mode', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/qb-defer', component: { template: '<div />' } }],
    })
    await router.push('/qb-defer')
    await router.isReady()

    interface QbRow {
      id: string
      name: string
      createdAt: string
    }

    const rows: QbRow[] = [
      { id: '1', name: 'Alpha', createdAt: 'not-a-date' },
      { id: '2', name: 'Beta', createdAt: '2026-01-10T00:00:00Z' },
    ]

    const filters = [
      queryBuilderFilter('qb', {
        label: 'Builder',
        constraints: [textConstraint('name', 'Name')],
      }),
    ]

    const Host = defineComponent({
      components: { DataTableRoot },
      setup() {
        const list = useResourceTable({
          resource: 'qb-defer-test',
          columns: [
            textColumn<QbRow, string>('name', { label: 'Name' }),
            dateTimeColumn<QbRow, string>('createdAt', {
              label: 'Created',
              placeholder: 'INVALID_FALLBACK',
            }),
          ],
          data: rows,
          defaultDeferFilters: true,
        })
        return { list, filters }
      },
      template:
        '<DataTableRoot :list="list" :filters="filters" filters-layout="above-content" :filters-default-open="true" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [router] },
    })
    await flushPromises()

    expect(wrapper.find('tbody').text()).toContain('INVALID_FALLBACK')

    const addRuleBtn = wrapper.findAll('button').find((b) => b.text().includes(m.table_query_builder_add_rule()))
    await addRuleBtn!.trigger('click')
    await flushPromises()

    const qbValueInput = wrapper.find(`input[placeholder="${m.table_query_builder_value_placeholder()}"]`)
    await qbValueInput.setValue('Beta')

    // Click Apply immediately (0ms after typing) — deferred mode must commit rule draft synchronously before Apply
    const applyBtn = wrapper.findAll('button').find((b) => b.text().includes(m.table_apply_filters()))
    expect(applyBtn).toBeDefined()
    await applyBtn!.trigger('click')
    await flushPromises()

    const bodyText = wrapper.find('tbody').text()
    expect(bodyText).toContain('Beta')
    expect(bodyText).not.toContain('Alpha')

    wrapper.unmount()
  })
})
