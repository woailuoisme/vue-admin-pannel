import { computed, shallowRef } from 'vue'
import { subHours, subMinutes } from 'date-fns'
import { safeStorageGet, safeStorageRemove, safeStorageSet } from '@/lib/storage'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'
import type { InboxNotification, NotificationAction, NotificationPayload } from './types'
import { isNotificationStatus } from './types'

const STORAGE_KEY = 'vue-admin:notifications:v1'
const MAX_INBOX_ITEMS = 50

const SEED_I18N_MESSAGES: Record<
  string,
  { title: () => string; body: () => string; actionLabels?: Record<string, () => string> }
> = {
  'seed-order-01': {
    title: () => m.notification_seed_order_title(),
    body: () => m.notification_seed_order_body(),
    actionLabels: { 'view-orders': () => m.notification_seed_order_action() },
  },
  'seed-stock-01': {
    title: () => m.notification_seed_stock_title(),
    body: () => m.notification_seed_stock_body(),
    actionLabels: { 'open-products': () => m.notification_seed_stock_action() },
  },
  'seed-welcome-01': {
    title: () => m.notification_seed_welcome_title(),
    body: () => m.notification_seed_welcome_body(),
  },
}

function resolveSeedLocalization(item: InboxNotification): InboxNotification {
  const seedMeta = SEED_I18N_MESSAGES[item.id]
  if (!seedMeta) return item
  return {
    ...item,
    title: seedMeta.title(),
    body: seedMeta.body(),
    ...(item.actions
      ? {
          actions: item.actions.map((act) =>
            act.key && seedMeta.actionLabels?.[act.key] ? { ...act, label: seedMeta.actionLabels[act.key]!() } : act,
          ),
        }
      : {}),
  }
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
      title: m.notification_seed_order_title(),
      body: m.notification_seed_order_body(),
      status: 'info',
      createdAt: subMinutes(now, 5).toISOString(),
      readAt: null,
      actions: [
        {
          key: 'view-orders',
          label: m.notification_seed_order_action(),
          variant: 'outline',
          to: '/orders',
          markAsRead: true,
        },
      ],
    },
    {
      id: 'seed-stock-01',
      title: m.notification_seed_stock_title(),
      body: m.notification_seed_stock_body(),
      status: 'warning',
      createdAt: subMinutes(now, 42).toISOString(),
      readAt: null,
      actions: [
        {
          key: 'open-products',
          label: m.notification_seed_stock_action(),
          variant: 'outline',
          to: '/products',
          markAsRead: true,
        },
      ],
    },
    {
      id: 'seed-welcome-01',
      title: m.notification_seed_welcome_title(),
      body: m.notification_seed_welcome_body(),
      status: 'success',
      createdAt: subHours(now, 3).toISOString(),
      readAt: subHours(now, 2).toISOString(),
    },
  ]
}

function serializeActions(actions?: readonly NotificationAction[]): NotificationAction[] | undefined {
  if (!actions?.length) return undefined
  const persistable = actions
    .filter((action) => Boolean(action.to))
    .map((action) => ({
      key: action.key,
      label: action.label,
      variant: action.variant,
      to: action.to,
      markAsRead: action.markAsRead,
      close: action.close,
    }))
  return persistable.length > 0 ? persistable : undefined
}

function loadInitialNotifications(): InboxNotification[] {
  const raw = safeStorageGet(STORAGE_KEY)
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
  try {
    const serializable = list.map((item) => ({
      ...item,
      actions: serializeActions(item.actions),
    }))
    safeStorageSet(STORAGE_KEY, JSON.stringify(serializable))
  } catch {
    // 忽略序列化异常
  }
}

const inboxItems = shallowRef<InboxNotification[]>(loadInitialNotifications())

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
    actions: serializeActions(payload.actions),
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
  }
}

export function markManyNotificationsAsRead(ids: readonly string[]): void {
  if (ids.length === 0) return
  const idSet = new Set(ids)
  const now = new Date().toISOString()
  let changed = false
  const next = inboxItems.value.map((item) => {
    if (idSet.has(item.id) && item.readAt === null) {
      changed = true
      return { ...item, readAt: now }
    }
    return item
  })
  if (changed) {
    updateInbox(next)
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
  }
}

export function removeInboxNotification(id: string): void {
  const next = inboxItems.value.filter((item) => item.id !== id)
  if (next.length !== inboxItems.value.length) {
    updateInbox(next)
  }
}

export function removeManyInboxNotifications(ids: readonly string[]): void {
  if (ids.length === 0) return
  const idSet = new Set(ids)
  const next = inboxItems.value.filter((item) => !idSet.has(item.id))
  if (next.length !== inboxItems.value.length) {
    updateInbox(next)
  }
}

export function clearInboxNotifications(): void {
  if (inboxItems.value.length === 0) return
  updateInbox([])
}

export function resetInboxNotifications(useSeeds = true): void {
  if (useSeeds) {
    safeStorageRemove(STORAGE_KEY)
    inboxItems.value = createSeedNotifications()
  } else {
    updateInbox([])
  }
}

/** 响应式通知中心组合式：返回只读列表、未读计数及全部状态变更操作 */
export function useNotificationCenter() {
  const notifications = computed<readonly InboxNotification[]>(() => {
    void currentLocale.value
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
  }
}
