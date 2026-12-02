import { computed, shallowRef } from 'vue'
import { subHours, subMinutes } from 'date-fns'
import { i18n } from '@/locales'
import { NOTIFICATION_STATUS_META } from './status'
import { getSafeStorage } from './storage'
import type {
  InboxNotification,
  NotificationAction,
  NotificationPayload,
  NotificationProvider,
  NotificationStatus,
} from './types'

const STORAGE_KEY = 'vue-admin:notifications:v1'
const MAX_INBOX_ITEMS = 50

const SEED_I18N_KEYS: Record<string, { titleKey: string; bodyKey: string; actionKeys?: Record<string, string> }> = {
  'seed-order-01': {
    titleKey: 'notification.seedOrderTitle',
    bodyKey: 'notification.seedOrderBody',
    actionKeys: { 'view-orders': 'notification.seedOrderAction' },
  },
  'seed-stock-01': {
    titleKey: 'notification.seedStockTitle',
    bodyKey: 'notification.seedStockBody',
    actionKeys: { 'open-products': 'notification.seedStockAction' },
  },
  'seed-welcome-01': {
    titleKey: 'notification.seedWelcomeTitle',
    bodyKey: 'notification.seedWelcomeBody',
  },
}

function resolveSeedLocalization(item: InboxNotification): InboxNotification {
  const seedMeta = SEED_I18N_KEYS[item.id]
  if (!seedMeta) return item
  return {
    ...item,
    title: i18n.global.t(seedMeta.titleKey),
    body: i18n.global.t(seedMeta.bodyKey),
    ...(item.actions
      ? {
          actions: item.actions.map((act) =>
            act.key && seedMeta.actionKeys?.[act.key]
              ? { ...act, label: i18n.global.t(seedMeta.actionKeys[act.key]!) }
              : act,
          ),
        }
      : {}),
  }
}

function isNotificationStatus(val: unknown): val is NotificationStatus {
  return typeof val === 'string' && val in NOTIFICATION_STATUS_META
}

function sanitizeStoredNotification(raw: unknown): InboxNotification | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.id !== 'string' || typeof obj.title !== 'string' || typeof obj.createdAt !== 'string') {
    return null
  }
  return {
    id: obj.id,
    title: obj.title,
    ...(typeof obj.body === 'string' ? { body: obj.body } : {}),
    status: isNotificationStatus(obj.status) ? obj.status : 'info',
    createdAt: obj.createdAt,
    readAt: typeof obj.readAt === 'string' ? obj.readAt : null,
    ...(Array.isArray(obj.actions) ? { actions: obj.actions as NotificationAction[] } : {}),
  }
}

function createSeedNotifications(): InboxNotification[] {
  const now = new Date()
  return [
    {
      id: 'seed-order-01',
      title: i18n.global.t('notification.seedOrderTitle'),
      body: i18n.global.t('notification.seedOrderBody'),
      status: 'info',
      createdAt: subMinutes(now, 5).toISOString(),
      readAt: null,
      actions: [
        {
          key: 'view-orders',
          label: i18n.global.t('notification.seedOrderAction'),
          variant: 'outline',
          to: '/orders',
          markAsRead: true,
        },
      ],
    },
    {
      id: 'seed-stock-01',
      title: i18n.global.t('notification.seedStockTitle'),
      body: i18n.global.t('notification.seedStockBody'),
      status: 'warning',
      createdAt: subMinutes(now, 42).toISOString(),
      readAt: null,
      actions: [
        {
          key: 'open-products',
          label: i18n.global.t('notification.seedStockAction'),
          variant: 'outline',
          to: '/products',
          markAsRead: true,
        },
      ],
    },
    {
      id: 'seed-welcome-01',
      title: i18n.global.t('notification.seedWelcomeTitle'),
      body: i18n.global.t('notification.seedWelcomeBody'),
      status: 'success',
      createdAt: subHours(now, 3).toISOString(),
      readAt: subHours(now, 2).toISOString(),
    },
  ]
}

function serializeActions(actions?: readonly NotificationAction[]): NotificationAction[] | undefined {
  if (!actions?.length) return undefined
  return actions.map((action) => ({
    key: action.key,
    label: action.label,
    variant: action.variant,
    to: action.to,
    markAsRead: action.markAsRead,
    close: action.close,
  }))
}

function loadInitialNotifications(): InboxNotification[] {
  const storage = getSafeStorage()
  if (!storage) {
    return createSeedNotifications()
  }
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) {
    return createSeedNotifications()
  }
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.map(sanitizeStoredNotification).filter((item): item is InboxNotification => item !== null)
    }
  } catch {
    // 存储损坏时回退至默认演示通知
  }
  return createSeedNotifications()
}

function persistNotifications(list: readonly InboxNotification[]) {
  const storage = getSafeStorage()
  if (!storage) return
  try {
    const serializable = list.map((item) => ({
      ...item,
      actions: serializeActions(item.actions),
    }))
    storage.setItem(STORAGE_KEY, JSON.stringify(serializable))
  } catch {
    // 忽略配额或隐私模式写入异常
  }
}

const inboxItems = shallowRef<InboxNotification[]>(loadInitialNotifications())
let activeProvider: NotificationProvider | null = null
let pollingTimer: ReturnType<typeof setInterval> | null = null

function updateInbox(next: InboxNotification[]) {
  inboxItems.value = next.slice(0, MAX_INBOX_ITEMS)
  persistNotifications(inboxItems.value)
}

