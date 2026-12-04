import { isNavigationFailure, NavigationFailureType, type RouteLocationRaw, type Router } from 'vue-router'
import { extractErrorMessage } from '@/lib/api-error'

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
  onError: (message: string) => void,
  fallbackMessage: string,
): Promise<boolean> {
  try {
    const failure = await router.push(to)
    if (failure && !isIgnorableNavigationFailure(failure)) {
      onError(failure.message)
      return false
    }
    return !failure
  } catch (error) {
    if (!isIgnorableNavigationFailure(error)) {
      onError(extractErrorMessage(error, fallbackMessage))
    }
    return false
  }
}
