import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import LoginCard from '@/features/auth/LoginCard.vue'
import type * as OverviewApiModule from '@/features/overview/api'
import type { OverviewResponse } from '@/features/overview/api'
import OverviewDashboard from '@/features/overview/OverviewDashboard.vue'
import OverviewRecentOrdersCard from '@/features/overview/OverviewRecentOrdersCard.vue'
import { useAuthStore } from '@/stores/auth'
import { m } from '@/paraglide/messages'

const { mockFetchOverview, mockToastSuccess } = vi.hoisted(() => ({
  mockFetchOverview: vi.fn<(range: string, signal?: AbortSignal) => Promise<OverviewResponse>>(),
  mockToastSuccess: vi.fn<(...args: unknown[]) => unknown>(),
}))

vi.mock('@/features/overview/api', async (importOriginal) => {
  const actual = await importOriginal<typeof OverviewApiModule>()
  return {
    ...actual,
    fetchOverview: mockFetchOverview,
  }
})

vi.mock('vue-sonner', () => ({
  toast: {
    success: mockToastSuccess,
    error: vi.fn<(...args: unknown[]) => unknown>(),
  },
}))

function createTestRouter(initialPath = '/login') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div>Home</div>' } },
      { path: '/login', component: { template: '<div>Login</div>' } },
      { path: '/otp-login', component: { template: '<div>OtpLogin</div>' } },
      { path: '/forgot-password', component: { template: '<div>ForgotPassword</div>' } },
      { path: '/orders', component: { template: '<div>Orders</div>' } },
      { path: '/orders/:id', component: { template: '<div>OrderDetail</div>' } },
      { path: '/products', component: { template: '<div>Products</div>' } },
      { path: '/users', component: { template: '<div>Users</div>' } },
    ],
  })
  return { router, initialPath }
}

function createOverviewSample(range: '7d' | '30d' | '90d'): OverviewResponse {
  return {
    range,
    kpis: {
      revenueCents: 186_400,
      revenueDeltaPct: 12.5,
      orderCount: 42,
      ordersDeltaPct: 8.2,
      activeProducts: 18,
      totalProducts: 24,
      activeUsers: 15,
      totalUsers: 20,
    },
    trend: [
      { date: '2026-11-20', revenueCents: 62000, orders: 12 },
      { date: '2026-11-21', revenueCents: 84000, orders: 16 },
    ],
    categoryDistribution: [{ category: '外设', revenueCents: 146000 }],
    recentOrders: [
      {
        id: 'ord_1',
        orderNo: 'ORD-2026-101',
        customerName: '王芳',
        status: 'paid',
        totalCents: 29900,
        createdAt: '2026-11-26T08:00:00Z',
      },
    ],
  }
}

