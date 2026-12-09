import { flushPromises, mount } from '@vue/test-utils'
import { setupServer } from 'msw/node'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import EmailOtpLoginCard from '@/features/auth/EmailOtpLoginCard.vue'
import ForgotPasswordCard from '@/features/auth/ForgotPasswordCard.vue'
import { resetMockDatabase, usersCollection } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { wireAuthRuntime } from '@/plugins/auth-runtime'
import { m } from '@/paraglide/messages'
import { useAuthStore } from '@/stores/auth'

const { mockToastSuccess, mockToastError } = vi.hoisted(() => ({
  mockToastSuccess: vi.fn<(...args: unknown[]) => unknown>(),
  mockToastError: vi.fn<(...args: unknown[]) => unknown>(),
}))

vi.mock('vue-sonner', () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
  },
}))

const server = setupServer(...handlers)
let teardownAuthRuntime: (() => void) | null = null

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  teardownAuthRuntime?.()
  teardownAuthRuntime = null
  server.resetHandlers()
})
afterAll(() => server.close())

function createAuthRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div>Home</div>' } },
      { path: '/orders', component: { template: '<div>Orders</div>' } },
      { path: '/login', component: { template: '<div>Login</div>' } },
      { path: '/otp-login', component: { template: '<div>OtpLogin</div>' } },
      { path: '/forgot-password', component: { template: '<div>ForgotPassword</div>' } },
    ],
  })
}

describe('Auth Email OTP pages', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    teardownAuthRuntime = wireAuthRuntime({ authStore: useAuthStore() })
    resetAuthAndIdempotencyState()
    await resetMockDatabase()
    mockToastSuccess.mockReset()
    mockToastError.mockReset()
  })

  it('completes 3-step forgot password OTP flow and redirects back to /login', async () => {
    const router = createAuthRouter()
    await router.push('/forgot-password?redirect=/orders')
    await router.isReady()

    const wrapper = mount(ForgotPasswordCard, {
      global: { plugins: [router] },
    })

    // Step 1: quick fill admin email & send OTP
    const adminBtn = wrapper.findAll('button').find((b) => b.text().includes(m.auth_demo_admin()))
    expect(adminBtn).toBeTruthy()
    await adminBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain(m.auth_otp_demo_fill())
    })

    // Step 2: auto-fill demo OTP and verify
    const fillOtpBtn = wrapper.findAll('button').find((b) => b.text().includes(m.auth_otp_demo_fill()))
    expect(fillOtpBtn).toBeTruthy()
    await fillOtpBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain(m.auth_reset_password_submit())
    })

    // Step 3: set matching new password
    const pwdInputs = wrapper.findAll('input[type="password"]')
    expect(pwdInputs).toHaveLength(2)
    await pwdInputs[0]!.setValue('AdminNew789!')
    await pwdInputs[1]!.setValue('AdminNew789!')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(router.currentRoute.value.path).toBe('/login')
    })
    expect(router.currentRoute.value.query.email).toBe('admin@example.com')
    expect(router.currentRoute.value.query.redirect).toBe('/orders')
    expect(mockToastSuccess).toHaveBeenCalledWith(m.auth_reset_password_success())

    // Verify new password works via authStore
    const authStore = useAuthStore()
    const signedIn = await authStore.signIn({
      email: 'admin@example.com',
      password: 'AdminNew789!',
    })
    expect(signedIn.email).toBe('admin@example.com')
    wrapper.unmount()
  })

  it('completes passwordless Email OTP sign-in with rememberMe and redirects', async () => {
    const router = createAuthRouter()
    await router.push('/otp-login?redirect=/orders')
    await router.isReady()

    const wrapper = mount(EmailOtpLoginCard, {
      global: { plugins: [router] },
    })

    const viewerBtn = wrapper.findAll('button').find((b) => b.text().includes(m.auth_demo_viewer()))
    await viewerBtn!.trigger('click')
    await wrapper.find('[role="checkbox"]').trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain(m.auth_otp_demo_fill())
    })

    const fillOtpBtn = wrapper.findAll('button').find((b) => b.text().includes(m.auth_otp_demo_fill()))
    await fillOtpBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/orders')
    })

    const authStore = useAuthStore()
    expect(authStore.isAuthenticated).toBe(true)
    expect(authStore.user?.email).toBe('viewer@example.com')
    expect(localStorage.getItem('vue-admin:remembered-email')).toBe('viewer@example.com')
    expect(localStorage.getItem('vue-admin:mock-refresh-user')).toBeTruthy()
    wrapper.unmount()
  })

  it('supports changing email, resending after 60s cooldown, and avoids duplicate toast on 403 resend', async () => {
    vi.useFakeTimers()
    const router = createAuthRouter()
    await router.push('/otp-login')
    await router.isReady()

    const wrapper = mount(EmailOtpLoginCard, {
      global: { plugins: [router] },
    })

    const adminBtn = wrapper.findAll('button').find((b) => b.text().includes(m.auth_demo_admin()))
    await adminBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain(m.auth_otp_demo_hint({ code: '' }).split('：')[0]!)
    })

    // Resend button is initially disabled with countdown
    const resendBtn = () =>
      wrapper.findAll('button').find((b) => b.text().includes('60s') || b.text().includes(m.auth_resend_otp()))
    expect(resendBtn()?.attributes('disabled')).toBeDefined()

    // Change email returns to Step 1
    const changeBtn = wrapper.findAll('button').find((b) => b.text().includes(m.auth_otp_change_email()))
    expect(changeBtn).toBeTruthy()
    await changeBtn!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain(m.auth_send_otp_submit())

    // Advance past 60s cooldown, send as viewer, then ban viewer and resend -> single 403 toast
    vi.advanceTimersByTime(61_000)
    const viewerBtn = wrapper.findAll('button').find((b) => b.text().includes(m.auth_demo_viewer()))
    await viewerBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain(m.auth_otp_demo_fill())
    })

    vi.advanceTimersByTime(61_000)
    await flushPromises()
    expect(resendBtn()?.attributes('disabled')).toBeUndefined()

    await usersCollection.update((q) => q.where({ email: 'viewer@example.com' }), {
      data(draft) {
        draft.status = 'banned'
      },
    })

    mockToastError.mockClear()
    await resendBtn()!.trigger('click')
    await vi.waitFor(() => {
      expect(mockToastError).toHaveBeenCalledTimes(1)
    })

    wrapper.unmount()
  })
})
