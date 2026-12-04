import { computed, defineComponent, h, shallowRef, toValue } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { notify } from '@/components/notification'
import CategoriesListView from '@/features/categories/CategoriesListView.vue'
import { categoryFormSchema, toCategoryPayload } from '@/features/categories/schemas'
import OrdersListView from '@/features/orders/OrdersListView.vue'
import OrdersShowView from '@/features/orders/OrdersShowView.vue'
import { ordersQueries } from '@/features/orders/api'
import { createOrderSchema } from '@/features/orders/schemas'
import { ORDER_STATUS_CATALOG } from '@/features/orders/status'
import ProductsListView from '@/features/products/ProductsListView.vue'
import { productFormSchema, toProductPayload } from '@/features/products/schemas'
import UsersListView from '@/features/users/UsersListView.vue'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { createEnumSetter } from '@/lib/reactive'
import { i18n } from '@/locales'
import { resetMockDatabase } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { caslPlugin, resetAbilityRules } from '@/plugins/casl'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/components/map', () => ({
  computeRouteDistanceKm: () => 123.4,
  MapCanvas: defineComponent({
    name: 'MockMapCanvas',
    setup(_props, { slots }) {
      return () => h('div', { 'data-testid': 'mock-map-canvas' }, slots.default?.())
    },
  }),
  MapLocationCard: defineComponent({
    name: 'MockMapLocationCard',
    template: '<div data-testid="mock-map-location-card" />',
  }),
  MapLocationPicker: defineComponent({
    name: 'MockMapLocationPicker',
    template: '<div data-testid="mock-map-location-picker" />',
  }),
  MapRouteLayer: defineComponent({
    name: 'MockMapRouteLayer',
    template: '<div data-testid="mock-map-route-layer" />',
  }),
}))

const server = setupServer(...handlers)

function createDomainRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/categories', component: { template: '<div />' } },
      { path: '/products', component: { template: '<div />' } },
      { path: '/orders', component: { template: '<div />' } },
      { path: '/orders/:id', component: { template: '<div />' } },
      { path: '/users', component: { template: '<div />' } },
    ],
  })
}

async function waitForUi() {
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve, 40))
  await flushPromises()
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

beforeEach(async () => {
  setActivePinia(createPinia())
  resetAuthAndIdempotencyState()
  resetAbilityRules()
  await resetMockDatabase()
})

afterEach(() => {
  server.resetHandlers()
  resetAbilityRules()
  localStorage.clear()
})

afterAll(() => server.close())

