import { markRaw, type Component } from 'vue'
import { toast } from 'vue-sonner'
import { i18n } from '@/locales'
import NotificationToastCard from './components/NotificationToastCard.vue'
import { getNotificationPreferences } from './preferences'
import { markNotificationAsRead, pushInboxNotification } from './store'
import type { NotificationAction, NotificationCategory, NotificationPayload, NotificationStatus } from './types'

export type NotificationShorthandOptions = Omit<NotificationPayload, 'title' | 'status'>

function dispatchNotification(
  payload: NotificationPayload,
  opts: { showToast?: boolean; inbox?: boolean } = {},
): string {
  const id = payload.id ?? crypto.randomUUID()
  const status: NotificationStatus = payload.status ?? 'info'
  const prefs = getNotificationPreferences()

  if (opts.inbox || payload.inbox) {
    pushInboxNotification({ ...payload, id, status })
  }

  if (opts.showToast === false || !prefs.toastEnabled || (payload.category && !prefs[payload.category])) {
    return id
  }

  const duration = payload.persistent ? Infinity : payload.duration
  const actions = payload.actions ?? []
  const needsRichCard = actions.length > 1 || actions.some((action) => Boolean(action.to)) || Boolean(payload.icon)

  if (needsRichCard) {
    toast.custom(markRaw(NotificationToastCard), {
      id,
      duration,
      componentProps: {
        notificationId: id,
        title: payload.title,
        body: payload.body,
        status,
        icon: payload.icon,
        actions,
        onDismiss: () => toast.dismiss(id),
      },
    })
    return id
  }

  const singleAction = actions[0]
  const hasSonnerData = Boolean(payload.id) || Boolean(payload.body) || duration !== undefined || Boolean(singleAction)

  const sonnerData = hasSonnerData
    ? {
        id,
        ...(payload.body ? { description: payload.body } : {}),
        ...(duration !== undefined ? { duration } : {}),
        ...(singleAction
          ? {
              action: {
                label: singleAction.label,
                onClick: () => {
                  if (singleAction.markAsRead !== false) {
                    markNotificationAsRead(id)
                  }
                  void Promise.resolve(singleAction.onClick?.())
                    .catch((error) => {
                      notify.error(error instanceof Error ? error.message : i18n.global.t('actions.operationFailed'))
                    })
                    .finally(() => {
                      if (singleAction.close !== false) {
                        toast.dismiss?.(id)
                      }
                    })
                },
              },
            }
          : {}),
      }
    : undefined

  const toastByStatus: Record<NotificationStatus, typeof toast.info> = {
    success: toast.success,
    danger: toast.error,
    warning: toast.warning,
    info: toast.info,
  }
  if (sonnerData) {
    toastByStatus[status](payload.title, sonnerData)
  } else {
    toastByStatus[status](payload.title)
  }

  return id
}

/** Filament 5 风格链式通知构建器 */
export class NotificationBuilder {
  #payload: NotificationPayload

  constructor(initial: Partial<NotificationPayload> = {}) {
    this.#payload = {
      title: '',
      status: 'info',
      ...initial,
    }
  }

  id(id: string): this {
    this.#payload.id = id
    return this
  }

  title(title: string): this {
    this.#payload.title = title
    return this
  }

  body(body: string): this {
    this.#payload.body = body
    return this
  }

  status(status: NotificationStatus): this {
    this.#payload.status = status
    return this
  }

  category(category: NotificationCategory): this {
    this.#payload.category = category
    return this
  }

  success(): this {
    return this.status('success')
  }

  info(): this {
    return this.status('info')
  }

  warning(): this {
    return this.status('warning')
  }

  danger(): this {
    return this.status('danger')
  }

  error(): this {
    return this.status('danger')
  }

  icon(icon: Component): this {
    this.#payload.icon = icon
    return this
  }

  duration(ms: number): this {
    this.#payload.duration = ms
    return this
  }

  seconds(sec: number): this {
    this.#payload.duration = Math.max(0, sec) * 1000
    return this
  }

  persistent(): this {
    this.#payload.persistent = true
    return this
  }

  action(action: NotificationAction): this {
    this.#payload.actions = [...(this.#payload.actions ?? []), action]
    return this
  }

  actions(actions: readonly NotificationAction[]): this {
    this.#payload.actions = actions
    return this
  }

  /** 弹出即时通知（传入 `{ inbox: true }` 可同步归档至顶部通知中心） */
  send(options?: { inbox?: boolean }): string {
    return dispatchNotification(this.#payload, {
      showToast: true,
      inbox: options?.inbox ?? this.#payload.inbox,
    })
  }

  /** 仅静默推送至顶部通知中心收件箱（不弹出 Toast） */
  sendToInbox(): string {
    return dispatchNotification(this.#payload, { showToast: false, inbox: true })
  }
}

interface NotifyCallable {
  (initial?: Partial<NotificationPayload>): NotificationBuilder
  success: (title: string, options?: NotificationShorthandOptions) => string
  info: (title: string, options?: NotificationShorthandOptions) => string
  warning: (title: string, options?: NotificationShorthandOptions) => string
  danger: (title: string, options?: NotificationShorthandOptions) => string
  error: (title: string, options?: NotificationShorthandOptions) => string
  promise: typeof toast.promise
  dismiss: typeof toast.dismiss
}

function createNotify(): NotifyCallable {
  const callable = ((initial?: Partial<NotificationPayload>) => new NotificationBuilder(initial)) as NotifyCallable

  callable.success = (title, options) => dispatchNotification({ ...options, title, status: 'success' })
  callable.info = (title, options) => dispatchNotification({ ...options, title, status: 'info' })
  callable.warning = (title, options) => dispatchNotification({ ...options, title, status: 'warning' })
  callable.danger = (title, options) => dispatchNotification({ ...options, title, status: 'danger' })
  callable.error = (title, options) => dispatchNotification({ ...options, title, status: 'danger' })
  callable.promise = toast.promise
  callable.dismiss = toast.dismiss

  return callable
}

/** 统一通知入口：支持 `notify().title(...).success().send()` 链式构建与 `notify.success(...)` 快捷调用 */
export const notify: NotifyCallable = createNotify()
