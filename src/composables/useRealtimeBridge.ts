import { computed, onScopeDispose, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { notify } from '@/components/notification'
import type { NotificationCategory, NotificationStatus } from '@/components/notification/types'
import { createResourceKeys } from '@/lib/query'
import { useAuthStore } from '@/stores/auth'
import type {
  RealtimeDomainEvent,
  RealtimeEnvelope,
  RealtimeNotificationEvent,
  RealtimeResourceEvent,
} from '@/types/realtime'
import { useCentrifuge, useChannelSubscription } from './useCentrifuge'

const VALID_STATUSES = new Set<NotificationStatus>(['info', 'success', 'warning', 'danger'])
const VALID_CATEGORIES = new Set<NotificationCategory>(['orders', 'inventory', 'bulkTasks', 'system'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNotificationEvent(
  data: Record<string, unknown>,
): data is RealtimeNotificationEvent & Record<string, unknown> {
  return data.type === 'notification.created' && typeof data.title === 'string'
}

function isResourceEvent(data: Record<string, unknown>): data is RealtimeResourceEvent & Record<string, unknown> {
  return data.type === 'resource.invalidated' && typeof data.resource === 'string'
}

function resolveRealtimeEvent(raw: unknown): RealtimeDomainEvent | null {
  if (!isRecord(raw) || typeof raw.type !== 'string') return null
  if (isNotificationEvent(raw)) return raw
  if (isResourceEvent(raw)) return raw
  return null
}

function resolveNotificationStatus(raw: unknown): NotificationStatus {
  return typeof raw === 'string' && VALID_STATUSES.has(raw as NotificationStatus) ? (raw as NotificationStatus) : 'info'
}

function resolveNotificationCategory(raw: unknown): NotificationCategory {
  return typeof raw === 'string' && VALID_CATEGORIES.has(raw as NotificationCategory)
    ? (raw as NotificationCategory)
    : 'system'
}

/**
 * 根级实时事件桥接：随 Auth 登录态自动连接/断开 Centrifuge，
 * 并把标准化推送路由到 NotificationCenter 与 TanStack Query 缓存失效。
 */
export function useRealtimeBridge() {
  const authStore = useAuthStore()
  const queryClient = useQueryClient()
  const centrifuge = useCentrifuge()

  watch(
    () => [authStore.isAuthenticated, centrifuge.isConfigured.value, centrifuge.endpoint.value] as const,
    ([authenticated, configured], previous) => {
      if (authenticated && configured) {
        centrifuge.connect()
        return
      }
      const hadConnection = Boolean(previous?.[0]) || centrifuge.state.value !== 'idle'
      if (hadConnection) {
        centrifuge.disconnect()
      }
    },
    { immediate: true },
  )

  const personalChannel = computed(() => (authStore.user?.id ? `notifications#${authStore.user.id}` : null))

  const broadcastChannel = computed(() => (authStore.isAuthenticated ? 'admin:events' : null))

  function handleEnvelope(envelope: RealtimeEnvelope) {
    const event = resolveRealtimeEvent(envelope.data)
    if (!event) {
      return
    }

    if (event.type === 'notification.created') {
      notify({
        id: typeof event.id === 'string' ? event.id : envelope.id,
        title: event.title,
        body: typeof event.body === 'string' ? event.body : undefined,
        status: resolveNotificationStatus(event.status),
        category: resolveNotificationCategory(event.category),
        inbox: event.inbox !== false,
      }).send()
      return
    }

    void queryClient.invalidateQueries({
      queryKey: createResourceKeys(event.resource).all,
    })
  }

  useChannelSubscription(personalChannel, handleEnvelope, {
    enabled: () => authStore.isAuthenticated && centrifuge.isConfigured.value,
  })

  useChannelSubscription(broadcastChannel, handleEnvelope, {
    enabled: () => authStore.isAuthenticated && centrifuge.isConfigured.value,
  })

  onScopeDispose(() => {
    if (centrifuge.isConnected.value || centrifuge.isConnecting.value) {
      centrifuge.disconnect()
    }
  })
}
