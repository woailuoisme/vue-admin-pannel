import { Package } from '@lucide/vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, NavigationFailureType } from 'vue-router'
import { BackToTop, NetworkStatusBanner } from '@/components/feedback'
import {
  AppCommandPalette,
  AppPreferencesActions,
  AppSidebar,
  AppSidebarUserMenu,
  AppTopbar,
  findNavBreadcrumbTrail,
  flattenNavLeafItems,
  isNavRouteActive,
  provideSidebarNav,
  resolveNavigationTree,
  THEME_PRESET_STORAGE_KEY,
  useAppNavigation,
  type AppNavigationSchema,
} from '@/components/layout'
import ProfilePreferencesTab from '@/features/profile/ProfilePreferencesTab.vue'
import { notify } from '@/components/notification'
import { SidebarProvider, useSidebar } from '@/components/ui/sidebar'
import DefaultLayout from '@/layouts/default.vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { i18n } from '@/locales'
import { caslPlugin, resetAbilityRules, updateAbilityRules } from '@/plugins/casl'
import { appScrollBehavior, scrollPageTopIfSamePath } from '@/router/scroll'
import { useAuthStore } from '@/stores/auth'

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
  searchSpy: (query: string, limit: number, signal?: AbortSignal) => Promise<Array<{ id: string; name: string }>>,
) {
  return defineResourceMeta<{ id: string; name: string }>({
    name: 'products',
    routes: { list: '/products' },
    meta: {
      icon: Package,
      label: () => '商品管理',
      title: () => '商品管理',
    },
    globalSearch: {
      groupLabel: () => '商品',
      search: searchSpy,
      getTitle: (r) => r.name,
      getTo: (r) => `/products?search=${r.id}`,
    },
  })
}

