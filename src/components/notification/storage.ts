/** 安全读取浏览器 localStorage，兼容 SSR 与隐私模式 */
export function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}
