import { defineComponent } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import RealtimeStatusBadge from '@/components/layout/RealtimeStatusBadge.vue'
import { resetInboxNotifications, useNotificationCenter } from '@/components/notification'
import {
  acquireChannelSubscription,
  clearRecentRealtimeMessages,
  connectRealtime,
  resetRealtimeClient,
  resolveCentrifugeEndpoint,
  setRealtimeEndpointOverride,
  useChannelSubscription,
  useRealtime,
} from '@/composables/useRealtime'
import { useRealtimeBridge } from '@/composables/useRealtimeBridge'
import { publishViaDevProxy } from '@/features/showcase/realtime/dev-publish'
import RealtimeShowcaseView from '@/features/showcase/realtime/RealtimeShowcaseView.vue'
import { resetMockDatabase } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { wireAuthRuntime } from '@/plugins/auth-runtime'
import { useAuthStore } from '@/stores/auth'

const fakeEnv = vi.hoisted(() => {
  type Handler = (...args: unknown[]) => void
  class FakeEmitter {
    private map = new Map<string, Set<Handler>>()
    on(event: string, fn: Handler) {
      let set = this.map.get(event)
      if (!set) {
        set = new Set()
        this.map.set(event, set)
      }
      set.add(fn)
      return this
    }
    emit(event: string, ...args: unknown[]) {
      for (const fn of this.map.get(event) ?? []) {
        fn(...args)
      }
      return true
    }
    removeAllListeners() {
      this.map.clear()
      return this
    }
  }

  class FakeSubscription extends FakeEmitter {
    channel: string
    options?: { getToken?: (ctx: { channel: string }) => Promise<string> }
    state = 'unsubscribed'
    historyMock = vi.fn<() => Promise<{ publications: Array<{ offset: number; data: unknown }> }>>(async () => ({
      publications: [{ offset: 5, data: { replay: true } }],
    }))
    constructor(channel: string, options?: { getToken?: (ctx: { channel: string }) => Promise<string> }) {
      super()
      this.channel = channel
      this.options = options
    }
    subscribe() {
      this.state = 'subscribed'
      this.emit('state', { newState: 'subscribed', oldState: 'unsubscribed' })
    }
    unsubscribe() {
      this.state = 'unsubscribed'
      this.emit('state', { newState: 'unsubscribed', oldState: 'subscribed' })
    }
    history() {
      return this.historyMock()
    }
  }

  const createdSubs: FakeSubscription[] = []
  const instances: FakeCentrifuge[] = []

  class FakeCentrifuge extends FakeEmitter {
    endpoint: string
    options?: { getToken?: () => Promise<string> }
    state = 'disconnected'
    private subs = new Map<string, FakeSubscription>()
    connectCount = 0
    disconnectCount = 0
    removedChannels: string[] = []

    constructor(endpoint: string, options?: { getToken?: () => Promise<string> }) {
      super()
      this.endpoint = endpoint
      this.options = options
      instances.push(this)
    }
    connect() {
      this.connectCount += 1
      this.state = 'connected'
      this.emit('state', { newState: 'connected', oldState: 'disconnected' })
      this.emit('connected', { client: 'client_mock_01', transport: 'websocket' })
    }
    disconnect() {
      this.disconnectCount += 1
      this.state = 'disconnected'
      this.emit('state', { newState: 'disconnected', oldState: 'connected' })
      this.emit('disconnected', { code: 0, reason: 'disconnect called' })
    }
    getSubscription(channel: string) {
      return this.subs.get(channel) ?? null
    }
    newSubscription(channel: string, options?: { getToken?: (ctx: { channel: string }) => Promise<string> }) {
      const sub = new FakeSubscription(channel, options)
      this.subs.set(channel, sub)
      createdSubs.push(sub)
      return sub
    }
    removeSubscription(sub: FakeSubscription | null) {
      if (!sub) return
      sub.unsubscribe()
      this.subs.delete(sub.channel)
      this.removedChannels.push(sub.channel)
    }
  }

  class FakeUnauthorizedError extends Error {}

  return {
    FakeCentrifuge,
    FakeSubscription,
    FakeUnauthorizedError,
    createdSubs,
    instances,
    reset() {
      createdSubs.length = 0
      instances.length = 0
    },
  }
})

vi.mock('centrifuge', () => ({
  Centrifuge: fakeEnv.FakeCentrifuge,
  Subscription: fakeEnv.FakeSubscription,
  UnauthorizedError: fakeEnv.FakeUnauthorizedError,
  State: {
    Disconnected: 'disconnected',
    Connecting: 'connecting',
    Connected: 'connected',
  },
  SubscriptionState: {
    Unsubscribed: 'unsubscribed',
    Subscribing: 'subscribing',
    Subscribed: 'subscribed',
  },
}))

