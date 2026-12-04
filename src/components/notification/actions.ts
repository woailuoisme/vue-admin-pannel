import type { Router } from 'vue-router'
import { extractErrorMessage } from '@/lib/api-error'
import { i18n } from '@/locales'
import { isIgnorableNavigationFailure, navigateSafely } from '@/router/navigation'
import { notify } from './notify'
import { markNotificationAsRead } from './store'
import type { NotificationAction } from './types'

export interface ExecuteNotificationActionContext {
  notificationId: string
  router?: Router | null
  markRead?: (id: string) => void
  onNavigated?: () => void
  onClose?: () => void
}

/** 统一执行通知动作按钮（标记已读、执行回调、站内路由跳转与收尾关闭） */
export async function executeNotificationAction(
  action: NotificationAction,
  ctx: ExecuteNotificationActionContext,
): Promise<void> {
  if (action.markAsRead !== false) {
    ;(ctx.markRead ?? markNotificationAsRead)(ctx.notificationId)
  }
  const fallbackMsg = i18n.global.t('actions.operationFailed')
  try {
    await action.onClick?.()
    if (action.to && ctx.router) {
      const navigated = await navigateSafely(ctx.router, action.to, notify.error, fallbackMsg)
      if (navigated) {
        ctx.onNavigated?.()
      }
    }
  } catch (error) {
    if (!isIgnorableNavigationFailure(error)) {
      notify.error(extractErrorMessage(error, fallbackMsg))
    }
  } finally {
    if (action.close !== false) {
      ctx.onClose?.()
    }
  }
}
