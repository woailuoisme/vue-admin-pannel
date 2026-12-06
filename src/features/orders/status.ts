import { Check, CheckCircle2, Truck, XCircle } from '@lucide/vue'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { m } from '@/paraglide/messages'

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled'

export const ORDER_STATUS_CATALOG = defineEnumCatalog<OrderStatus>([
  {
    value: 'pending',
    label: () => m.orders_status_pending(),
    tabLabel: () => m.orders_tabs_pending(),
    variant: 'outline',
    dot: 'warning',
    icon: Check,
  },
  {
    value: 'paid',
    label: () => m.orders_status_paid(),
    tabLabel: () => m.orders_tabs_paid(),
    variant: 'secondary',
    dot: 'info',
    icon: CheckCircle2,
  },
  {
    value: 'shipped',
    label: () => m.orders_status_shipped(),
    tabLabel: () => m.orders_tabs_shipped(),
    variant: 'default',
    dot: 'info',
    icon: Truck,
  },
  {
    value: 'completed',
    label: () => m.orders_status_completed(),
    tabLabel: () => m.orders_tabs_completed(),
    variant: 'secondary',
    dot: 'success',
    icon: Check,
  },
  {
    value: 'cancelled',
    label: () => m.orders_status_cancelled(),
    tabLabel: () => m.orders_tabs_cancelled(),
    variant: 'destructive',
    dot: 'danger',
    icon: XCircle,
  },
])

export const ORDER_TRANSITIONS: Record<
  OrderStatus,
  readonly { target: OrderStatus; variant: 'default' | 'destructive' | 'outline' }[]
> = {
  pending: [
    { target: 'paid', variant: 'default' },
    { target: 'cancelled', variant: 'destructive' },
  ],
  paid: [
    { target: 'shipped', variant: 'default' },
    { target: 'cancelled', variant: 'destructive' },
  ],
  shipped: [{ target: 'completed', variant: 'default' }],
  completed: [],
  cancelled: [],
}
