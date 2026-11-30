import type { NotificationCategory, NotificationStatus } from '@/components/notification/types'

export type RealtimeConnectionState = 'idle' | 'disconnected' | 'connecting' | 'connected'

export type RealtimeSubscriptionState = 'unsubscribed' | 'subscribing' | 'subscribed'

export interface RealtimeTokenResponse {
  token: string
  expiresAt: string
}

export interface RealtimeSubscriptionTokenResponse {
  token: string
  channel: string
  expiresAt: string
}

export interface RealtimeNotificationEvent {
  type: 'notification.created'
  id?: string
  title: string
  body?: string
  status?: NotificationStatus
  category?: NotificationCategory
  inbox?: boolean
}

export interface RealtimeResourceEvent {
  type: 'resource.invalidated'
  resource: string
  id?: string
  reason?: string
  timestamp?: string
}

export type RealtimeDomainEvent = RealtimeNotificationEvent | RealtimeResourceEvent

export interface RealtimeEnvelope<TData = unknown> {
  id: string
  channel: string
  offset?: number
  data: TData
  receivedAt: string
}
