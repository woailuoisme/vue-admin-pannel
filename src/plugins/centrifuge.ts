import { shallowReadonly, shallowRef, type ShallowRef } from 'vue'
import {
  Centrifuge,
  State,
  type HistoryOptions,
  type HistoryResult,
  type Subscription,
  SubscriptionState,
  UnauthorizedError,
} from 'centrifuge'
import { ofetch } from 'ofetch'
import { isApiError } from '@/lib/api-error'
import { http } from '@/lib/http'
import type {
  RealtimeConnectionState,
  RealtimeEnvelope,
  RealtimeSubscriptionState,
  RealtimeSubscriptionTokenResponse,
  RealtimeTokenResponse,
} from '@/types/realtime'

const MAX_RECENT_MESSAGES = 50

interface ChannelSubscriptionRecord {
  sub: Subscription
  refs: number
  listeners: Set<(envelope: RealtimeEnvelope) => void>
  stateListeners: Set<(state: RealtimeSubscriptionState) => void>
  errorListeners: Set<(message: string | null) => void>
}

export interface AcquireChannelOptions {
  onPublication?: (envelope: RealtimeEnvelope) => void
  onStateChange?: (state: RealtimeSubscriptionState) => void
  onError?: (message: string | null) => void
}

export interface AcquiredChannelHandle {
  release: () => void
  history: (options?: HistoryOptions) => Promise<HistoryResult>
}

const connectionState = shallowRef<RealtimeConnectionState>('idle')
const clientError = shallowRef<string | null>(null)
const clientId = shallowRef<string | null>(null)
const lastConnectedAt = shallowRef<string | null>(null)
const recentMessages = shallowRef<readonly RealtimeEnvelope[]>([])
const endpointOverride = shallowRef<string | null>(null)
const configuredEndpoint = shallowRef<string | null>(resolveCentrifugeEndpoint())
const clientEpoch = shallowRef(0)

let client: Centrifuge | null = null
let activeClientEndpoint: string | null = null
const channelRegistry = new Map<string, ChannelSubscriptionRecord>()

/** 将环境变量或相对路径解析为标准 WebSocket 地址（ws:// / wss://） */
export function resolveCentrifugeEndpoint(
  rawUrl: string | undefined = endpointOverride.value ?? import.meta.env.VITE_CENTRIFUGE_URL,
): string | null {
  const trimmed = rawUrl?.trim()
  if (!trimmed) return null

  if (/^wss?:\/\//i.test(trimmed)) {
    return trimmed
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/^http/i, 'ws')
  }
  if (trimmed.startsWith('/')) {
    const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
    return new URL(trimmed, baseOrigin).toString().replace(/^http/i, 'ws')
  }
  return trimmed
}

function mapClientState(next: State): RealtimeConnectionState {
  if (next === State.Connected) return 'connected'
  if (next === State.Connecting) return 'connecting'
  return 'disconnected'
}

function mapSubscriptionState(next: SubscriptionState): RealtimeSubscriptionState {
  if (next === SubscriptionState.Subscribed) return 'subscribed'
  if (next === SubscriptionState.Subscribing) return 'subscribing'
  return 'unsubscribed'
}

async function fetchRealtimeToken<TResponse extends { token: string }>(
  path: string,
  body: Record<string, unknown>,
): Promise<string> {
  try {
    const res = await http.post<TResponse>(path, body)
    return res.token
  } catch (error) {
    if (isApiError(error) && (error.status === 401 || error.status === 403)) {
      throw new UnauthorizedError(error.message)
    }
    throw error
  }
}

function pushRecentMessage(envelope: RealtimeEnvelope): void {
  recentMessages.value = [envelope, ...recentMessages.value].slice(0, MAX_RECENT_MESSAGES)
}

function teardownClient(): void {
  for (const record of channelRegistry.values()) {
    record.sub.removeAllListeners()
    client?.removeSubscription(record.sub)
  }
  channelRegistry.clear()
  if (client) {
    client.removeAllListeners()
    client.disconnect()
  }
  client = null
  activeClientEndpoint = null
  clientId.value = null
  clientError.value = null
  connectionState.value = resolveCentrifugeEndpoint() ? 'disconnected' : 'idle'
  clientEpoch.value += 1
}

function ensureCentrifugeClient(): Centrifuge | null {
  const endpoint = resolveCentrifugeEndpoint()
  configuredEndpoint.value = endpoint
  if (!endpoint) {
    return null
  }

  if (client && activeClientEndpoint === endpoint) {
    return client
  }

  if (client) {
    teardownClient()
  }

  const instance = new Centrifuge(endpoint, {
    getToken: () => fetchRealtimeToken<RealtimeTokenResponse>('/realtime/token', {}),
  })

  instance.on('state', (ctx) => {
    connectionState.value = mapClientState(ctx.newState)
  })
  instance.on('connected', (ctx) => {
    clientId.value = ctx.client
    clientError.value = null
    lastConnectedAt.value = new Date().toISOString()
  })
  instance.on('disconnected', () => {
    clientId.value = null
  })
  instance.on('error', (ctx) => {
    clientError.value = ctx.error.message || 'Centrifuge connection error'
  })

  client = instance
  activeClientEndpoint = endpoint
  return instance
}

/** 覆盖运行期连接端点（便于开发调试切换 wss:// 地址） */
export function setRealtimeEndpointOverride(url: string | null): void {
  endpointOverride.value = url?.trim() || null
  const next = resolveCentrifugeEndpoint()
  configuredEndpoint.value = next
  if (client && activeClientEndpoint !== next) {
    teardownClient()
  }
  if (!next) {
    connectionState.value = 'idle'
  }
  clientEpoch.value += 1
}

export function isRealtimeConfigured(): boolean {
  return resolveCentrifugeEndpoint() !== null
}

