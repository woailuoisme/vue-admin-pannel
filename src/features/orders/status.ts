import { Check, CheckCircle2, Truck, XCircle } from '@lucide/vue'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { i18n } from '@/locales'

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled'

export const ORDER_STATUS_CATALOG = defineEnumCatalog<OrderStatus>([
  {
    value: 'pending',
    label: () => i18n.global.t('orders.status.pending'),
    tabLabel: () => i18n.global.t('orders.tabs.pending'),
    variant: 'outline',
    dot: 'warning',
    icon: Check,
  },
  {
    value: 'paid',
    label: () => i18n.global.t('orders.status.paid'),
    tabLabel: () => i18n.global.t('orders.tabs.paid'),
    variant: 'secondary',
    dot: 'info',
    icon: CheckCircle2,
  },
  {
    value: 'shipped',
    label: () => i18n.global.t('orders.status.shipped'),
    tabLabel: () => i18n.global.t('orders.tabs.shipped'),
    variant: 'default',
    dot: 'info',
    icon: Truck,
  },
  {
    value: 'completed',
    label: () => i18n.global.t('orders.status.completed'),
    tabLabel: () => i18n.global.t('orders.tabs.completed'),
    variant: 'secondary',
    dot: 'success',
    icon: Check,
  },
  {
    value: 'cancelled',
    label: () => i18n.global.t('orders.status.cancelled'),
    tabLabel: () => i18n.global.t('orders.tabs.cancelled'),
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
