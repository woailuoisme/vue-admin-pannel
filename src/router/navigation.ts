import { inject } from 'vue'
import {
  isNavigationFailure,
  NavigationFailureType,
  routeLocationKey,
  routerKey,
  type RouteLocationNormalizedLoaded,
  type RouteLocationRaw,
  type Router,
} from 'vue-router'
import { extractErrorMessage } from '@/lib/api-error'

/** 安全读取可选 Router 实例（在无路由上下文的单测或独立组件中返回 null） */
export function tryUseRouter(): Router | null {
  return inject(routerKey, null)
}

/** 安全读取可选当前路由对象（在无路由上下文的单测或独立组件中返回 null） */
export function tryUseRoute(): RouteLocationNormalizedLoaded | null {
  return inject(routeLocationKey, null)
}

/** 重复点击当前路由或主动取消/重定向导致的预期内导航失败，无需向用户报错 */
export function isIgnorableNavigationFailure(error: unknown): boolean {
  return isNavigationFailure(
    error,
    NavigationFailureType.duplicated | NavigationFailureType.cancelled | NavigationFailureType.aborted,
  )
}

/** 统一站内编程式跳转：过滤可忽略的导航中断，将其余异常与非预期 failure 收敛为单条错误提示 */
export async function navigateSafely(
  router: Router,
  to: RouteLocationRaw,
  onError?: (message: string) => void,
  fallbackMessage = '',
  options?: { replace?: boolean },
): Promise<boolean> {
  try {
    const failure = await (options?.replace ? router.replace(to) : router.push(to))
    if (failure && !isIgnorableNavigationFailure(failure)) {
      onError?.(failure.message)
      return false
    }
    return !failure
  } catch (error) {
    if (!isIgnorableNavigationFailure(error)) {
      onError?.(extractErrorMessage(error, fallbackMessage))
    }
    return false
  }
}