const server = setupServer(...handlers)
let teardownAuthRuntime: (() => void) | null = null

function decodeJwtPayload(token: string): Record<string, unknown> {
  const segment = token.split('.')[1] ?? ''
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  teardownAuthRuntime?.()
  teardownAuthRuntime = null
  server.resetHandlers()
  resetRealtimeClient()
  resetInboxNotifications(true)
  fakeEnv.reset()
})
beforeEach(async () => {
  setActivePinia(createPinia())
  teardownAuthRuntime = wireAuthRuntime({ authStore: useAuthStore() })
  resetAuthAndIdempotencyState()
  resetRealtimeClient()
  resetInboxNotifications(true)
  fakeEnv.reset()
  await resetMockDatabase()
})
afterAll(() => server.close())

describe('Centrifuge WSS realtime integration', () => {
  it('requires auth for /v1/realtime/token & /v1/realtime/subscription-token and issues HS256 JWTs', async () => {
    const unauthConn = await fetch('/v1/realtime/token', { method: 'POST' })
    const unauthSub = await fetch('/v1/realtime/subscription-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: 'admin:events' }),
    })
    expect(unauthConn.status).toBe(401)
    expect(unauthSub.status).toBe(401)

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })

    const connRes = await fetch('/v1/realtime/token', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authStore.accessToken}` },
    })
    expect(connRes.status).toBe(200)
    const connData = (await connRes.json()) as { token: string; expiresAt: string }
    expect(connData.token.split('.')).toHaveLength(3)
    const connClaims = decodeJwtPayload(connData.token)
    expect(connClaims.sub).toBe(authStore.user?.id)
    expect((connClaims.info as Record<string, unknown> | undefined)?.name).toBe('林知夏 (Admin)')

    const subRes = await fetch('/v1/realtime/subscription-token', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authStore.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ channel: `notifications#${authStore.user?.id}` }),
    })
    expect(subRes.status).toBe(200)
    const subData = (await subRes.json()) as { token: string; channel: string }
    const subClaims = decodeJwtPayload(subData.token)
    expect(subClaims.sub).toBe(authStore.user?.id)
    expect(subClaims.channel).toBe(`notifications#${authStore.user?.id}`)

    // Viewer cannot subscribe to another user's private notifications channel
    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })
    const forbiddenSubRes = await fetch('/v1/realtime/subscription-token', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authStore.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ channel: 'notifications#other-user-id' }),
    })
    expect(forbiddenSubRes.status).toBe(403)
  })

  it('resolves wss/ws endpoints from relative paths and handles empty config gracefully', () => {
    expect(resolveCentrifugeEndpoint('')).toBeNull()
    expect(resolveCentrifugeEndpoint(undefined)).toBeNull()
    expect(resolveCentrifugeEndpoint('wss://centrifugo.local/connection/websocket')).toBe(
      'wss://centrifugo.local/connection/websocket',
    )
    expect(resolveCentrifugeEndpoint('/connection/websocket')).toMatch(/^wss?:\/\/.+\/connection\/websocket$/)
  })

  it('reference-counts channel subscriptions across consumers and cleans up on scope dispose', async () => {
    setRealtimeEndpointOverride('wss://centrifugo.local/connection/websocket')

    const onMsgA = vi.fn<(data: unknown) => void>()
    const onMsgB = vi.fn<(data: unknown) => void>()

    const ConsumerA = defineComponent({
      setup() {
        const sub = useChannelSubscription('admin:events', (env) => onMsgA(env.data))
        return { sub }
      },
      template: '<div />',
    })
    const ConsumerB = defineComponent({
      setup() {
        const sub = useChannelSubscription('admin:events', (env) => onMsgB(env.data))
        return { sub }
      },
      template: '<div />',
    })

    const wA = mount(ConsumerA)
    const wB = mount(ConsumerB)

    expect(fakeEnv.createdSubs).toHaveLength(1)
    const sub = fakeEnv.createdSubs[0]!
    expect(sub.channel).toBe('admin:events')

    sub.emit('publication', { channel: 'admin:events', offset: 1, data: { ping: true } })
    expect(onMsgA).toHaveBeenCalledWith({ ping: true })
    expect(onMsgB).toHaveBeenCalledWith({ ping: true })

    // Unmounting A must keep subscription active for B
    wA.unmount()
    expect(fakeEnv.instances[0]!.removedChannels).toEqual([])

    // Unmounting B releases the last reference and removes subscription
    wB.unmount()
    expect(fakeEnv.instances[0]!.removedChannels).toEqual(['admin:events'])
  })

  it('bridges Auth lifecycle, NotificationCenter, and TanStack Query invalidation via useRealtimeBridge()', async () => {
    setRealtimeEndpointOverride('wss://centrifugo.local/connection/websocket')
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const RootHarness = defineComponent({
      setup() {
        useRealtimeBridge()
        return () => null
      },
    })

    const wrapper = mount(RootHarness, {
      global: {
        plugins: [[VueQueryPlugin, { queryClient }]],
      },
    })

    // Initially unauthenticated -> disconnected/no connect yet
    expect(fakeEnv.instances).toHaveLength(0)

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    await flushPromises()

    expect(fakeEnv.instances).toHaveLength(1)
    const client = fakeEnv.instances[0]!
    expect(client.connectCount).toBe(1)

    const { state } = useRealtime()
    expect(state.value).toBe('connected')

    const personalSub = fakeEnv.createdSubs.find((item) => item.channel === `notifications#${authStore.user?.id}`)
    const adminSub = fakeEnv.createdSubs.find((item) => item.channel === 'admin:events')
    expect(personalSub).toBeDefined()
    expect(adminSub).toBeDefined()

    personalSub!.emit('publication', {
      channel: personalSub!.channel,
      offset: 10,
      data: {
        type: 'notification.created',
        id: 'rt-n1',
        title: '新订单即时提醒',
        body: '订单 ORD-888 已支付',
        status: 'success',
        category: 'orders',
        inbox: true,
      },
    })

    const { notifications } = useNotificationCenter()
    expect(notifications.value.some((item) => item.id === 'rt-n1')).toBe(true)

    adminSub!.emit('publication', {
      channel: 'admin:events',
      offset: 11,
      data: {
        type: 'resource.invalidated',
        resource: 'orders',
      },
    })

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['orders'],
    })

    await authStore.signOut()
    await flushPromises()
    expect(client.disconnectCount).toBeGreaterThanOrEqual(1)
    expect(state.value).toBe('disconnected')

    wrapper.unmount()
  })

  it('renders RealtimeStatusBadge and RealtimeShowcaseView cleanly', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/showcase/realtime', component: { template: '<div />' } },
      ],
    })
    await router.push('/')
    await router.isReady()

    const badgeWrapper = mount(RealtimeStatusBadge, {
      global: { plugins: [router] },
    })
    expect(badgeWrapper.text()).toContain('实时未启用')
    const badgeLink = badgeWrapper.find('a[data-test="realtime-status-badge"]')
    expect(badgeLink.exists()).toBe(true)
    expect(badgeLink.attributes('href')).toBe('/showcase/realtime')
    expect(badgeLink.classes()).not.toContain('gap-2')
    expect(badgeLink.classes()).not.toContain('px-2')
    expect(badgeLink.find('svg').attributes('data-icon')).toBeUndefined()
    await badgeLink.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/showcase/realtime')
    badgeWrapper.unmount()

    const showcaseWrapper = mount(RealtimeShowcaseView, {
      global: { plugins: [router] },
    })
    expect(showcaseWrapper.text()).toContain('Centrifuge 实时联机控制台')
    expect(showcaseWrapper.text()).toContain('暂无实时推送帧')
    showcaseWrapper.unmount()
  })

  it('handles empty-options ref-counting, idempotent release, history(), dynamic endpoint override, and dev publish errors', async () => {
    // 1. Subscribing before endpoint is configured attaches once endpoint override activates
    let dynamicSub!: ReturnType<typeof useChannelSubscription>
    const DynamicProbe = defineComponent({
      setup() {
        dynamicSub = useChannelSubscription('admin:events')
        return () => null
      },
    })
    const wrapper = mount(DynamicProbe)
    expect(fakeEnv.createdSubs).toHaveLength(0)

    setRealtimeEndpointOverride('wss://centrifugo.local/connection/websocket')
    await flushPromises()
    expect(fakeEnv.createdSubs).toHaveLength(1)

    // 2. Empty options ref-counting + idempotent double-release
    const h1 = acquireChannelSubscription('admin:events')
    const h2 = acquireChannelSubscription('admin:events', {})
    h1.release()
    h1.release()
    expect(fakeEnv.instances[0]!.removedChannels).toEqual([])

    const historyRes = await dynamicSub.history()
    expect(historyRes.publications).toEqual([{ offset: 5, data: { replay: true } }])

    h2.release()
    expect(fakeEnv.instances[0]!.removedChannels).toEqual([])

    wrapper.unmount()
    expect(fakeEnv.instances[0]!.removedChannels).toEqual(['admin:events'])

    // 3. Dev proxy publish error handling
    server.use(
      http.post('/_centrifuge/api/publish', () =>
        HttpResponse.json({ error: { code: 103, message: 'permission denied' } }),
      ),
    )
    await expect(publishViaDevProxy('admin:events', { ping: true })).rejects.toThrow('permission denied')
  })

  it('maps 401/403 token errors to UnauthorizedError, surfaces errors, and caps recentMessages at 50', async () => {
    setRealtimeEndpointOverride('wss://centrifugo.local/connection/websocket')
    connectRealtime()

    const client = fakeEnv.instances[0]!
    await expect(client.options!.getToken!()).rejects.toBeInstanceOf(fakeEnv.FakeUnauthorizedError)

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const connToken = await client.options!.getToken!()
    expect(connToken.split('.')).toHaveLength(3)

    const subHandle = acquireChannelSubscription('playground:lobby')
    const sub = fakeEnv.createdSubs[0]!
    const subToken = await sub.options!.getToken!({ channel: 'playground:lobby' })
    expect(decodeJwtPayload(subToken).channel).toBe('playground:lobby')

    // Emits client error and clears on reconnect
    const { error, recentMessages } = useRealtime()
    client.emit('error', { error: new Error('ws handshake failed') })
    expect(error.value).toBe('ws handshake failed')
    client.emit('connected', { client: 'client_mock_02', transport: 'websocket' })
    expect(error.value).toBeNull()

    // Ring buffer caps at 50 newest entries and clears via clearRecentRealtimeMessages
    for (let i = 1; i <= 55; i += 1) {
      sub.emit('publication', { channel: 'playground:lobby', offset: i, data: { seq: i } })
    }
    expect(recentMessages.value).toHaveLength(50)
    expect(recentMessages.value[0]?.data).toEqual({ seq: 55 })
    expect(recentMessages.value[49]?.data).toEqual({ seq: 6 })

    clearRecentRealtimeMessages()
    expect(recentMessages.value).toHaveLength(0)
    subHandle.release()
  })

  it('ignores malformed bridge payloads and normalizes unknown notification status/category', async () => {
    setRealtimeEndpointOverride('wss://centrifugo.local/connection/websocket')
    const queryClient = new QueryClient()
    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })

    const RootHarness = defineComponent({
      setup() {
        useRealtimeBridge()
        return () => null
      },
    })
    const wrapper = mount(RootHarness, {
      global: { plugins: [[VueQueryPlugin, { queryClient }]] },
    })
    await flushPromises()

    const adminSub = fakeEnv.createdSubs.find((s) => s.channel === 'admin:events')!
    const { notifications } = useNotificationCenter()
    const beforeCount = notifications.value.length

    // Non-object & missing type payloads should be ignored safely
    adminSub.emit('publication', { channel: 'admin:events', offset: 1, data: 'plain-text' })
    adminSub.emit('publication', { channel: 'admin:events', offset: 2, data: { foo: 'bar' } })
    expect(notifications.value).toHaveLength(beforeCount)

    // Unknown status/category fallback to info/system
    adminSub.emit('publication', {
      channel: 'admin:events',
      offset: 3,
      data: {
        type: 'notification.created',
        id: 'rt-fallback-1',
        title: '降级字段提醒',
        status: 'weird',
        category: 'unknown-cat',
      },
    })
    const created = notifications.value.find((n) => n.id === 'rt-fallback-1')
    expect(created).toBeDefined()
    expect(created?.status).toBe('info')

    // Unmounting active bridge while connected disconnects Centrifuge cleanly
    const client = fakeEnv.instances[0]!
    const disconnectBefore = client.disconnectCount
    wrapper.unmount()
    expect(client.disconnectCount).toBe(disconnectBefore + 1)
  })

  it('drives RealtimeShowcaseView end-to-end (endpoint connect, channel switch, publish presets, clear, disconnect)', async () => {
    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })

    const publishedRequests: Array<{ channel: string; data: unknown }> = []
    server.use(
      http.post('/_centrifuge/api/publish', async ({ request }) => {
        const body = (await request.json()) as { channel: string; data: unknown }
        publishedRequests.push(body)
        return HttpResponse.json({ result: {} })
      }),
    )

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/showcase/realtime', component: { template: '<div />' } }],
    })
    await router.push('/showcase/realtime')
    await router.isReady()

    const wrapper = mount(RealtimeShowcaseView, {
      global: { plugins: [router] },
    })

    // Connect with endpoint input
    await wrapper.get('#centrifuge-endpoint').setValue('wss://centrifugo.local/connection/websocket')
    const applyBtn = wrapper.findAll('button').find((b) => b.text().includes('应用并连接'))!
    await applyBtn.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('实时已连接')
    expect(wrapper.text()).toContain('client_mock_01')

    // Switch channel using custom input + button
    await wrapper.get('#centrifuge-channel').setValue('ops:alerts')
    const switchBtn = wrapper.findAll('button').find((b) => b.text().includes('订阅频道'))!
    await switchBtn.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('ops:alerts (subscribed)')

    // Simulate incoming publication and verify stream log + clear button
    const opsSub = fakeEnv.createdSubs.find((s) => s.channel === 'ops:alerts')!
    opsSub.emit('publication', {
      channel: 'ops:alerts',
      offset: 9,
      data: { type: 'ops.ping', ok: true },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('"ops.ping"')

    const clearBtn = wrapper.findAll('button').find((b) => b.text().includes('清空'))!
    await clearBtn.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('暂无实时推送帧')

    // Invalid JSON must not call publish API
    await wrapper.get('#publish-payload').setValue('{bad json')
    const sendBtn = wrapper.findAll('button').find((b) => b.text().includes('发送广播'))!
    await sendBtn.trigger('click')
    await flushPromises()
    expect(publishedRequests).toHaveLength(0)

    // Valid JSON + preset buttons call Dev Proxy with expected channels/payloads
    await wrapper.get('#publish-payload').setValue('{"hello":"world"}')
    await sendBtn.trigger('click')
    await flushPromises()

    const notifyPresetBtn = wrapper.findAll('button').find((b) => b.text().includes('模拟实时通知'))!
    await notifyPresetBtn.trigger('click')
    await flushPromises()

    const invalidatePresetBtn = wrapper.findAll('button').find((b) => b.text().includes('刷新订单缓存'))!
    await invalidatePresetBtn.trigger('click')
    await flushPromises()

    expect(publishedRequests).toHaveLength(3)
    expect(publishedRequests[0]).toEqual({ channel: 'ops:alerts', data: { hello: 'world' } })
    expect(publishedRequests[1]?.channel).toBe(`notifications#${authStore.user?.id}`)
    expect(publishedRequests[2]?.channel).toBe('admin:events')

    // Disconnect and reconnect cleanly
    const disconnectBtn = wrapper.findAll('button').find((b) => b.text().includes('断开连接'))!
    await disconnectBtn.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('实时已断开')

    const connectBtn = wrapper.findAll('button').find((b) => b.text().includes('连接服务器'))!
    await connectBtn.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('实时已连接')

    wrapper.unmount()
  })

  it('stops retrying after 3 failed initial connect attempts, resets on manual retry, and keeps reconnecting after a prior connection', () => {
    setRealtimeEndpointOverride('wss://centrifugo.local/connection/websocket')
    const { state, error, connect } = useRealtime()

    // Ensure client instance exists without firing a successful 'connected' event
    const sub = acquireChannelSubscription('admin:events')
    const instance = fakeEnv.instances[0]!
    expect(instance.disconnectCount).toBe(0)

    instance.emit('error', { type: 'transport', error: { code: 1, message: 'transport closed' } })
    instance.emit('error', { type: 'transport', error: { code: 1, message: 'transport closed' } })
    expect(instance.disconnectCount).toBe(0)

    // 3rd consecutive initial failure triggers circuit-breaker disconnect and keeps error message
    instance.emit('error', { type: 'transport', error: { code: 1, message: 'transport closed' } })
    expect(instance.disconnectCount).toBe(1)
    expect(state.value).toBe('disconnected')
    expect(error.value).toBe('transport closed')

    // Manual connect() resets failure counter and succeeds, unlocking normal post-connect backoff
    expect(connect()).toBe(true)
    expect(state.value).toBe('connected')

    instance.emit('error', { type: 'transport', error: { code: 1, message: 'transient drop' } })
    instance.emit('error', { type: 'transport', error: { code: 1, message: 'transient drop' } })
    instance.emit('error', { type: 'transport', error: { code: 1, message: 'transient drop' } })
    expect(instance.disconnectCount).toBe(1)

    sub.release()
  })
})
