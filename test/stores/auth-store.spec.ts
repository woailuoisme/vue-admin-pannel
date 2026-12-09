import { setupServer } from 'msw/node'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { resetPasswordWithOtp, sendEmailOtp, verifyEmailOtp } from '@/features/auth/api'
import { isApiError } from '@/lib/api-error'
import { http as httpClient } from '@/lib/http'
import { resetMockDatabase, usersCollection } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { wireAuthRuntime } from '@/plugins/auth-runtime'
import { useAuthStore } from '@/stores/auth'

const server = setupServer(...handlers)
let teardownAuthRuntime: (() => void) | null = null

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  teardownAuthRuntime?.()
  teardownAuthRuntime = null
  server.resetHandlers()
})
beforeEach(async () => {
  setActivePinia(createPinia())
  teardownAuthRuntime = wireAuthRuntime({ authStore: useAuthStore() })
  resetAuthAndIdempotencyState()
  await resetMockDatabase()
})
afterAll(() => server.close())

describe('useAuthStore', () => {
  it('signs in, keeps token in memory, refreshes session, and signs out', async () => {
    const store = useAuthStore()
    expect(store.isAuthenticated).toBe(false)

    const user = await store.signIn({
      email: 'admin@example.com',
      password: 'Admin123!',
    })

    expect(user.role).toBe('admin')
    expect(store.isAuthenticated).toBe(true)
    expect(store.isAdmin).toBe(true)
    expect(store.accessToken).toMatch(/^atk_/)

    const oldToken = store.accessToken
    const nextToken = await store.refreshSession()
    expect(nextToken).toMatch(/^atk_/)
    expect(nextToken).not.toBe(oldToken)

    await store.signOut()
    expect(store.isAuthenticated).toBe(false)
    expect(store.accessToken).toBeNull()
  })

  it('coalesces concurrent bootstrapSession calls into a single refresh request', async () => {
    const initialStore = useAuthStore()
    await initialStore.signIn({
      email: 'admin@example.com',
      password: 'Admin123!',
    })

    // Simulate a fresh app mount (new Pinia store) while refresh session persists
    setActivePinia(createPinia())
    const freshStore = useAuthStore()
    teardownAuthRuntime?.()
    teardownAuthRuntime = wireAuthRuntime({ authStore: freshStore })
    const postSpy = vi.spyOn(httpClient, 'post')

    await Promise.all([freshStore.bootstrapSession(), freshStore.bootstrapSession()])

    expect(postSpy).toHaveBeenCalledTimes(1)
    expect(freshStore.isAuthenticated).toBe(true)
    expect(freshStore.bootstrapped).toBe(true)
    postSpy.mockRestore()
  })

  it('switches refresh session storage between sessionStorage and localStorage based on rememberMe', async () => {
    const store = useAuthStore()

    await store.signIn({
      email: 'admin@example.com',
      password: 'Admin123!',
      rememberMe: false,
    })
    expect(sessionStorage.getItem('vue-admin:mock-refresh-user')).toBeTruthy()
    expect(localStorage.getItem('vue-admin:mock-refresh-user')).toBeNull()

    await store.signIn({
      email: 'admin@example.com',
      password: 'Admin123!',
      rememberMe: true,
    })
    expect(localStorage.getItem('vue-admin:mock-refresh-user')).toBeTruthy()
    expect(sessionStorage.getItem('vue-admin:mock-refresh-user')).toBeNull()

    await store.signOut()
    expect(localStorage.getItem('vue-admin:mock-refresh-user')).toBeNull()
    expect(sessionStorage.getItem('vue-admin:mock-refresh-user')).toBeNull()
  })

  it('supports Email OTP password reset and passwordless sign-in flows with rate limit, lock, TTL, banned, and error handling', async () => {
    const store = useAuthStore()

    // Unregistered email fails with 422
    await expect(sendEmailOtp({ email: 'missing@example.com', purpose: 'reset-password' })).rejects.toThrow(
      /Validation failed|该邮箱尚未注册/,
    )

    // Send reset OTP
    const sentReset = await sendEmailOtp({
      email: 'viewer@example.com',
      purpose: 'reset-password',
    })
    expect(sentReset.debugOtp).toMatch(/^\d{6}$/)
    expect(sentReset.cooldownSeconds).toBe(60)

    // Immediate resend hits 429 rate limit with Retry-After header
    const rateLimitError = await sendEmailOtp({ email: 'viewer@example.com', purpose: 'reset-password' }).catch(
      (error: unknown) => error,
    )
    expect(isApiError(rateLimitError)).toBe(true)
    expect(rateLimitError).toMatchObject({ status: 429 })
    expect((rateLimitError as { retryAfter?: number }).retryAfter).toBeGreaterThan(0)

    // 5 wrong attempts lock the OTP while preserving the 60s resend cooldown
    await Promise.all(
      Array.from({ length: 4 }, () =>
        expect(
          verifyEmailOtp({ email: 'viewer@example.com', otp: '000000', purpose: 'reset-password' }),
        ).rejects.toMatchObject({
          status: 422,
          errors: { otp: [expect.stringMatching(/验证码不正确/)] },
        }),
      ),
    )
    await expect(
      verifyEmailOtp({ email: 'viewer@example.com', otp: '000000', purpose: 'reset-password' }),
    ).rejects.toMatchObject({
      status: 422,
      errors: { otp: [expect.stringMatching(/验证码错误次数过多/)] },
    })

    // Locked OTP rejects even the original code and cannot bypass cooldown immediately
    await expect(
      verifyEmailOtp({ email: 'viewer@example.com', otp: sentReset.debugOtp!, purpose: 'reset-password' }),
    ).rejects.toMatchObject({
      status: 422,
      errors: { otp: [expect.stringMatching(/验证码错误次数过多/)] },
    })
    await expect(sendEmailOtp({ email: 'viewer@example.com', purpose: 'reset-password' })).rejects.toThrow(
      /发送过于频繁/,
    )

    // Advance past 60s cooldown to send a fresh OTP, then verify TTL expiry after 5 minutes
    vi.useFakeTimers()
    vi.advanceTimersByTime(61_000)
    const freshReset = await sendEmailOtp({
      email: 'viewer@example.com',
      purpose: 'reset-password',
    })
    vi.advanceTimersByTime(5 * 60 * 1000 + 1000)
    await expect(
      verifyEmailOtp({ email: 'viewer@example.com', otp: freshReset.debugOtp!, purpose: 'reset-password' }),
    ).rejects.toMatchObject({
      status: 422,
      errors: { otp: [expect.stringMatching(/验证码已过期或不存在/)] },
    })

    // Re-send and complete reset
    const activeReset = await sendEmailOtp({
      email: 'viewer@example.com',
      purpose: 'reset-password',
    })
    const verified = await verifyEmailOtp({
      email: 'viewer@example.com',
      otp: activeReset.debugOtp!,
      purpose: 'reset-password',
    })
    expect(verified.verified).toBe(true)
    expect(verified.resetToken).toMatch(/^rst_/)

    // Invalid resetToken returns 422 with field errors (ApiError.isValidationError === true)
    const invalidTokenError = await resetPasswordWithOtp({
      email: 'viewer@example.com',
      resetToken: 'rst_invalid',
      newPassword: 'ViewerNew456!',
    }).catch((error: unknown) => error)
    expect(isApiError(invalidTokenError)).toBe(true)
    expect(invalidTokenError).toMatchObject({
      isValidationError: true,
      errors: {
        resetToken: [expect.any(String)],
      },
    })

    await resetPasswordWithOtp({
      email: 'viewer@example.com',
      resetToken: verified.resetToken!,
      newPassword: 'ViewerNew456!',
    })

    // Old password fails; new password succeeds
    await expect(store.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })).rejects.toThrow(
      /邮箱或密码错误/,
    )

    const signedInUser = await store.signIn({
      email: 'viewer@example.com',
      password: 'ViewerNew456!',
    })
    expect(signedInUser.email).toBe('viewer@example.com')
    await store.signOut()

    // Banned user receives 403 USER_BANNED on OTP send
    await usersCollection.update((q) => q.where({ email: 'viewer@example.com' }), {
      data(draft) {
        draft.status = 'banned'
      },
    })
    await expect(sendEmailOtp({ email: 'viewer@example.com', purpose: 'sign-in' })).rejects.toThrow(/已被封禁/)

    // Passwordless Email OTP: verify(sign-in) does not consume OTP before signInWithEmailOtp
    const sentLogin = await sendEmailOtp({
      email: 'admin@example.com',
      purpose: 'sign-in',
    })
    expect(sentLogin.debugOtp).toMatch(/^\d{6}$/)

    const verifiedLogin = await verifyEmailOtp({
      email: 'admin@example.com',
      otp: sentLogin.debugOtp!,
      purpose: 'sign-in',
    })
    expect(verifiedLogin.verified).toBe(true)

    const otpUser = await store.signInWithEmailOtp({
      email: 'admin@example.com',
      otp: sentLogin.debugOtp!,
      rememberMe: true,
    })
    expect(otpUser.role).toBe('admin')
    expect(store.isAuthenticated).toBe(true)
    expect(localStorage.getItem('vue-admin:mock-refresh-user')).toBeTruthy()
  })

  it('wires auth failure redirect via wireAuthRuntime and tears down cleanly', async () => {
    const store = useAuthStore()
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/products', component: { template: '<div />' } },
        { path: '/login', component: { template: '<div />' }, meta: { public: true } },
      ],
    })
    await router.push('/products?page=2')
    await router.isReady()

    await store.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    expect(store.isAuthenticated).toBe(true)

    teardownAuthRuntime?.()
    teardownAuthRuntime = wireAuthRuntime({ authStore: store, router })

    // Force both access request and refresh to return 401 so onAuthFailure fires
    const { http: mswHttp, HttpResponse } = await import('msw')
    server.use(
      mswHttp.get('/v1/categories', () =>
        HttpResponse.json({ code: 'UNAUTHORIZED', message: 'Expired' }, { status: 401 }),
      ),
      mswHttp.post('/v1/auth/refresh', () =>
        HttpResponse.json({ code: 'UNAUTHORIZED', message: 'Expired' }, { status: 401 }),
      ),
    )

    await expect(httpClient.get('/categories')).rejects.toThrow('Expired')
    await vi.waitFor(() => {
      expect(router.currentRoute.value.path).toBe('/login')
    })
    expect(router.currentRoute.value.query.redirect).toBe('/products?page=2')
    expect(store.isAuthenticated).toBe(false)

    teardownAuthRuntime?.()
    teardownAuthRuntime = null
  })
})
