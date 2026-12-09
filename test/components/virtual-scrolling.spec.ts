import { defineComponent, h } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ComboboxControl } from '@/components/form'
import { DataTableRoot, textColumn, useResourceTable, type TableColumnDef } from '@/components/table'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'

interface LargeRow {
  id: string
  name: string
}

function createLargeRows(count: number): LargeRow[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `row-${idx}`,
    name: `Record ${idx}`,
  }))
}

async function mountLargeTable(virtualScroll?: boolean) {
  const origClientHeightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const origClientWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const origOffsetHeightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')
  const origOffsetWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.getAttribute('data-slot') === 'table-container') return 560
    return origClientHeightDesc?.get?.call(this) ?? 0
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.getAttribute('data-slot') === 'table-container') return 800
    return origClientWidthDesc?.get?.call(this) ?? 0
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.getAttribute('data-slot') === 'table-row') return 44
    return origOffsetHeightDesc?.get?.call(this) ?? 0
  })
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.getAttribute('data-slot') === 'table-row') return 800
    return origOffsetWidthDesc?.get?.call(this) ?? 0
  })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/virtual', component: { template: '<div />' } }],
  })
  await router.push('/virtual')
  await router.isReady()

  const dataset = createLargeRows(200)
  const fetcher = vi.fn<(params: ListQueryParams) => Promise<PaginatedResponse<LargeRow>>>(async () => ({
    items: dataset,
    meta: { page: 1, pageSize: 200, total: dataset.length, totalPages: 1 },
  }))

  const Host = defineComponent({
    setup() {
      const columns: TableColumnDef<LargeRow>[] = [textColumn<LargeRow>('name', { label: 'Name' })]
      const list = useResourceTable<LargeRow>({
        resource: 'virtual-items',
        fetcher,
        columns,
        initialPageSize: 200,
      })
      list.setStriped(true)
      return () =>
        h(DataTableRoot<LargeRow>, {
          list,
          virtualScroll,
        })
    },
  })

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const wrapper = mount(Host, {
    attachTo: document.body,
    global: {
      plugins: [router, [VueQueryPlugin, { queryClient }]],
    },
  })

  await flushPromises()
  await vi.waitFor(() => {
    expect(wrapper.find('tbody').text()).toContain('Record 0')
  })
  return wrapper
}

describe('Virtual Scrolling (DataTable & ComboboxControl)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('virtualizes large DataTable datasets, preserves odd-row striping, and respects virtualScroll=false', async () => {
    const virtualWrapper = await mountLargeTable(undefined)
    const virtualBody = virtualWrapper.find('tbody')
    expect(virtualBody.attributes('data-virtualized')).toBe('true')

    const renderedRows = virtualWrapper.findAll('tbody [data-slot="table-row"]')
    expect(renderedRows.length).toBeGreaterThan(0)
    expect(renderedRows.length).toBeLessThan(40)
    expect(virtualBody.text()).not.toContain('Record 199')
    expect(virtualWrapper.find('tr[data-virtual-spacer="bottom"]').exists()).toBe(true)

    const oddRow = renderedRows.find((r) => r.attributes('data-index') === '1')
    expect(oddRow?.classes()).toContain('bg-muted/30')

    const fullWrapper = await mountLargeTable(false)
    expect(fullWrapper.find('tbody').attributes('data-virtualized')).toBeUndefined()
    expect(fullWrapper.findAll('tbody [data-slot="table-row"]')).toHaveLength(200)

    virtualWrapper.unmount()
    fullWrapper.unmount()
  })

  it('virtualizes ComboboxControl long option lists via useVirtualizer and keeps input focus while filtering', async () => {
    const origClientHeightDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
    const origClientWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('data-slot') === 'command-list') return 288
      return origClientHeightDesc?.get?.call(this) ?? 0
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('data-slot') === 'command-list') return 320
      return origClientWidthDesc?.get?.call(this) ?? 0
    })

    const longOptions = Array.from({ length: 200 }, (_, idx) => ({
      value: `opt-${idx}`,
      label: `Option ${idx}`,
      description: `Description ${idx}`,
    }))

    const wrapper = mount(ComboboxControl, {
      attachTo: document.body,
      props: {
        id: 'virtual-combobox',
        modelValue: '',
        options: longOptions,
      },
    })

    await wrapper.find('button[role="combobox"]').trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(document.body.querySelectorAll('[data-slot="command-item"]').length).toBeGreaterThan(0)
    })

    const listEl = document.body.querySelector('[data-slot="command-list"]')
    expect(listEl?.getAttribute('data-virtualized')).toBe('true')
    expect(listEl?.textContent).not.toContain('Option 199')

    const initialRenderedItems = document.body.querySelectorAll('[data-slot="command-item"]')
    expect(initialRenderedItems.length).toBeGreaterThan(0)
    expect(initialRenderedItems.length).toBeLessThan(40)

    const searchInput = document.body.querySelector('input[data-slot="input-group-control"]') as HTMLInputElement | null
    expect(searchInput).not.toBeNull()
    searchInput!.focus()
    searchInput!.value = 'Option 199'
    searchInput!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()

    expect(document.activeElement).toBe(searchInput)
    const filteredItems = Array.from(document.body.querySelectorAll('[data-slot="command-item"]'))
    expect(filteredItems.length).toBe(1)
    expect(filteredItems[0]?.textContent).toContain('Option 199')

    ;(filteredItems[0] as HTMLElement).click()
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['opt-199'])

    wrapper.unmount()
  })
})