describe('Features: auth & overview modules', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    mockFetchOverview.mockReset()
    mockToastSuccess.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('fills demo credentials, validates input, signs in, and redirects in LoginCard', async () => {
    const { router } = createTestRouter()
    await router.push('/login?redirect=/orders')
    await router.isReady()

    const authStore = useAuthStore()
    const signInSpy = vi.spyOn(authStore, 'signIn').mockResolvedValue({
      id: 'usr_1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
    })

    const wrapper = mount(LoginCard, {
      global: {
        plugins: [router],
      },
    })

    // Empty submit triggers validation without signing in
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(signInSpy).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('请输入有效的邮箱地址')

    // Click admin quick fill button
    const adminBtn = wrapper.findAll('button').find((b) => b.text().includes('管理员'))
    expect(adminBtn).toBeTruthy()
    await adminBtn!.trigger('click')
    await flushPromises()

    const inputs = wrapper.findAll('input')
    expect(inputs.length).toBeGreaterThanOrEqual(2)
    expect((inputs[0]!.element as HTMLInputElement).value).toBe('admin@example.com')
    expect((inputs[1]!.element as HTMLInputElement).value).toBe('Admin123!')

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(signInSpy).toHaveBeenCalledWith({
        email: 'admin@example.com',
        password: 'Admin123!',
        rememberMe: false,
      })
    })
    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/orders')
    })
    expect(mockToastSuccess).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('vue-admin:remembered-email')).toBeNull()
    wrapper.unmount()
  })

  it('persists remembered email when rememberMe is checked and links to forgot-password & otp-login', async () => {
    const { router } = createTestRouter()
    await router.push('/login?redirect=/orders')
    await router.isReady()

    const authStore = useAuthStore()
    const signInSpy = vi.spyOn(authStore, 'signIn').mockResolvedValue({
      id: 'usr_1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
    })

    const wrapper = mount(LoginCard, {
      global: {
        plugins: [router],
      },
    })

    const adminBtn = wrapper.findAll('button').find((b) => b.text().includes('管理员'))
    await adminBtn!.trigger('click')
    const checkbox = wrapper.find('[role="checkbox"]')
    expect(checkbox.exists()).toBe(true)
    await checkbox.trigger('click')
    await flushPromises()

    const links = wrapper.findAll('a')
    const forgotHref = links.find((a) => a.text().includes(m.auth_forgot_password()))?.attributes('href')
    const otpHref = links.find((a) => a.text().includes(m.auth_otp_login_entry()))?.attributes('href')
    expect(forgotHref).toContain('/forgot-password')
    expect(forgotHref).toContain('redirect=/orders')
    expect(otpHref).toContain('/otp-login')
    expect(otpHref).toContain('redirect=/orders')

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(signInSpy).toHaveBeenCalledWith({
        email: 'admin@example.com',
        password: 'Admin123!',
        rememberMe: true,
      })
    })
    expect(localStorage.getItem('vue-admin:remembered-email')).toBe('admin@example.com')
    wrapper.unmount()

    // Re-mounting LoginCard pre-fills remembered email and keeps rememberMe checked
    await router.push('/login')
    const secondWrapper = mount(LoginCard, {
      global: { plugins: [router] },
    })
    await flushPromises()
    expect((secondWrapper.findAll('input')[0]!.element as HTMLInputElement).value).toBe('admin@example.com')
    expect(secondWrapper.find('[role="checkbox"]').attributes('aria-checked')).toBe('true')

    // Unchecking Remember me clears localStorage immediately even without submitting
    await secondWrapper.find('[role="checkbox"]').trigger('click')
    await flushPromises()
    expect(localStorage.getItem('vue-admin:remembered-email')).toBeNull()
    secondWrapper.unmount()
  })

  it('renders empty state and recent order rows in OverviewRecentOrdersCard', async () => {
    const { router } = createTestRouter('/')
    await router.push('/')
    await router.isReady()

    const emptyWrapper = mount(OverviewRecentOrdersCard, {
      props: { orders: [], loading: false },
      global: { plugins: [router] },
    })
    expect(emptyWrapper.text()).toContain('暂无最近订单')
    emptyWrapper.unmount()

    const filledWrapper = mount(OverviewRecentOrdersCard, {
      props: {
        orders: createOverviewSample('30d').recentOrders,
        loading: false,
      },
      global: { plugins: [router] },
    })
    expect(filledWrapper.text()).toContain('ORD-2026-101')
    expect(filledWrapper.text()).toContain('王芳')
    filledWrapper.unmount()
  })

  it('loads overview metrics and refetches when range switches in OverviewDashboard', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const { router } = createTestRouter('/')
    await router.push('/')
    await router.isReady()

    mockFetchOverview.mockImplementation(async (r) => createOverviewSample(r as '7d' | '30d' | '90d'))

    const wrapper = mount(OverviewDashboard, {
      global: {
        plugins: [router, [VueQueryPlugin, { queryClient }]],
        stubs: {
          OverviewFulfillmentMapCard: { template: '<div data-test="map-stub" />' },
        },
      },
    })

    await vi.waitFor(() => {
      expect(mockFetchOverview).toHaveBeenCalledWith('30d', expect.any(AbortSignal))
    })
    await flushPromises()
    expect(wrapper.text()).toContain('ORD-2026-101')

    const range7dBtn = wrapper.findAll('button').find((b) => b.text().includes('近 7 天'))
    expect(range7dBtn).toBeTruthy()
    await range7dBtn!.trigger('click')

    await vi.waitFor(() => {
      expect(mockFetchOverview).toHaveBeenCalledWith('7d', expect.any(AbortSignal))
    })
    await flushPromises()
    wrapper.unmount()
  })

  it('surfaces ErrorAlert and retry handlers when OverviewDashboard query fails', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const { router } = createTestRouter('/')
    await router.push('/')
    await router.isReady()

    mockFetchOverview.mockRejectedValueOnce(new Error('Overview backend unavailable'))

    const wrapper = mount(OverviewDashboard, {
      global: {
        plugins: [router, [VueQueryPlugin, { queryClient }]],
        stubs: {
          OverviewFulfillmentMapCard: { template: '<div data-test="map-stub" />' },
        },
      },
    })

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Overview backend unavailable')
    })
    expect(wrapper.text()).toContain(m.actions_retry())
    wrapper.unmount()
  })
})