describe('Modular layout shell (src/components/layout + default.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    resetAbilityRules()
  })

  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
    resetAbilityRules()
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
    const searchBtn = wrapper.findAll('button').find((b) => b.text().includes('⌘K') || b.text().includes('Ctrl+K'))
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

    updateAbilityRules([{ action: 'list', subject: 'products' }])
    const searchSpy = vi.fn<
      (query: string, limit: number, signal?: AbortSignal) => Promise<Array<{ id: string; name: string }>>
    >(async () => [{ id: 'p1', name: 'Pro Keyboard' }])
    const resource = createSampleResource(searchSpy)

    const wrapper = mount(AppCommandPalette, {
      props: {
        open: true,
        navItems: [{ title: '数据概览', to: '/', icon: Package, order: 0 }],
        searchResources: [resource],
      },
      attachTo: document.body,
      global: {
        plugins: [i18n, router, caslPlugin],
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

    expect(searchSpy).toHaveBeenCalledWith('Keyboard', 4, expect.any(AbortSignal))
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

    updateAbilityRules([{ action: 'manage', subject: 'all' }])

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
        plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin],
        stubs: {
          TopProgressBar: true,
        },
      },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('产品管理')
    expect(wrapper.text()).toContain('只读演示模式')
    expect(wrapper.find('[data-test="route-body"]').text()).toBe('Products')
    expect(wrapper.find('[data-slot="sidebar-inset"]').classes()).toContain('min-w-0')
    expect(wrapper.find('[data-slot="sidebar-inset"] main').classes()).toContain('min-w-0')
    expect(wrapper.find('[data-slot="sidebar-inset"] main').classes()).toContain('[overflow-anchor:none]')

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

    const resource = createSampleResource(async () => [])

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
    updateAbilityRules([{ action: 'manage', subject: 'all' }])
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
        plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin],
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

  it('groups navigation leaves by module/account, prioritizes global search groups, and applies responsive dialog sizing', async () => {
    vi.useFakeTimers()
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    updateAbilityRules([{ action: 'list', subject: 'products' }])
    const searchSpy = vi.fn<() => Promise<Array<{ id: string; name: string }>>>(async () => [
      { id: 'p1', name: 'Pro Keyboard' },
    ])
    const resource = createSampleResource(searchSpy)

    const schema: AppNavigationSchema = {
      groups: [
        {
          key: 'main',
          items: [
            { id: 'overview', title: '数据概览', to: '/', icon: Package },
            {
              id: 'catalog',
              title: '商品中心',
              children: [{ id: 'products', resource: 'products' }],
            },
            {
              id: 'showcase',
              title: '组件演示',
              children: [{ id: 'showcase-table', title: '数据表格', to: '/products', icon: Package }],
            },
          ],
        },
      ],
      extraRoutes: [{ id: 'profile', title: '个人信息', to: '/login', icon: Package }],
    }

    const tree = resolveNavigationTree(schema, [resource], () => true)
    const navItems = flattenNavLeafItems(tree.groups, tree.extraRoutes)

    const wrapper = mount(AppCommandPalette, {
      props: {
        open: true,
        navItems,
        searchResources: [resource],
      },
      attachTo: document.body,
      global: {
        plugins: [i18n, router, caslPlugin],
      },
    })
    await flushPromises()

    const dialogEl = document.body.querySelector('[data-slot="dialog-content"]') as HTMLElement | null
    expect(dialogEl).toBeTruthy()
    expect(dialogEl!.className).toContain('max-w-[calc(100vw-1.5rem)]')
    expect(dialogEl!.className).toContain('sm:max-w-lg')
    expect(dialogEl!.className).toContain('md:max-w-xl')
    expect(dialogEl!.className).toContain('lg:max-w-2xl')
    expect(dialogEl!.className).not.toContain('sm:max-w-sm')

    const headingTexts = Array.from(document.body.querySelectorAll('[data-slot="command-group-heading"]')).map((el) =>
      el.textContent?.trim(),
    )
    expect(headingTexts).toEqual(['控制台模块1', '商品中心1', '组件演示1', '账户与通知1', '快捷操作6'])

    expect(document.body.querySelectorAll('[data-slot="command-separator"]').length).toBeGreaterThanOrEqual(4)
    const productItem = Array.from(document.body.querySelectorAll('[data-slot="command-item"]')).find((el) =>
      el.textContent?.includes('商品管理'),
    )
    expect(productItem?.textContent).not.toContain('商品中心')

    // When search keyword matches both a nav group ("商品管理" / "商品中心") and global search ("Pro Keyboard")
    const input = document.body.querySelector('[cmdk-input], input') as HTMLInputElement | null
    expect(input).toBeTruthy()
    input!.value = '商品'
    input!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(180)
    await flushPromises()

    const searchHeadings = Array.from(document.body.querySelectorAll('[data-slot="command-group-heading"]')).map((el) =>
      el.textContent?.trim(),
    )
    expect(searchHeadings).toEqual(['商品1', '商品中心1'])

    await wrapper.setProps({ open: false })
    await flushPromises()
    wrapper.unmount()
  })

  it('resets scroll on cross-route navigation, preserves same-path query scroll, and smooth-scrolls active sidebar re-clicks', async () => {
    const mockFromMatched = { matched: [{ path: '/orders' }] }
    const emptyFromMatched = { matched: [] }

    expect(
      appScrollBehavior({ path: '/', hash: '' } as never, { path: '/orders', ...mockFromMatched } as never, null),
    ).toEqual({
      top: 0,
      left: 0,
    })
    expect(
      appScrollBehavior({ path: '/', hash: '' } as never, { path: '/', ...emptyFromMatched } as never, null),
    ).toEqual({
      top: 0,
      left: 0,
    })
    expect(
      appScrollBehavior({ path: '/', hash: '' } as never, { path: '/orders', ...mockFromMatched } as never, {
        left: 0,
        top: 320,
      }),
    ).toEqual({
      left: 0,
      top: 320,
    })
    expect(
      appScrollBehavior(
        { path: '/', hash: '#recent' } as never,
        { path: '/orders', ...mockFromMatched } as never,
        null,
      ),
    ).toEqual({
      el: '#recent',
      behavior: 'smooth',
    })
    expect(
      appScrollBehavior({ path: '/orders', hash: '' } as never, { path: '/orders', ...mockFromMatched } as never, null),
    ).toBe(false)

    const scrollToSpy = vi.fn<(options?: ScrollToOptions) => void>()
    vi.stubGlobal('scrollTo', scrollToSpy)
    const originalScrollY = window.scrollY
    const originalMatchMedia = window.matchMedia
    let reduceMotion = false
    Object.defineProperty(window, 'scrollY', { value: 480, configurable: true })
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn<(query: string) => MediaQueryList>((query) => ({
        matches: query.includes('prefers-reduced-motion') ? reduceMotion : false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })),
    })

    try {
      scrollPageTopIfSamePath('/orders', '/')
      expect(scrollToSpy).not.toHaveBeenCalled()

      const router = createTestRouter()
      await router.push('/')
      await router.isReady()

      const navTree = resolveNavigationTree(
        {
          groups: [
            {
              key: 'main',
              items: [
                { id: 'overview', title: '数据概览', to: '/', icon: Package },
                { id: 'products', title: '商品管理', to: '/products', icon: Package },
              ],
            },
          ],
        },
        [],
        () => true,
      )

      const wrapper = mount(
        {
          components: { SidebarProvider, AppSidebar },
          template: '<SidebarProvider><AppSidebar :nav-groups="groups" /></SidebarProvider>',
          setup() {
            provideSidebarNav({
              isRouteActive: (to) => to === '/',
              isItemActive: () => false,
              isNodeOpen: () => false,
              setNodeOpen: () => {},
            })
            return { groups: navTree.groups }
          },
        },
        {
          global: {
            plugins: [i18n, router],
            stubs: { AppSidebarUserMenu: true },
          },
        },
      )
      await flushPromises()

      const overviewLink = wrapper.findAll('a').find((a) => a.text().includes('数据概览'))
      expect(overviewLink).toBeTruthy()
      await overviewLink!.trigger('click')
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })

      reduceMotion = true
      await overviewLink!.trigger('click')
      expect(scrollToSpy).toHaveBeenLastCalledWith({ top: 0, behavior: 'auto' })
      wrapper.unmount()
    } finally {
      Object.defineProperty(window, 'scrollY', { value: originalScrollY, configurable: true })
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      })
      vi.unstubAllGlobals()
    }
  })

  it('reveals BackToTop past threshold and scrolls to top while respecting reduced motion', async () => {
    const scrollToSpy = vi.fn<(options?: ScrollToOptions) => void>()
    vi.stubGlobal('scrollTo', scrollToSpy)
    const originalScrollTop = document.documentElement.scrollTop
    document.documentElement.scrollTop = 120

    let reduceMotion = false
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn<(query: string) => MediaQueryList>((query) => ({
        matches: query.includes('prefers-reduced-motion') ? reduceMotion : false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })),
    })

    try {
      const wrapper = mount(BackToTop, {
        global: { plugins: [i18n] },
      })
      await flushPromises()
      expect(wrapper.find('[data-slot="back-to-top"]').exists()).toBe(false)

      document.documentElement.scrollTop = 360
      window.dispatchEvent(new Event('scroll'))
      await flushPromises()

      const host = wrapper.find('[data-slot="back-to-top"]')
      expect(host.exists()).toBe(true)

      await host.find('button').trigger('click')
      expect(scrollToSpy).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' })
      wrapper.unmount()

      reduceMotion = true
      const reducedWrapper = mount(BackToTop, {
        props: { threshold: 100 },
        global: { plugins: [i18n] },
      })
      await flushPromises()
      await reducedWrapper.find('[data-slot="back-to-top"] button').trigger('click')
      expect(scrollToSpy).toHaveBeenLastCalledWith({ top: 0, behavior: 'auto' })
      reducedWrapper.unmount()
    } finally {
      document.documentElement.scrollTop = originalScrollTop
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      })
      vi.unstubAllGlobals()
    }
  })

  it('renders sticky frosted AppTopbar and toggles NetworkStatusBanner across offline/online transitions', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const topbarWrapper = mount(
      {
        components: { SidebarProvider, AppTopbar },
        template: '<SidebarProvider><AppTopbar section-title="概览" /></SidebarProvider>',
      },
      {
        global: { plugins: [i18n, router] },
      },
    )
    const header = topbarWrapper.find('header')
    expect(header.classes()).toContain('sticky')
    expect(header.classes()).toContain('top-0')
    expect(header.classes()).toContain('z-40')
    expect(header.classes()).toContain('backdrop-blur-md')
    expect(header.classes()).toContain('gap-2')
    expect(topbarWrapper.find('ol').classes()).toContain('flex-nowrap')
    expect(topbarWrapper.find('[data-slot="breadcrumb-page"]').classes()).toContain('truncate')
    const searchBtn = topbarWrapper.find('button[aria-label]')
    expect(searchBtn.classes()).toContain('max-sm:px-0!')
    topbarWrapper.unmount()

    // Auto-closes mobile sidebar when clicking a leaf link on viewports < 768px
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn<(query: string) => MediaQueryList>((query) => ({
        matches: query.includes('max-width'),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })),
    })

    const mobileNavTree = resolveNavigationTree(
      {
        groups: [{ key: 'main', items: [{ id: 'products', title: '商品管理', to: '/products', icon: Package }] }],
      },
      [],
      () => true,
    )
    let sidebarCtx!: ReturnType<typeof useSidebar>
    const MobileSidebarCapture = {
      template: '<div />',
      setup() {
        sidebarCtx = useSidebar()
        return {}
      },
    }
    const mobileWrapper = mount(
      {
        components: { SidebarProvider, AppSidebar, MobileSidebarCapture },
        template: '<SidebarProvider><MobileSidebarCapture /><AppSidebar :nav-groups="groups" /></SidebarProvider>',
        setup() {
          provideSidebarNav({
            isRouteActive: () => false,
            isItemActive: () => false,
            isNodeOpen: () => false,
            setNodeOpen: () => {},
          })
          return { groups: mobileNavTree.groups }
        },
      },
      {
        attachTo: document.body,
        global: {
          plugins: [i18n, router],
          stubs: { AppSidebarUserMenu: true },
        },
      },
    )
    await flushPromises()
    sidebarCtx!.setOpenMobile(true)
    await flushPromises()
    const productLink = Array.from(document.body.querySelectorAll('a')).find((a) => a.textContent?.includes('商品管理'))
    expect(productLink).toBeTruthy()
    productLink!.click()
    await flushPromises()
    expect(sidebarCtx?.openMobile.value).toBe(false)
    mobileWrapper.unmount()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    })

    let onlineState = true
    const originalOnLineDesc = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine')
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => onlineState,
    })

    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue()

    try {
      const bannerWrapper = mount(NetworkStatusBanner, {
        global: {
          plugins: [i18n, [VueQueryPlugin, { queryClient }]],
        },
      })
      await flushPromises()
      expect(bannerWrapper.find('[data-slot="network-status-banner"]').exists()).toBe(false)

      onlineState = false
      window.dispatchEvent(new Event('offline'))
      await flushPromises()
      expect(bannerWrapper.text()).toContain(i18n.global.t('network.offlineTitle'))

      onlineState = true
      window.dispatchEvent(new Event('online'))
      await flushPromises()
      expect(bannerWrapper.text()).toContain(i18n.global.t('network.restored'))

      const refreshBtn = bannerWrapper
        .findAll('button')
        .find((b) => b.text().includes(i18n.global.t('network.refreshNow')))
      expect(refreshBtn).toBeTruthy()
      await refreshBtn!.trigger('click')
      await flushPromises()
      expect(invalidateSpy).toHaveBeenCalledWith({ refetchType: 'active' })
      expect(bannerWrapper.find('[data-slot="network-status-banner"]').exists()).toBe(false)
      bannerWrapper.unmount()
    } finally {
      if (originalOnLineDesc) {
        Object.defineProperty(navigator, 'onLine', originalOnLineDesc)
      } else {
        delete (navigator as unknown as Record<string, unknown>).onLine
      }
      vi.restoreAllMocks()
    }
  })

  it('reactively updates AppCommandPalette searchResources, renders shadcn Empty state, and keeps duplicate item values distinct', async () => {
    vi.useFakeTimers()
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/products', component: { template: '<div />' } },
        { path: '/orders', component: { template: '<div />' } },
      ],
    })
    await router.push('/')
    await router.isReady()

    updateAbilityRules([{ action: 'list', subject: 'products' }])
    const searchSpy = vi.fn<
      (query: string, limit: number, signal?: AbortSignal) => Promise<Array<{ id: string; name: string }>>
    >(async (q) => (q.includes('Updated') ? [{ id: 'p9', name: 'Updated Resource Match' }] : []))
    const resource = createSampleResource(searchSpy)

    let isOpen = true
    const wrapper = mount(AppCommandPalette, {
      props: {
        open: isOpen,
        'onUpdate:open': (val: boolean) => {
          isOpen = val
          void wrapper.setProps({ open: val })
        },
        navItems: [
          { id: 'dup-1', title: '同名页面', to: '/products', icon: Package, order: 0 },
          { id: 'dup-2', title: '同名页面', to: '/orders', icon: Package, order: 1 },
        ],
        searchResources: [],
      },
      attachTo: document.body,
      global: {
        plugins: [i18n, router, caslPlugin],
      },
    })
    await flushPromises()

    // Selecting the second item with an identical visible label should navigate to /orders, not /products
    const commandItems = Array.from(document.body.querySelectorAll('[data-slot="command-item"]')) as HTMLElement[]
    const secondDup = commandItems.find((el) => el.textContent?.includes('同名页面') && el !== commandItems[0])
    expect(secondDup).toBeTruthy()
    secondDup!.click()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/orders')
    expect(isOpen).toBe(false)

    // Reopen and update :search-resources dynamically
    await wrapper.setProps({ open: true, searchResources: [resource] })
    await flushPromises()

    const input = document.body.querySelector('[cmdk-input], input') as HTMLInputElement | null
    expect(input).toBeTruthy()
    input!.value = 'Updated'
    input!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(180)
    await flushPromises()

    expect(searchSpy).toHaveBeenCalledWith('Updated', 4, expect.any(AbortSignal))
    expect(document.body.textContent).toContain('Updated Resource Match')

    // Query with no matches renders shadcn-vue Empty primitive
    input!.value = 'zzzz-non-matching-query'
    input!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(180)
    await flushPromises()

    const emptyRoot = document.body.querySelector('[data-slot="command-empty"]')
    expect(emptyRoot).toBeTruthy()
    expect(emptyRoot?.getAttribute('data-slot')).toBe('command-empty')
    expect(emptyRoot?.querySelector('[data-slot="empty-title"]')?.textContent).toContain(
      i18n.global.t('nav.commandEmpty'),
    )

    await wrapper.setProps({ open: false })
    await flushPromises()
    wrapper.unmount()
  })

  it('strips query/hash in isNavRouteActive, avoids false actions.view fallback on non-detail subpages, and surfaces signOut navigation failures', async () => {
    expect(isNavRouteActive('/products', '/products?status=active#top')).toBe(true)
    expect(isNavRouteActive('/products/123', '/products?status=active')).toBe(true)
    expect(isNavRouteActive('/', '/?tab=overview')).toBe(true)
    expect(isNavRouteActive('/products', '/?tab=overview')).toBe(false)
    expect(isNavRouteActive('/legacy/123', '/orders', ['/legacy?foo=1'])).toBe(true)

    const schema: AppNavigationSchema = {
      groups: [
        {
          key: 'sales',
          items: [{ id: 'orders', title: '订单管理', to: '/orders?tab=all', icon: Package }],
        },
      ],
    }
    const tree = resolveNavigationTree(schema, [], () => true)
    expect(findNavBreadcrumbTrail(tree.groups, [], '/orders', '查看').map((b) => b.title)).toEqual(['订单管理'])
    expect(findNavBreadcrumbTrail(tree.groups, [], '/orders/ord_1', 'ord_1').map((b) => b.title)).toEqual([
      '订单管理',
      'ord_1',
    ])

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/orders', component: { template: '<div />' } },
        { path: '/orders/create', component: { template: '<div />' } },
        { path: '/orders/:id', component: { template: '<div />' } },
        { path: '/login', component: { template: '<div />' } },
      ],
    })
    await router.push('/orders/create')
    await router.isReady()

    let nav!: ReturnType<typeof useAppNavigation>
    const NavProbe = {
      template: '<div />',
      setup() {
        nav = useAppNavigation({
          schema: {
            groups: [
              {
                key: 'sales',
                items: [{ id: 'orders', title: '订单管理', to: '/orders', icon: Package }],
              },
            ],
          },
          resources: [],
          can: () => true,
        })
        return {}
      },
    }
    const navWrapper = mount(NavProbe, {
      global: { plugins: [i18n, router] },
    })
    expect(nav.breadcrumbs.value.map((b) => b.title)).toEqual(['订单管理'])
    expect(nav.activeSectionTitle.value).toBe('订单管理')

    await router.push('/orders/ord-77')
    await flushPromises()
    expect(nav.breadcrumbs.value.map((b) => b.title)).toEqual(['订单管理', 'ord-77'])
    navWrapper.unmount()

    // AppSidebarUserMenu reports non-ignored NavigationFailure from router.push('/login')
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
    vi.spyOn(authStore, 'signOut').mockResolvedValue()
    const notifyErrorSpy = vi.spyOn(notify, 'error').mockImplementation(() => '')
    const pushError = Object.assign(new Error('Guard blocked'), {
      type: NavigationFailureType.aborted << 4,
      from: router.currentRoute.value,
      to: router.resolve('/login'),
    })
    vi.spyOn(router, 'push').mockResolvedValueOnce(pushError as never)

    const menuWrapper = mount(
      {
        components: { SidebarProvider, AppSidebarUserMenu },
        template: '<SidebarProvider><AppSidebarUserMenu /></SidebarProvider>',
      },
      {
        attachTo: document.body,
        global: {
          plugins: [i18n, router, [VueQueryPlugin, { queryClient: new QueryClient() }]],
        },
      },
    )
    await menuWrapper.find('[data-sidebar="menu-button"]').trigger('click')
    await flushPromises()

    const signOutItem = Array.from(document.body.querySelectorAll('[role="menuitem"]')).find((el) =>
      el.textContent?.includes('退出'),
    ) as HTMLElement | undefined
    expect(signOutItem).toBeTruthy()
    signOutItem!.click()
    await vi.waitFor(() => {
      expect(notifyErrorSpy).toHaveBeenCalledWith('Guard blocked')
    })
    menuWrapper.unmount()
  })

  it('switches and syncs theme CSS presets across AppPreferencesActions and ProfilePreferencesTab', async () => {
    localStorage.setItem(THEME_PRESET_STORAGE_KEY, 'invalid-preset')

    const Host = {
      components: { AppPreferencesActions, ProfilePreferencesTab },
      template: '<div><AppPreferencesActions /><ProfilePreferencesTab /></div>',
    }
    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [i18n] },
    })
    await flushPromises()

    try {
      // Invalid persisted preset safely falls back to default (no data-theme attribute)
      expect(document.documentElement.hasAttribute('data-theme')).toBe(false)

      // Switch via ProfilePreferencesTab ToggleGroup -> updates data-theme & persists
      await wrapper.get('[data-theme-preset="claude"]').trigger('click')
      await flushPromises()
      expect(document.documentElement.dataset.theme).toBe('claude')
      expect(localStorage.getItem(THEME_PRESET_STORAGE_KEY)).toBe('claude')

      // Switch via AppPreferencesActions DropdownMenu -> updates data-theme & syncs back
      await wrapper.get('[data-test="theme-preset-trigger"]').trigger('click')
      await flushPromises()
      const twitterItem = document.body.querySelector('[data-theme-option="twitter"]') as HTMLElement | null
      expect(twitterItem).not.toBeNull()
      twitterItem!.click()
      await flushPromises()
      expect(document.documentElement.dataset.theme).toBe('twitter')
      expect(localStorage.getItem(THEME_PRESET_STORAGE_KEY)).toBe('twitter')

      // Returning to default removes data-theme cleanly
      await wrapper.get('[data-theme-preset="default"]').trigger('click')
      await flushPromises()
      expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    } finally {
      document.documentElement.removeAttribute('data-theme')
      document.documentElement.classList.remove('dark')
      wrapper.unmount()
    }
  })
})
