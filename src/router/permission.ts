import type { NavigationGuardWithThis, RouteLocationNormalized, Router } from 'vue-router'
import { notify } from '@/components/notification'
import { compactUrlString } from '@/lib/url'
import { i18n } from '@/locales'
import { appAbility, checkPermissionMeta } from '@/plugins/casl'
import { useAuthStore } from '@/stores/auth'
import type { AppAbility } from '@/types/permission'

/** 校验已认证用户是否具备访问目标路由所需的角色或 CASL 权限 */
export function evaluateRouteAccess(
  to: Pick<RouteLocationNormalized, 'meta'>,
  ability: AppAbility = appAbility,
): boolean {
  const authStore = useAuthStore()

  if (to.meta.roles && to.meta.roles.length > 0) {
    const hasMatchedRole = to.meta.roles.some((code) => authStore.hasRole(code))
    if (!hasMatchedRole) {
      return false
    }
  }

  if (to.meta.permission && !checkPermissionMeta(ability, to.meta.permission)) {
    return false
  }

  return true
}

/** 校验并归一化站内重定向路径，防御协议相对地址、反斜杠与登录页自循环 */
export function resolveSafeRedirect(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback
  const normalized = compactUrlString(raw.trim())
  if (!normalized.startsWith('/') || normalized.startsWith('//') || normalized.startsWith('/\\')) {
    return fallback
  }
  return /^\/login(?:[?#]|$)/.test(normalized) ? fallback : normalized
}

/** 创建统一的认证与 CASL RBAC 路由前置守卫 */
export function createPermissionGuard(ability: AppAbility = appAbility): NavigationGuardWithThis<undefined> {
  return async (to, from) => {
    const isPublicRoute = to.meta.public === true
    if (isPublicRoute && to.path !== '/login') {
      return
    }

    const authStore = useAuthStore()
    await authStore.bootstrapSession()

    if (!authStore.isAuthenticated && !isPublicRoute) {
      return {
        path: '/login',
        query: to.fullPath !== '/' ? { redirect: to.fullPath } : undefined,
      }
    }

    if (authStore.isAuthenticated && to.path === '/login') {
      return resolveSafeRedirect(to.query.redirect, '/')
    }

    if (authStore.isAuthenticated && !isPublicRoute && to.path !== '/403') {
      if (!authStore.permissionsLoaded && authStore.permissionsError !== null) {
        await authStore.syncAuthorization()
      }
      if (!evaluateRouteAccess(to, ability)) {
        if (from.matched.length > 0) {
          notify.warning(i18n.global.t('auth.forbidden'))
        }
        return {
          path: '/403',
          query: to.fullPath && to.fullPath !== '/403' ? { from: to.fullPath } : undefined,
        }
      }
    }
  }
}

/** 在 Router 实例上挂载全局鉴权守卫 */
export function registerPermissionGuard(router: Router, ability: AppAbility = appAbility): void {
  router.beforeEach(createPermissionGuard(ability))
}
