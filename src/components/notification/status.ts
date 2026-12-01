import type { Component } from 'vue'
import { AlertTriangle, CheckCircle2, Info, OctagonX } from '@lucide/vue'
import type { NotificationStatus } from './types'

export interface NotificationStatusMeta {
  icon: Component
  iconClass: string
}

export const NOTIFICATION_STATUS_META: Record<NotificationStatus, NotificationStatusMeta> = {
  info: { icon: Info, iconClass: 'text-primary' },
  success: { icon: CheckCircle2, iconClass: 'text-(--chart-2)' },
  warning: { icon: AlertTriangle, iconClass: 'text-(--chart-4)' },
  danger: { icon: OctagonX, iconClass: 'text-destructive' },
}
