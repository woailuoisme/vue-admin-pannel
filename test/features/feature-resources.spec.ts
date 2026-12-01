import { computed, defineComponent, ref } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  createResourcePlugin,
  ResourceListPage,
  ResourcePreviewSheet,
  useResourceMutations,
  type DataProvider,
  type ResourceRecord,
} from '@/components/resource'
import { useUrlQuerySync } from '@/components/table/composables/useUrlQuerySync'
import {
  categoriesResource,
  categoryFormSchema,
  type CategoryItem,
} from '@/features/categories/resource'
import { createOrderSchema, ORDER_STATUS_CATALOG, ordersResource } from '@/features/orders/resource'
import { productFormSchema, productsResource } from '@/features/products/resource'
import { ApiError } from '@/lib/api-error'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { i18n } from '@/locales'

function createMockDataProvider(
  overrides: {
    getList?: (
      resource: string,
      params: ListQueryParams,
      signal?: AbortSignal,
    ) => Promise<PaginatedResponse<unknown>>
    getOne?: (resource: string, id: string, signal?: AbortSignal) => Promise<unknown>
    create?: (resource: string, payload: unknown) => Promise<unknown>
    update?: (resource: string, id: string, data: unknown) => Promise<unknown>
    deleteOne?: (resource: string, id: string) => Promise<void>
  } = {},
): DataProvider {
  return {
    getList: (resource, params, signal) =>
      (overrides.getList?.(resource, params, signal) ??
        Promise.resolve({
          items: [],
          meta: { page: 1, pageSize: 10, total: 0, totalPages: 0 },
        })) as Promise<PaginatedResponse<never>>,
    getOne: (resource, id, signal) =>
      (overrides.getOne?.(resource, id, signal) ?? Promise.resolve({})) as Promise<never>,
    create: (resource, payload) =>
      (overrides.create?.(resource, payload) ?? Promise.resolve({})) as Promise<never>,
    update: (resource, id, data) =>
      (overrides.update?.(resource, id, data) ?? Promise.resolve({})) as Promise<never>,
    deleteOne: (resource, id) => overrides.deleteOne?.(resource, id) ?? Promise.resolve(),
  }
}

