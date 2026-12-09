import type { StatusDotTone } from '@/components/display'
import { m } from '@/paraglide/messages'
import type { RealtimeConnectionState } from '@/types/realtime'

export const REALTIME_CONNECTION_STATE_META: Record<
  RealtimeConnectionState,
  { tone: StatusDotTone; label: () => string }
> = {
  connected: { tone: 'success', label: () => m.realtime_status_connected() },
  connecting: { tone: 'warning', label: () => m.realtime_status_connecting() },
  disconnected: { tone: 'danger', label: () => m.realtime_status_disconnected() },
  idle: { tone: 'neutral', label: () => m.realtime_status_idle() },
}