describe('Modular feature views (categories, products, orders, users)', () => {
  it('validates enum catalogs, Zod schemas, and payload transforms cleanly', () => {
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
    expect(catalog.getDot('closed')).toBe('neutral')
    expect(ORDER_STATUS_CATALOG.entries.map((e) => e.value)).toEqual([
      'pending',
      'paid',
      'shipped',
      'completed',
      'cancelled',
    ])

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
      toCategoryPayload({
        name: '  Root  ',
        slug: ' root ',
        parentId: '__none__',
        description: '  ',
        sortOrder: 5,
        isActive: true,
      }),
    ).toEqual({
      name: 'Root',
      slug: 'root',
      parentId: null,
      description: null,
      sortOrder: 5,
      isActive: true,
    })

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
      toProductPayload({
        sku: ' prd-9 ',
        name: ' Node ',
        categoryId: 'c1',
        priceYuan: '19.90',
        stock: 3,
        status: 'draft',
        description: '',
      }),
    ).toEqual({
      sku: 'PRD-9',
      name: 'Node',
      categoryId: 'c1',
      priceCents: 1990,
      stock: 3,
      status: 'draft',
      description: null,
    })

    expect(
      createOrderSchema.safeParse({
        userId: 'usr_1',
        items: [{ productId: 'prd_1', quantity: 2 }],
        shippingAddress: 'Shanghai Pudong 100',
        notes: '',
      }).success,
    ).toBe(true)

    const orderIdRef = shallowRef<string | null>(null)
    const detailOpts = ordersQueries.detail(orderIdRef)
    expect(toValue(detailOpts.queryKey)).toEqual(['orders', 'detail', ''])
    expect((detailOpts.enabled as () => boolean)()).toBe(false)
    orderIdRef.value = 'ord_99'
    expect(toValue(detailOpts.queryKey)).toEqual(['orders', 'detail', 'ord_99'])
    expect((detailOpts.enabled as () => boolean)()).toBe(true)

    let mode: 'a' | 'b' = 'a'
    const setMode = createEnumSetter(['a', 'b'], (next) => {
      mode = next
    })
    setMode('b')
    expect(mode).toBe('b')
    setMode('invalid')
    expect(mode).toBe('b')
  })

  it('respects CASL permissions and supports selection + bulk actions in CategoriesListView', async () => {
    const router = createDomainRouter()
    await router.push('/categories')
    await router.isReady()

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const authStore = useAuthStore()

    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })
    const viewerWrapper = mount(CategoriesListView, {
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })
    await waitForUi()
    expect(viewerWrapper.findAll('button').some((b) => b.text().includes(i18n.global.t('categories.createBtn')))).toBe(
      false,
    )
    expect(viewerWrapper.findAll('button[role="checkbox"]')).toHaveLength(0)
    viewerWrapper.unmount()

    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const adminWrapper = mount(CategoriesListView, {
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })
    await waitForUi()

    expect(adminWrapper.findAll('button').some((b) => b.text().includes(i18n.global.t('categories.createBtn')))).toBe(
      true,
    )
    const checkboxes = adminWrapper.findAll('button[role="checkbox"]')
    expect(checkboxes.length).toBeGreaterThanOrEqual(2)

    await checkboxes[1]!.trigger('click')
    await flushPromises()
    const bulkBtn = adminWrapper
      .findAll('button')
      .find((b) => b.text().includes(i18n.global.t('categories.bulk.enable')))
    expect(bulkBtn).toBeDefined()
    adminWrapper.unmount()
  })

  it('renders ProductsListView and UsersListView backed by MSW queries cleanly', async () => {
    const router = createDomainRouter()
    await router.push('/products')
    await router.isReady()

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const productsWrapper = mount(ProductsListView, {
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })
    await waitForUi()
    expect(productsWrapper.text()).toContain(i18n.global.t('products.title'))
    expect(productsWrapper.findAll('button').some((b) => b.text().includes(i18n.global.t('actions.export')))).toBe(true)
    expect(productsWrapper.findAll('button').some((b) => b.text().includes(i18n.global.t('actions.import')))).toBe(true)
    productsWrapper.unmount()

    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })
    const viewerProductsWrapper = mount(ProductsListView, {
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })
    await waitForUi()
    expect(
      viewerProductsWrapper.findAll('button').some((b) => b.text().includes(i18n.global.t('actions.export'))),
    ).toBe(true)
    expect(
      viewerProductsWrapper.findAll('button').some((b) => b.text().includes(i18n.global.t('actions.import'))),
    ).toBe(false)
    viewerProductsWrapper.unmount()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })

    await router.push('/users')
    const usersWrapper = mount(UsersListView, {
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })
    await vi.waitFor(() => {
      expect(usersWrapper.text()).toContain(i18n.global.t('users.title'))
      expect(usersWrapper.text()).toContain('@example.com')
    })
    usersWrapper.unmount()
  })

  it('renders OrdersListView with lazy form options and navigates detail params cleanly in OrdersShowView', async () => {
    const router = createDomainRouter()
    await router.push('/orders')
    await router.isReady()

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const requestedUrls: string[] = []
    server.events.on('request:start', ({ request }) => {
      requestedUrls.push(new URL(request.url).pathname)
    })

    const listWrapper = mount(OrdersListView, {
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })
    await waitForUi()

    // Users/Products select options remain lazy until create dialog opens
    expect(requestedUrls.some((p) => p.endsWith('/orders'))).toBe(true)
    expect(requestedUrls.some((p) => p.endsWith('/users'))).toBe(false)
    expect(requestedUrls.some((p) => p.endsWith('/products'))).toBe(false)

    const orderIds = Array.from(
      new Set(
        listWrapper
          .findAll('a[href^="/orders/"]')
          .map((a) => a.attributes('href')?.replace('/orders/', ''))
          .filter((v): v is string => Boolean(v)),
      ),
    )
    expect(orderIds.length).toBeGreaterThanOrEqual(2)
    listWrapper.unmount()

    const targetId = orderIds[0]!
    const secondId = orderIds[1]!
    const activeId = computed(() => targetId)
    const showWrapper = mount(OrdersShowView, {
      props: { id: activeId.value },
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })
    await vi.waitFor(() => {
      expect(showWrapper.text()).toContain(targetId)
    })
    await showWrapper.setProps({ id: secondId })
    await vi.waitFor(() => {
      expect(showWrapper.text()).toContain(secondId)
    })
    showWrapper.unmount()
  })

  it('opens OrdersListView create dialog with lazy options backfill and handles preview delete-cancel and status transition', async () => {
    const router = createDomainRouter()
    await router.push('/orders')
    await router.isReady()

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const requestedUrls: string[] = []
    server.events.on('request:start', ({ request }) => {
      requestedUrls.push(new URL(request.url).pathname)
    })

    const wrapper = mount(OrdersListView, {
      attachTo: document.body,
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })
    await waitForUi()

    const createBtn = wrapper.findAll('button').find((b) => b.text().includes(i18n.global.t('orders.createBtn')))
    expect(createBtn).toBeDefined()
    await createBtn!.trigger('click')

    await vi.waitFor(() => {
      expect(requestedUrls.some((p) => p.endsWith('/users'))).toBe(true)
      expect(requestedUrls.some((p) => p.endsWith('/products'))).toBe(true)
    })
    await waitForUi()

    const createDialog = document.body.querySelector('[role="dialog"]')
    expect(createDialog).not.toBeNull()
    const comboboxTexts = Array.from(createDialog!.querySelectorAll('button[role="combobox"]')).map(
      (el) => el.textContent?.trim() ?? '',
    )
    expect(comboboxTexts.length).toBeGreaterThanOrEqual(2)
    expect(comboboxTexts[0]).not.toBe('')
    expect(comboboxTexts[0]).not.toContain(i18n.global.t('orders.form.customerPlaceholder'))

    const cancelCreateBtn = Array.from(createDialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(i18n.global.t('actions.cancel')),
    )
    expect(cancelCreateBtn).toBeDefined()
    cancelCreateBtn!.click()
    await waitForUi()

    const previewButtons = wrapper.findAll(`button[aria-label="${i18n.global.t('orders.previewAction')}"]`)
    expect(previewButtons.length).toBeGreaterThan(0)
    await previewButtons[0]!.trigger('click')

    await vi.waitFor(() => {
      const sheet = document.body.querySelector('[role="dialog"]')
      expect(sheet).not.toBeNull()
      expect(sheet!.textContent).toContain(i18n.global.t('orders.preview.title'))
      expect(sheet!.textContent).toContain(i18n.global.t('actions.delete'))
    })

    const previewSheet = document.body.querySelector('[role="dialog"]')!
    const deleteBtn = Array.from(previewSheet.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(i18n.global.t('actions.delete')),
    )
    expect(deleteBtn).toBeDefined()
    deleteBtn!.click()
    await flushPromises()

    const confirmAlert = document.body.querySelector('[role="alertdialog"]')
    expect(confirmAlert).not.toBeNull()
    const cancelDeleteBtn = Array.from(confirmAlert!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(i18n.global.t('actions.cancel')),
    )
    expect(cancelDeleteBtn).toBeDefined()
    cancelDeleteBtn!.click()
    await flushPromises()

    // Preview sheet must remain open when delete confirmation is cancelled
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()

    const dialogButtons = Array.from(document.body.querySelectorAll('[role="dialog"] button'))
    const transitionTarget = ['paid', 'shipped', 'completed']
      .map((status) => {
        const label = i18n.global.t(`orders.detail.transitions.${status}`)
        const button = dialogButtons.find((b) => b.textContent?.includes(label)) as HTMLButtonElement | undefined
        return button ? { status, button } : undefined
      })
      .find((entry) => entry !== undefined)

    expect(transitionTarget).toBeDefined()
    transitionTarget!.button.click()
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain(
        i18n.global.t(`orders.status.${transitionTarget!.status}`),
      )
    })

    wrapper.unmount()
  })

  it('rolls back inline cell optimistic update on failure without duplicate error toasts', async () => {
    const router = createDomainRouter()
    await router.push('/categories')
    await router.isReady()

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const notifyErrorSpy = vi.spyOn(notify, 'error')

    try {
      const wrapper = mount(CategoriesListView, {
        attachTo: document.body,
        global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
      })
      await waitForUi()

      server.use(
        http.patch('*/v1/categories/:id', () =>
          HttpResponse.json({ code: 'INTERNAL_ERROR', message: 'Update failed' }, { status: 500 }),
        ),
      )

      const firstSwitch = wrapper.find('button[role="switch"]')
      expect(firstSwitch.exists()).toBe(true)
      const initialChecked = firstSwitch.attributes('aria-checked')

      await firstSwitch.trigger('click')
      await vi.waitFor(() => {
        expect(notifyErrorSpy).toHaveBeenCalledTimes(1)
      })
      expect(firstSwitch.attributes('aria-checked')).toBe(initialChecked)

      wrapper.unmount()
    } finally {
      notifyErrorSpy.mockRestore()
    }
  })
})
