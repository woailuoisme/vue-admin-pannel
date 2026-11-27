import { Package } from '@lucide/vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AppCommandPalette, AppSidebarUserMenu, AppTopbar } from '@/components/layout'
import { resolveNavigationTree, type AppNavigationSchema } from '@/components/layout'
import { createResourcePlugin, defineResource, type DataProvider } from '@/components/resource'
import { SidebarProvider } from '@/components/ui/sidebar'
import DefaultLayout from '@/layouts/default.vue'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { i18n } from '@/locales'
import { useAuthStore } from '@/stores/auth'

function installMatchMediaMock() {
  if (typeof window.matchMedia !== 'function') {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList
  }
}

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div data-test="route-body">Overview</div>' } },
      { path: '/products', component: { template: '<div data-test="route-body">Products</div>' } },
      { path: '/login', component: { template: '<div data-test="route-body">Login</div>' } },
    ],
  })
}

function createSampleResource(
  getListSpy: (
    res: string,
    params: ListQueryParams,
    signal?: AbortSignal,
  ) => Promise<PaginatedResponse<unknown>>,
) {
  const resource = defineResource<{ id: string; name: string }>({
    name: 'products',
    meta: {
      groupKey: 'catalog',
      group: () => '商品目录',
      groupOrder: 10,
      order: 10,
      icon: Package,
      label: () => '商品管理',
      title: () => '商品管理',
    },
    globalSearch: {
      groupLabel: () => '商品',
      getTitle: (r) => r.name,
      getTo: (r) => `/products?search=${r.id}`,
    },
    table: { columns: () => [] },
  })

  const dataProvider: DataProvider = {
    getList: (res, params, signal) =>
      getListSpy(res, params, signal) as Promise<PaginatedResponse<never>>,
    getOne: async () => ({}) as never,
    create: async () => ({}) as never,
    update: async () => ({}) as never,
    deleteOne: async () => {},
  }

  return { resource, dataProvider }
}

beforeAll(() => {
  installMatchMediaMock()
})

