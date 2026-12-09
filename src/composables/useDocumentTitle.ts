import { onScopeDispose, toValue, watchEffect, type MaybeRefOrGetter } from 'vue'
import { m } from '@/paraglide/messages'

/**
 * 响应式同步浏览器文档标题（支持纯值、Ref 或 Getter 页面标题），作用域销毁时恢复默认应用名。
 */
export function useDocumentTitle(sectionTitle: MaybeRefOrGetter<string | undefined>) {
  const configuredTitle = import.meta.env.VITE_APP_TITLE?.trim() || ''

  const resolveAppName = () => configuredTitle || m.app_name()

  watchEffect(() => {
    if (typeof document === 'undefined') return
    const title = toValue(sectionTitle)
    const appName = resolveAppName()
    document.title = title ? `${title} - ${appName}` : appName
  })

  onScopeDispose(() => {
    if (typeof document === 'undefined') return
    document.title = resolveAppName()
  })
}
