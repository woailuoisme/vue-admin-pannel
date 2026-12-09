import type { Router } from 'vue-router'
import { navigateSafely } from '@/router/navigation'
import { notify } from '@/components/notification'
import { registerHttpAuthHandlers } from '@/lib/http'
import type { useAuthStore } from '@/stores/auth'
import { m } from '@/paraglide/messages'

export interface WireAuthRuntimeOptions {
  authStore: ReturnType<typeof useAuthStore>
  router?: Router
}

/**
 * 显式装配 HTTP 鉴权处理器与会话失效跳转，将全局运行时接线与 Pinia store 状态隔离。
 */
export function wireAuthRuntime({ authStore, router }: WireAuthRuntimeOptions): () => void {
  registerHttpAuthHandlers({
    getAccessToken: () => authStore.accessToken,
    refreshToken: authStore.refreshSession,
    onAuthFailure: () => {
      authStore.clearSession()
      if (!router) return
      const current = router.currentRoute.value
      if (current.meta.public !== true && current.path !== '/login') {
        void navigateSafely(
          router,
          {
            path: '/login',
            query: current.fullPath !== '/' ? { redirect: current.fullPath } : undefined,
          },
          undefined,
          '',
          { replace: true },
        )
      }
    },
    onForbidden: (error, ctx) => {
      notify.error(error.message || m.auth_forbidden())
      if (!ctx?.skipPermissionsSync && authStore.accessToken) {
        void authStore.syncAuthorization()
      }
    },
    onPermissionsVersion: (nextVersion) => {
      if (authStore.accessToken && authStore.permissionsVersion !== nextVersion) {
        void authStore.syncAuthorization()
      }
    },
  })

  return () => registerHttpAuthHandlers(null)
}