describe('Feature Resources & Deepened Engine Seams', () => {
  it('validates enum catalog outputs and switches labels with locale', () => {
    const catalog = defineEnumCatalog<'open' | 'closed'>([
      {
        value: 'open',
        label: () => i18n.global.t('products.status.active'),
        variant: 'default',
        dot: 'success',
        color: 'success',
      },
      {
        value: 'closed',
        label: () => i18n.global.t('products.status.archived'),
        variant: 'secondary',
        dot: 'neutral',
        color: 'neutral',
      },
    ])

    expect(catalog.getVariant('open')).toBe('default')
    expect(catalog.getVariant('unknown')).toBe('outline')
    expect(catalog.getDot('closed')).toBe('neutral')
    expect(catalog.toColors()).toEqual({ open: 'success', closed: 'neutral' })
    expect(catalog.toTabs('status', () => 'All')).toHaveLength(3)
    expect(ORDER_STATUS_CATALOG.entries.map((e) => e.value)).toEqual([
      'pending',
      'paid',
      'shipped',
      'completed',
      'cancelled',
    ])
  })

  it('validates categories, products, and orders schemas and payload transforms', () => {
    expect(
      categoryFormSchema.safeParse({
        name: 'Cloud Nodes',
        slug: 'cloud-nodes',
        parentId: '__none__',
        description: '',
        sortOrder: 10,
        isActive: true,
      }).success,
    ).toBe(true)

    expect(
      categoryFormSchema.safeParse({
        name: 'Cloud Nodes',
        slug: 'Invalid Slug!',
        parentId: null,
        description: '',
        sortOrder: 10,
        isActive: true,
      }).success,
    ).toBe(false)

    expect(
      productFormSchema.safeParse({
        sku: 'PRD-1001',
        name: 'Edge Gateway',
        categoryId: 'cat_1',
        priceYuan: '128.50',
        stock: 15,
        status: 'active',
        description: '',
      }).success,
    ).toBe(true)

    expect(
      createOrderSchema.safeParse({
        userId: 'usr_1',
        items: [{ productId: 'prd_1', quantity: 2 }],
        shippingAddress: 'Shanghai Pudong 100',
        notes: '',
      }).success,
    ).toBe(true)

    const catPayload = categoriesResource.form!.toCreatePayload(
      {
        name: '  Root  ',
        slug: ' root ',
        parentId: '__none__',
        description: '  ',
        sortOrder: 5,
        isActive: true,
      },
      { t: (k) => k, locale: ref('zh-CN'), deps: undefined as never },
    )
    expect(catPayload).toEqual({
      name: 'Root',
      slug: 'root',
      parentId: null,
      description: null,
      sortOrder: 5,
      isActive: true,
    })

    const prdPayload = productsResource.form!.toCreatePayload(
      {
        sku: ' prd-9 ',
        name: ' Node ',
        categoryId: 'c1',
        priceYuan: '19.90',
        stock: 3,
        status: 'draft',
        description: '',
      },
      { t: (k) => k, locale: ref('zh-CN'), deps: undefined as never },
    )
    expect(prdPayload).toEqual({
      sku: 'PRD-9',
      name: 'Node',
      categoryId: 'c1',
      priceCents: 1990,
      stock: 3,
      status: 'draft',
      description: null,
    })
  })

  it('auto-prepends SelectionColumn when bulkActions exist and invokes resource-bound bulk helpers', async () => {
    const vueRouter = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/categories', component: { template: '<div />' } }],
    })
    await vueRouter.push('/categories')
    await vueRouter.isReady()

    const updateSpy = vi.fn<(_res: string, id: string, data: unknown) => Promise<unknown>>(
      async (_res, id, data) => ({
        id,
        ...(data as object),
      }),
    )
    const deleteSpy = vi.fn<(_res: string, _id: string) => Promise<void>>(async () => undefined)
    const getListSpy = vi.fn<() => Promise<PaginatedResponse<unknown>>>(async () => ({
      items: [
        {
          id: 'c1',
          name: 'Edge',
          slug: 'edge',
          parentId: null,
          parentName: null,
          description: null,
          sortOrder: 1,
          isActive: true,
          productCount: 2,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        } satisfies CategoryItem,
      ],
      meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    }))

    const dataProvider = createMockDataProvider({
      getList: getListSpy,
      update: updateSpy,
      deleteOne: deleteSpy,
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const wrapper = mount(ResourceListPage, {
      props: { resource: categoriesResource },
      global: {
        plugins: [
          i18n,
          vueRouter,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({ dataProvider, resources: [categoriesResource, ordersResource] }),
        ],
      },
    })

    await flushPromises()
    const checkboxes = wrapper.findAll('button[role="checkbox"]')
    expect(checkboxes.length).toBeGreaterThanOrEqual(2)

    await checkboxes[1]!.trigger('click')
    await flushPromises()

    const bulkBtn = wrapper.findAll('button').find((b) => b.text().includes('批量启用'))
    expect(bulkBtn).toBeDefined()
    await bulkBtn!.trigger('click')
    await flushPromises()
    expect(updateSpy).toHaveBeenCalledWith('categories', 'c1', { isActive: true })
    wrapper.unmount()
  })

  it('renders ResourcePreviewSheet edit/delete actions and handles form submission via submitRecord', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/orders', component: { template: '<div />' } },
        { path: '/orders/:id', component: { template: '<div />' } },
      ],
    })
    await router.push('/orders')
    await router.isReady()

    const onEdit = vi.fn<(record: ResourceRecord) => void>()
    const onDelete = vi.fn<(record: ResourceRecord) => void>()
    const editableResource = {
      ...ordersResource,
      form: { ...ordersResource.form!, allowEdit: true },
    }
    const dataProvider = createMockDataProvider({
      getOne: vi.fn<() => Promise<unknown>>(async () => ({
        id: 'o1',
        orderNo: 'ORD-001',
        userId: 'u1',
        status: 'pending',
        itemCount: 1,
        totalCents: 1000,
        shippingAddress: 'Test Street',
        notes: null,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        customer: { id: 'u1', name: 'Alice', email: 'a@test.com' },
        items: [],
      })),
      create: vi.fn<() => Promise<never>>(async () => {
        throw new ApiError(422, { code: 'VALIDATION_FAILED', message: 'Bad payload' })
      }),
      update: vi.fn<(_res: string, id: string, data: unknown) => Promise<unknown>>(
        async (_res, id, data) => ({
          id,
          ...(data as object),
        }),
      ),
      deleteOne: vi.fn<() => Promise<void>>(async () => undefined),
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const previewWrapper = mount(ResourcePreviewSheet, {
      props: {
        open: true,
        resource: editableResource,
        recordId: 'o1',
        onOptimisticPatch: async () => undefined,
        can: () => true,
        onEdit,
        onDelete,
      },
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({ dataProvider }),
        ],
      },
    })

    await flushPromises()
    const editBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '编辑',
    )
    expect(editBtn).toBeDefined()
    editBtn!.click()
    await flushPromises()
    expect(onEdit).toHaveBeenCalledTimes(1)
    previewWrapper.unmount()

    let muts!: ReturnType<
      typeof useResourceMutations<ResourceRecord, { name: string }, { name?: string }>
    >
    const MutationHost = defineComponent({
      setup() {
        muts = useResourceMutations({ resource: 'orders' })
        return {}
      },
      template: '<div />',
    })
    const mutWrapper = mount(MutationHost, {
      global: {
        plugins: [i18n, [VueQueryPlugin, { queryClient }], createResourcePlugin({ dataProvider })],
      },
    })
    await expect(muts.submitRecord({ name: 'bad' })).rejects.toBeInstanceOf(ApiError)
    await expect(muts.submitRecord({ name: 'ok' }, 'o1')).resolves.toEqual({ id: 'o1', name: 'ok' })
    mutWrapper.unmount()
  })

  it('preserves defaultFilters when route.query changes in useUrlQuerySync', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/items', component: { template: '<div />' } }],
    })
    await router.push('/items')
    await router.isReady()

    const page = ref(1)
    const pageSize = ref(10)
    const search = ref('')
    const sorting = ref([])
    const filters = ref<Record<string, string>>({})

    const Host = defineComponent({
      setup() {
        useUrlQuerySync({
          defaultPageSize: 10,
          defaultSort: [],
          defaultFilters: { status: 'active' },
          page,
          pageSize,
          search,
          sorting,
          filters,
        })
        return { filters: computed(() => filters.value) }
      },
      template: '<div />',
    })

    const wrapper = mount(Host, { global: { plugins: [router] } })
    expect(filters.value).toEqual({ status: 'active' })

    await router.push({ path: '/items', query: { page: '2' } })
    await flushPromises()
    expect(page.value).toBe(2)
    expect(filters.value).toEqual({ status: 'active' })
    wrapper.unmount()
  })

  it('derives i18n meta/messages from i18nPrefix and keeps orders setup deps lazy until create modal opens', async () => {
    expect(ordersResource.meta.title()).toBe(i18n.global.t('orders.title'))
    expect(ordersResource.messages?.created?.()).toBe(i18n.global.t('orders.messages.created'))

    const vueRouter = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/orders', component: { template: '<div />' } },
        { path: '/orders/:id', component: { template: '<div />' } },
      ],
    })
    await vueRouter.push('/orders')
    await vueRouter.isReady()

    const getListSpy = vi.fn<
      (resource: string) => Promise<{
        items: ResourceRecord[]
        meta: { page: number; pageSize: number; total: number; totalPages: number }
      }>
    >(async () => ({
      items: [],
      meta: { page: 1, pageSize: 10, total: 0, totalPages: 0 },
    }))

    const dataProvider = createMockDataProvider({
      getList: getListSpy,
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const wrapper = mount(ResourceListPage, {
      props: { resource: ordersResource },
      global: {
        plugins: [
          i18n,
          vueRouter,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({ dataProvider, resources: [ordersResource] }),
        ],
      },
    })

    await flushPromises()
    // Only 'orders' list was fetched; 'users' and 'products' stayed lazy
    expect(getListSpy.mock.calls.map((c) => c[0])).toEqual(['orders'])
    wrapper.unmount()
  })
})
