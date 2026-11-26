import { computed, shallowRef } from 'vue'
import type { NotificationCategory } from './types'

export type NotificationPreferences = Record<NotificationCategory, boolean> & {
  toastEnabled: boolean
}

const STORAGE_KEY = 'vue-admin:notification-prefs:v1'

const DEFAULT_PREFERENCES: NotificationPreferences = {
  orders: true,
  inventory: true,
  bulkTasks: true,
  system: true,
  toastEnabled: true,
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function loadPreferences(): NotificationPreferences {
  const storage = getStorage()
  if (!storage) {
    return { ...DEFAULT_PREFERENCES }
  }
  const raw = storage.getItem(STORAGE_KEY)
  if (!raw) {
    return { ...DEFAULT_PREFERENCES }
  }
  try {
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>
    return {
      orders: typeof parsed.orders === 'boolean' ? parsed.orders : DEFAULT_PREFERENCES.orders,
      inventory:
        typeof parsed.inventory === 'boolean' ? parsed.inventory : DEFAULT_PREFERENCES.inventory,
      bulkTasks:
        typeof parsed.bulkTasks === 'boolean' ? parsed.bulkTasks : DEFAULT_PREFERENCES.bulkTasks,
      system: typeof parsed.system === 'boolean' ? parsed.system : DEFAULT_PREFERENCES.system,
      toastEnabled:
        typeof parsed.toastEnabled === 'boolean'
          ? parsed.toastEnabled
          : DEFAULT_PREFERENCES.toastEnabled,
    }
  } catch {
    return { ...DEFAULT_PREFERENCES }
  }
}

function persistPreferences(next: NotificationPreferences) {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // 忽略隐私模式或配额异常
  }
}

const prefsState = shallowRef<NotificationPreferences>(loadPreferences())

export function getNotificationPreferences(): Readonly<NotificationPreferences> {
  return prefsState.value
}

export function setNotificationPreference<K extends keyof NotificationPreferences>(
  key: K,
  value: NotificationPreferences[K],
): void {
  const next: NotificationPreferences = {
    ...prefsState.value,
    [key]: value,
  }
  prefsState.value = next
  persistPreferences(next)
}

export function resetNotificationPreferences(): void {
  const next = { ...DEFAULT_PREFERENCES }
  prefsState.value = next
  persistPreferences(next)
}

/** 通知频道偏好设置状态与持久化控制 */
export function useNotificationPreferences() {
  const preferences = computed<Readonly<NotificationPreferences>>(() => prefsState.value)

  return {
    preferences,
    setPreference: setNotificationPreference,
    resetPreferences: resetNotificationPreferences,
  }
}
