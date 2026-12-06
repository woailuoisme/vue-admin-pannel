import { onScopeDispose, watch } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { notify } from '@/components/notification'
import { m } from '@/paraglide/messages'

const PWA_UPDATE_NOTIFICATION_ID = 'pwa-update-available'
const UPDATE_CHECK_MIN_INTERVAL_MS = 5 * 60 * 1000

/**
 * 注册 PWA Service Worker 并在检测到新版本时弹出温和的刷新提示，
 * 避免静默强制重载打断用户当前正在填写的表单。
 */
export function usePwaUpdate() {
  let stopVisibilityCheck: (() => void) | null = null

  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration || typeof document === 'undefined') return
      let lastCheckedAt = Date.now()
      const handleVisibilityChange = () => {
        if (document.visibilityState !== 'visible') return
        const now = Date.now()
        if (now - lastCheckedAt < UPDATE_CHECK_MIN_INTERVAL_MS) return
        lastCheckedAt = now
        void registration.update().catch(() => {})
      }
      document.addEventListener('visibilitychange', handleVisibilityChange)
      stopVisibilityCheck = () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange)
      }
    },
  })

  onScopeDispose(() => {
    stopVisibilityCheck?.()
    stopVisibilityCheck = null
  })

  watch(
    needRefresh,
    (available) => {
      if (!available) return
      notify.info(m.pwa_update_available_title(), {
        id: PWA_UPDATE_NOTIFICATION_ID,
        body: m.pwa_update_available_desc(),
        persistent: true,
        actions: [
          {
            label: m.pwa_update_refresh_action(),
            onClick: () => updateServiceWorker(true),
          },
        ],
      })
    },
    { immediate: true },
  )

  return {
    needRefresh,
    updateServiceWorker,
  }
}
