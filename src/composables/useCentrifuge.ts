import { computed, onScopeDispose, shallowReadonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { HistoryOptions } from 'centrifuge'
import {
  acquireChannelSubscription,
  clearRecentRealtimeMessages,
  connectRealtime,
  disconnectRealtime,
  publishViaDevProxy,
  realtimeState,
  setRealtimeEndpointOverride,
  type AcquiredChannelHandle,
} from '@/plugins/centrifuge'
import type { RealtimeEnvelope, RealtimeSubscriptionState } from '@/types/realtime'

export interface UseChannelSubscriptionOptions {
  enabled?: MaybeRefOrGetter<boolean>
}

function reconnectRealtime() {
  disconnectRealtime()
  return connectRealtime()
}

/**
 * 访问全局 Centrifuge 连接状态与控制操作。
 */
export function useCentrifuge() {
  const { connectionState, clientError, clientId, lastConnectedAt, recentMessages, configuredEndpoint } = realtimeState

  const isConfigured = computed(() => Boolean(configuredEndpoint.value))
  const isConnected = computed(() => connectionState.value === 'connected')
  const isConnecting = computed(() => connectionState.value === 'connecting')

  return {
    state: connectionState,
    isConfigured,
    isConnected,
    isConnecting,
    error: clientError,
    clientId,
    lastConnectedAt,
    endpoint: configuredEndpoint,
    recentMessages,
    connect: connectRealtime,
    disconnect: disconnectRealtime,
    reconnect: reconnectRealtime,
    setEndpointOverride: setRealtimeEndpointOverride,
    clearMessages: clearRecentRealtimeMessages,
    publishDevMessage: publishViaDevProxy,
  }
}

/**
 * 声明式订阅 Centrifugo 频道，自动随频道名、启用状态与端点变更切换订阅，并在作用域销毁时自动清理。
 */
export function useChannelSubscription<TPayload = unknown>(
  channel: MaybeRefOrGetter<string | null | undefined>,
  onPublication?: (envelope: RealtimeEnvelope<TPayload>) => void,
  options: UseChannelSubscriptionOptions = {},
) {
  const { clientEpoch } = realtimeState
  const subscriptionState = shallowRef<RealtimeSubscriptionState>('unsubscribed')
  const subscriptionError = shallowRef<string | null>(null)
  const lastEnvelope = shallowRef<RealtimeEnvelope<TPayload> | null>(null)

  let activeHandle: AcquiredChannelHandle | null = null

  function cleanupSubscription() {
    if (activeHandle) {
      activeHandle.release()
      activeHandle = null
    }
    subscriptionState.value = 'unsubscribed'
  }

  watch(
    () => {
      const enabled = options.enabled === undefined ? true : Boolean(toValue(options.enabled))
      const rawChannel = toValue(channel)?.trim()
      return [enabled && rawChannel ? rawChannel : null, clientEpoch.value] as const
    },
    ([targetChannel]) => {
      cleanupSubscription()
      lastEnvelope.value = null
      subscriptionError.value = null
      if (!targetChannel) return

      activeHandle = acquireChannelSubscription(targetChannel, {
        onPublication: (envelope) => {
          const typed = envelope as RealtimeEnvelope<TPayload>
          lastEnvelope.value = typed
          onPublication?.(typed)
        },
        onStateChange: (nextState) => {
          subscriptionState.value = nextState
        },
        onError: (message) => {
          subscriptionError.value = message
        },
      })
    },
    { immediate: true },
  )

  async function history(historyOptions?: HistoryOptions) {
    if (!activeHandle) {
      throw new Error('Channel is not currently subscribed')
    }
    return activeHandle.history(historyOptions)
  }

  onScopeDispose(() => {
    cleanupSubscription()
  })

  return {
    subscriptionState: shallowReadonly(subscriptionState),
    subscriptionError: shallowReadonly(subscriptionError),
    lastEnvelope: shallowReadonly(lastEnvelope),
    history,
  }
}
