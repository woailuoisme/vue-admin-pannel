import { computed, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { notify } from '@/components/notification'
import type { NotificationCategory, NotificationStatus } from '@/components/notification/types'
import { resourceKeys } from '@/components/resource'
import { useAuthStore } from '@/stores/auth'
import type { RealtimeEnvelope } from '@/types/realtime'
import { useCentrifuge, useChannelSubscription } from './useCentrifuge'

const VALID_STATUSES = new Set<NotificationStatus>(['info', 'success', 'warning', 'danger'])
const VALID_CATEGORIES = new Set<NotificationCategory>([
  'orders',
  'inventory',
  'bulkTasks',
  'system',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function resolveNotificationStatus(raw: unknown): NotificationStatus {
  return typeof raw === 'string' && VALID_STATUSES.has(raw as NotificationStatus)
    ? (raw as NotificationStatus)
    : 'info'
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
    () =>
      [
        authStore.isAuthenticated,
        centrifuge.isConfigured.value,
        centrifuge.endpoint.value,
      ] as const,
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

  const personalChannel = computed(() =>
    authStore.user?.id ? `notifications#${authStore.user.id}` : null,
  )

  const broadcastChannel = computed(() => (authStore.isAuthenticated ? 'admin:events' : null))

  function handleEnvelope(envelope: RealtimeEnvelope) {
    const data = envelope.data
    if (!isRecord(data) || typeof data.type !== 'string') {
      return
    }

    if (data.type === 'notification.created' && typeof data.title === 'string') {
      notify({
        id: typeof data.id === 'string' ? data.id : envelope.id,
        title: data.title,
        body: typeof data.body === 'string' ? data.body : undefined,
        status: resolveNotificationStatus(data.status),
        category: resolveNotificationCategory(data.category),
        inbox: data.inbox !== false,
      }).send()
      return
    }

    if (data.type === 'resource.invalidated' && typeof data.resource === 'string') {
      void queryClient.invalidateQueries({
        queryKey: [...resourceKeys.all(data.resource)],
      })
    }
  }

  useChannelSubscription(personalChannel, handleEnvelope, {
    enabled: () => authStore.isAuthenticated && centrifuge.isConfigured.value,
  })

  useChannelSubscription(broadcastChannel, handleEnvelope, {
    enabled: () => authStore.isAuthenticated && centrifuge.isConfigured.value,
  })
}
