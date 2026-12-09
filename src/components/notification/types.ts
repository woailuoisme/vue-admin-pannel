import type { Component } from 'vue'
import type { ButtonVariants } from '@/components/ui/button'

export const NOTIFICATION_STATUSES = ['info', 'success', 'warning', 'danger'] as const
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number]

export const NOTIFICATION_CATEGORIES = ['orders', 'inventory', 'bulkTasks', 'system'] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]

export function isNotificationStatus(value: unknown): value is NotificationStatus {
  return typeof value === 'string' && (NOTIFICATION_STATUSES as readonly string[]).includes(value)
}

export function isNotificationCategory(value: unknown): value is NotificationCategory {
  return typeof value === 'string' && (NOTIFICATION_CATEGORIES as readonly string[]).includes(value)
}

export interface NotificationAction {
  key?: string
  label: string
  icon?: Component
  variant?: ButtonVariants['variant']
  to?: string
  onClick?: () => void | Promise<void>
  markAsRead?: boolean
  close?: boolean
}

export interface NotificationPayload {
  id?: string
  title: string
  body?: string
  status?: NotificationStatus
  icon?: Component
  duration?: number
  persistent?: boolean
  actions?: readonly NotificationAction[]
  category?: NotificationCategory
  /** 为 true 时同步归档至顶部通知中心收件箱 */
  inbox?: boolean
}

export interface InboxNotification {
  id: string
  title: string
  body?: string
  status: NotificationStatus
  createdAt: string
  readAt: string | null
  actions?: readonly NotificationAction[]
}
