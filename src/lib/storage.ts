/**
 * 安全获取浏览器 localStorage，兼容 SSR 与隐私模式/受限上下文。
 */
function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function safeStorageGet(key: string): string | null {
  const storage = getSafeStorage()
  if (!storage) return null
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

export function safeStorageSet(key: string, value: string): boolean {
  const storage = getSafeStorage()
  if (!storage) return false
  try {
    storage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function safeStorageRemove(key: string): boolean {
  const storage = getSafeStorage()
  if (!storage) return false
  try {
    storage.removeItem(key)
    return true
  } catch {
    return false
  }
}