/** 将一条通知写入或按 id 覆盖更新至顶部通知中心 */
export function pushInboxNotification(payload: NotificationPayload): InboxNotification {
  const id = payload.id ?? crypto.randomUUID()
  const entry: InboxNotification = {
    id,
    title: payload.title,
    body: payload.body,
    status: payload.status ?? 'info',
    createdAt: new Date().toISOString(),
    readAt: null,
    actions: payload.actions,
  }
  const filtered = inboxItems.value.filter((item) => item.id !== id)
  updateInbox([entry, ...filtered])
  return entry
}

export function markNotificationAsRead(id: string): void {
  const now = new Date().toISOString()
  let changed = false
  const next = inboxItems.value.map((item) => {
    if (item.id === id && item.readAt === null) {
      changed = true
      return { ...item, readAt: now }
    }
    return item
  })
  if (changed) {
    updateInbox(next)
    void activeProvider?.markAsRead?.(id).catch(() => {})
  }
}

export function markManyNotificationsAsRead(ids: readonly string[]): void {
  if (ids.length === 0) return
  const idSet = new Set(ids)
  const now = new Date().toISOString()
  const updatedIds: string[] = []
  const next = inboxItems.value.map((item) => {
    if (idSet.has(item.id) && item.readAt === null) {
      updatedIds.push(item.id)
      return { ...item, readAt: now }
    }
    return item
  })
  if (updatedIds.length > 0) {
    updateInbox(next)
    if (activeProvider?.markManyAsRead) {
      void activeProvider.markManyAsRead(updatedIds).catch(() => {})
    } else if (activeProvider?.markAsRead) {
      void Promise.allSettled(updatedIds.map((id) => activeProvider!.markAsRead!(id)))
    }
  }
}

export function markNotificationAsUnread(id: string): void {
  let changed = false
  const next = inboxItems.value.map((item) => {
    if (item.id === id && item.readAt !== null) {
      changed = true
      return { ...item, readAt: null }
    }
    return item
  })
  if (changed) {
    updateInbox(next)
    void activeProvider?.markAsUnread?.(id).catch(() => {})
  }
}

export function markAllNotificationsAsRead(): void {
  const now = new Date().toISOString()
  let changed = false
  const next = inboxItems.value.map((item) => {
    if (item.readAt === null) {
      changed = true
      return { ...item, readAt: now }
    }
    return item
  })
  if (changed) {
    updateInbox(next)
    void activeProvider?.markAllAsRead?.().catch(() => {})
  }
}

export function removeInboxNotification(id: string): void {
  const next = inboxItems.value.filter((item) => item.id !== id)
  if (next.length !== inboxItems.value.length) {
    updateInbox(next)
    void activeProvider?.remove?.(id).catch(() => {})
  }
}

export function removeManyInboxNotifications(ids: readonly string[]): void {
  if (ids.length === 0) return
  const idSet = new Set(ids)
  const removedIds: string[] = []
  const next = inboxItems.value.filter((item) => {
    if (idSet.has(item.id)) {
      removedIds.push(item.id)
      return false
    }
    return true
  })
  if (removedIds.length > 0) {
    updateInbox(next)
    if (activeProvider?.removeMany) {
      void activeProvider.removeMany(removedIds).catch(() => {})
    } else if (activeProvider?.remove) {
      void Promise.allSettled(removedIds.map((id) => activeProvider!.remove!(id)))
    }
  }
}

export function clearInboxNotifications(): void {
  if (inboxItems.value.length === 0) return
  updateInbox([])
  void activeProvider?.clear?.().catch(() => {})
}

export function resetInboxNotifications(useSeeds = true): void {
  const storage = getSafeStorage()
  if (useSeeds) {
    storage?.removeItem(STORAGE_KEY)
    inboxItems.value = createSeedNotifications()
  } else {
    updateInbox([])
  }
}

let providerEpoch = 0

export async function syncNotificationsFromProvider(): Promise<void> {
  if (!activeProvider) return
  const token = providerEpoch
  const remote = await activeProvider.fetchList()
  if (token === providerEpoch) {
    updateInbox(remote)
  }
}

/** 可选挂载远端 NotificationProvider 并启用轮询（默认 null 仅使用本地存储） */
export function registerNotificationProvider(provider: NotificationProvider | null): void {
  providerEpoch += 1
  if (pollingTimer !== null) {
    clearInterval(pollingTimer)
    pollingTimer = null
  }
  activeProvider = provider
  if (provider) {
    void syncNotificationsFromProvider().catch(() => {})
    if (provider.pollingMs && provider.pollingMs > 0) {
      pollingTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
        void syncNotificationsFromProvider().catch(() => {})
      }, provider.pollingMs)
    }
  }
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    if (pollingTimer !== null) {
      clearInterval(pollingTimer)
      pollingTimer = null
    }
  })
}

/** 响应式通知中心组合式：返回只读列表、未读计数及全部状态变更操作 */
export function useNotificationCenter() {
  const notifications = computed<readonly InboxNotification[]>(() => {
    void i18n.global.locale.value
    return inboxItems.value.map(resolveSeedLocalization)
  })
  const unreadNotifications = computed(() => notifications.value.filter((item) => item.readAt === null))
  const unreadCount = computed(() => unreadNotifications.value.length)

  return {
    notifications,
    unreadNotifications,
    unreadCount,
    push: pushInboxNotification,
    markAsRead: markNotificationAsRead,
    markManyAsRead: markManyNotificationsAsRead,
    markAsUnread: markNotificationAsUnread,
    markAllAsRead: markAllNotificationsAsRead,
    remove: removeInboxNotification,
    removeMany: removeManyInboxNotifications,
    clear: clearInboxNotifications,
    sync: syncNotificationsFromProvider,
  }
}