describe('Modular layout shell (src/components/layout + default.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('renders breadcrumb section title and emits openCommand in AppTopbar', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const onOpenCommand = vi.fn<() => void>()
    const wrapper = mount(
      {
        components: { SidebarProvider, AppTopbar },
        template:
          '<SidebarProvider><AppTopbar section-title="商品管理" @open-command="onOpenCommand" /></SidebarProvider>',
        setup() {
          return { onOpenCommand }
        },
      },
      {
        global: { plugins: [i18n, router] },
      },
    )

    expect(wrapper.text()).toContain('商品管理')
    const searchBtn = wrapper.findAll('button').find((b) => b.text().includes('⌘K'))
    expect(searchBtn).toBeTruthy()
    await searchBtn!.trigger('click')
    expect(onOpenCommand).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('renders current user and clears cache + redirects to /login on signOut in AppSidebarUserMenu', async () => {
    const queryClient = new QueryClient()
    const clearSpy = vi.spyOn(queryClient, 'clear')
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const authStore = useAuthStore()
    authStore.user = {
      id: 'u1',
      name: 'Alice Admin',
      email: 'alice@example.com',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
    }
    const signOutSpy = vi.spyOn(authStore, 'signOut').mockResolvedValue()

    const wrapper = mount(
      {
        components: { SidebarProvider, AppSidebarUserMenu },
        template: '<SidebarProvider><AppSidebarUserMenu /></SidebarProvider>',
      },
      {
        attachTo: document.body,
        global: {
          plugins: [i18n, router, [VueQueryPlugin, { queryClient }]],
        },
      },
    )

    expect(wrapper.text()).toContain('Alice Admin')
    expect(wrapper.text()).toContain('alice@example.com')

    await wrapper.find('[data-sidebar="menu-button"]').trigger('click')
    await flushPromises()

    const signOutItem = Array.from(document.body.querySelectorAll('[role="menuitem"]')).find((el) =>
      el.textContent?.includes('退出'),
    ) as HTMLElement | undefined
    expect(signOutItem).toBeTruthy()
    signOutItem!.click()

    await vi.waitFor(() => {
      expect(signOutSpy).toHaveBeenCalledTimes(1)
      expect(clearSpy).toHaveBeenCalledTimes(1)
      expect(router.currentRoute.value.path).toBe('/login')
    })
    wrapper.unmount()
  })

  it('searches registered resources when opened and resets on close in AppCommandPalette', async () => {
    vi.useFakeTimers()
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const getListSpy = vi.fn<
      (res: string, params: ListQueryParams) => Promise<PaginatedResponse<unknown>>
    >(async () => ({
      items: [{ id: 'p1', name: 'Pro Keyboard' }],
      meta: { page: 1, pageSize: 4, total: 1, totalPages: 1 },
    }))
    const { resource, dataProvider } = createSampleResource(getListSpy)

    const wrapper = mount(AppCommandPalette, {
      props: {
        open: true,
        navItems: [{ title: '数据概览', to: '/', icon: Package, order: 0 }],
      },
      attachTo: document.body,
      global: {
        plugins: [i18n, router, createResourcePlugin({ dataProvider, resources: [resource] })],
      },
    })
    await flushPromises()

    const input = document.body.querySelector('[cmdk-input], input') as HTMLInputElement | null
    expect(input).toBeTruthy()
    input!.value = 'Keyboard'
    input!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()

    await vi.advanceTimersByTimeAsync(180)
    await flushPromises()

    expect(getListSpy).toHaveBeenCalledWith(
      'products',
      { page: 1, pageSize: 4, search: 'Keyboard' },
      expect.any(AbortSignal),
    )
    expect(document.body.textContent).toContain('Pro Keyboard')

    await wrapper.setProps({ open: false })
    await flushPromises()
    wrapper.unmount()
  })

  it('assembles sidebar, topbar, viewer banner, and router view in DefaultLayout', async () => {
    const queryClient = new QueryClient()
    const router = createTestRouter()
    await router.push('/products')
    await router.isReady()

    const getListSpy = vi.fn<() => Promise<PaginatedResponse<unknown>>>(async () => ({
      items: [],
      meta: { page: 1, pageSize: 4, total: 0, totalPages: 0 },
    }))
    const { resource, dataProvider } = createSampleResource(getListSpy)

    const authStore = useAuthStore()
    authStore.user = {
      id: 'u2',
      name: 'Viewer User',
      email: 'viewer@example.com',
      role: 'viewer',
      status: 'active',
      emailVerified: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
    }

    const wrapper = mount(DefaultLayout, {
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({ dataProvider, resources: [resource] }),
        ],
        stubs: {
          TopProgressBar: true,
        },
      },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('商品管理')
    expect(wrapper.text()).toContain('只读演示模式')
    expect(wrapper.find('[data-test="route-body"]').text()).toBe('Products')
    expect(wrapper.find('[data-slot="sidebar-inset"]').classes()).toContain('min-w-0')
    expect(wrapper.find('[data-slot="sidebar-inset"] main').classes()).toContain('min-w-0')

    authStore.user = { ...authStore.user, role: 'admin' }
    await flushPromises()
    expect(wrapper.text()).not.toContain('只读演示模式')
    wrapper.unmount()
  })

  it('supports collapsible sidebar branches, localStorage persistence, hierarchical breadcrumbs, and permission pruning', async () => {
    localStorage.clear()
    const queryClient = new QueryClient()
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div>Home</div>' } },
        { path: '/products', component: { template: '<div>Products</div>' } },
        { path: '/showcase/table', component: { template: '<div>ShowcaseTable</div>' } },
      ],
    })
    await router.push('/')
    await router.isReady()

    const getListSpy = vi.fn<() => Promise<PaginatedResponse<unknown>>>(async () => ({
      items: [],
      meta: { page: 1, pageSize: 4, total: 0, totalPages: 0 },
    }))
    const { resource, dataProvider } = createSampleResource(getListSpy)

    // 1. Permission pruning filters out denied resources and empty parent groups
    const testSchema: AppNavigationSchema = {
      groups: [
        {
          key: 'catalog',
          label: 'Catalog',
          items: [
            {
              id: 'catalog-parent',
              title: 'CatalogParent',
              children: [{ id: 'products', resource: 'products' }],
            },
          ],
        },
      ],
    }
    const deniedResult = resolveNavigationTree(testSchema, [resource], () => false)
    expect(deniedResult.groups).toHaveLength(0)

    const allowedResult = resolveNavigationTree(testSchema, [resource], () => true)
    expect(allowedResult.groups).toHaveLength(1)
    expect(allowedResult.groups[0]?.items[0]?.children[0]?.title).toBe('商品管理')

    // 2. Mount DefaultLayout at '/' -> showcase branch starts collapsed (defaultOpen: false)
    const authStore = useAuthStore()
    authStore.user = {
      id: 'u1',
      name: 'Admin',
      email: 'admin@example.com',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
    }

    const wrapper = mount(DefaultLayout, {
      attachTo: document.body,
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({ dataProvider, resources: [resource] }),
        ],
        stubs: { TopProgressBar: true },
      },
    })
    await flushPromises()

    const showcaseTrigger = wrapper.find('[data-nav-node="showcase-root"]')
    expect(showcaseTrigger.exists()).toBe(true)
    expect(wrapper.find('a[href="/showcase/table"]').exists()).toBe(false)

    // Click showcase trigger to expand & persist open state
    await showcaseTrigger.trigger('click')
    await flushPromises()
    expect(wrapper.find('a[href="/showcase/table"]').exists()).toBe(true)
    expect(localStorage.getItem('vue-admin:nav:open:v1')).toContain('"showcase-root":true')

    // Collapse back manually
    await showcaseTrigger.trigger('click')
    await flushPromises()
    expect(wrapper.find('a[href="/showcase/table"]').exists()).toBe(false)

    // Navigating to /showcase/table auto-expands parent branch and updates hierarchical breadcrumb
    await router.push('/showcase/table')
    await flushPromises()
    expect(wrapper.find('a[href="/showcase/table"]').exists()).toBe(true)
    expect(wrapper.find('header').text()).toContain('组件演示')
    expect(wrapper.find('header').text()).toContain('数据表格 Table')

    wrapper.unmount()
    localStorage.clear()
  })
})
