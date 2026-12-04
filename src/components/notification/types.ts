import type { Component } from 'vue'
import type { ButtonVariants } from '@/components/ui/button'

export type NotificationStatus = 'info' | 'success' | 'warning' | 'danger'

export type NotificationCategory = 'orders' | 'inventory' | 'bulkTasks' | 'system'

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

export interface NotificationProvider {
  fetchList: () => Promise<InboxNotification[]>
  markAsRead?: (id: string) => Promise<void>
  markManyAsRead?: (ids: readonly string[]) => Promise<void>
  markAsUnread?: (id: string) => Promise<void>
  markAllAsRead?: () => Promise<void>
  remove?: (id: string) => Promise<void>
  removeMany?: (ids: readonly string[]) => Promise<void>
  clear?: () => Promise<void>
  pollingMs?: number | null
  onError?: (error: unknown, operation: string) => void
}
