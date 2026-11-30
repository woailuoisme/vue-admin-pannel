import { setupServer } from 'msw/node'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { http as httpClient } from '@/lib/http'
import { resetMockDatabase } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { useAuthStore } from '@/stores/auth'

const server = setupServer(...handlers)

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
beforeEach(async () => {
  setActivePinia(createPinia())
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
    const postSpy = vi.spyOn(httpClient, 'post')

    await Promise.all([freshStore.bootstrapSession(), freshStore.bootstrapSession()])

    expect(postSpy).toHaveBeenCalledTimes(1)
    expect(freshStore.isAuthenticated).toBe(true)
    expect(freshStore.bootstrapped).toBe(true)
    postSpy.mockRestore()
  })
})