/** 建立 Centrifugo WebSocket 连接 */
export function connectRealtime(): boolean {
  const instance = ensureCentrifugeClient()
  if (!instance) {
    connectionState.value = 'idle'
    return false
  }
  clientError.value = null
  instance.connect()
  return true
}

/** 断开 Centrifugo WebSocket 连接并保持配置 */
export function disconnectRealtime(): void {
  if (!client) {
    connectionState.value =
      isRealtimeConfigured() && connectionState.value !== 'idle' ? 'disconnected' : 'idle'
    return
  }
  client.disconnect()
  clientId.value = null
  connectionState.value = isRealtimeConfigured() ? 'disconnected' : 'idle'
}

/**
 * 引用计数式频道订阅：多个组件共享同一频道时仅创建一个 Centrifuge Subscription，
 * 最后一个消费者释放时自动退订并从客户端注销。
 */
export function acquireChannelSubscription(
  channel: string,
  options: AcquireChannelOptions = {},
): AcquiredChannelHandle {
  const instance = ensureCentrifugeClient()
  if (!instance) {
    options.onStateChange?.('unsubscribed')
    return {
      release: () => {},
      history: () => Promise.reject(new Error('Realtime endpoint is not configured')),
    }
  }

  let record = channelRegistry.get(channel)
  if (!record) {
    const existing = instance.getSubscription(channel)
    const sub =
      existing ??
      instance.newSubscription(channel, {
        getToken: (ctx) =>
          fetchRealtimeToken<RealtimeSubscriptionTokenResponse>('/realtime/subscription-token', {
            channel: ctx.channel,
          }),
      })

    const nextRecord: ChannelSubscriptionRecord = {
      sub,
      refs: 0,
      listeners: new Set(),
      stateListeners: new Set(),
      errorListeners: new Set(),
    }

    sub.on('state', (ctx) => {
      const mapped = mapSubscriptionState(ctx.newState)
      for (const listener of nextRecord.stateListeners) {
        listener(mapped)
      }
    })

    sub.on('error', (ctx) => {
      const message = ctx.error.message || 'Subscription error'
      for (const listener of nextRecord.errorListeners) {
        listener(message)
      }
    })

    sub.on('publication', (ctx) => {
      const envelope: RealtimeEnvelope = {
        id: crypto.randomUUID(),
        channel: ctx.channel,
        offset: ctx.offset,
        data: ctx.data,
        receivedAt: new Date().toISOString(),
      }
      pushRecentMessage(envelope)
      for (const listener of nextRecord.listeners) {
        listener(envelope)
      }
    })

    channelRegistry.set(channel, nextRecord)
    record = nextRecord
    sub.subscribe()
  }

  record.refs += 1
  if (options.onPublication) {
    record.listeners.add(options.onPublication)
  }
  if (options.onStateChange) {
    record.stateListeners.add(options.onStateChange)
    options.onStateChange(mapSubscriptionState(record.sub.state))
  }
  if (options.onError) {
    record.errorListeners.add(options.onError)
  }

  let released = false
  return {
    release: () => {
      if (released) return
      released = true
      const current = channelRegistry.get(channel)
      if (!current) return

      current.refs = Math.max(0, current.refs - 1)
      if (options.onPublication) current.listeners.delete(options.onPublication)
      if (options.onStateChange) current.stateListeners.delete(options.onStateChange)
      if (options.onError) current.errorListeners.delete(options.onError)

      if (current.refs === 0) {
        current.sub.removeAllListeners()
        client?.removeSubscription(current.sub)
        channelRegistry.delete(channel)
      }
    },
    history: (historyOptions: HistoryOptions = {}) => record.sub.history(historyOptions),
  }
}

export function clearRecentRealtimeMessages(): void {
  recentMessages.value = []
}

/** 仅用于开发期通过 Vite `/_centrifuge/api` 代理向本地 Docker Centrifugo 发送广播消息 */
export async function publishViaDevProxy(channel: string, data: unknown): Promise<void> {
  if (!import.meta.env.DEV) {
    throw new Error('publishViaDevProxy is only available in Vite dev mode')
  }
  const response = await ofetch<{ error?: { code?: number; message?: string } }>(
    '/_centrifuge/api/publish',
    {
      method: 'POST',
      body: { channel, data },
    },
  )
  if (response?.error) {
    throw new Error(response.error.message || `Centrifugo publish error (${response.error.code})`)
  }
}

/** 重置客户端单例与内部注册表（用于测试隔离与 HMR 清理） */
export function resetRealtimeClient(): void {
  teardownClient()
  connectionState.value = 'idle'
  lastConnectedAt.value = null
  recentMessages.value = []
  endpointOverride.value = null
  configuredEndpoint.value = resolveCentrifugeEndpoint()
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    resetRealtimeClient()
  })
}

const readonlyRealtimeState = {
  connectionState: shallowReadonly(connectionState) as Readonly<
    ShallowRef<RealtimeConnectionState>
  >,
  clientError: shallowReadonly(clientError) as Readonly<ShallowRef<string | null>>,
  clientId: shallowReadonly(clientId) as Readonly<ShallowRef<string | null>>,
  lastConnectedAt: shallowReadonly(lastConnectedAt) as Readonly<ShallowRef<string | null>>,
  recentMessages: shallowReadonly(recentMessages) as Readonly<
    ShallowRef<readonly RealtimeEnvelope[]>
  >,
  configuredEndpoint: shallowReadonly(configuredEndpoint) as Readonly<ShallowRef<string | null>>,
  clientEpoch: shallowReadonly(clientEpoch) as Readonly<ShallowRef<number>>,
} as const

export function useRealtimeState() {
  return readonlyRealtimeState
}
