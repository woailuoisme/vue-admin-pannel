import { ShoppingCart } from '@lucide/vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { i18n } from '@/locales'
import { fetchOrders } from './api'

export const ordersMeta = defineResourceMeta({
  name: 'orders',
  routes: {
    list: '/orders',
    show: (id: string) => `/orders/${id}`,
  },
  meta: {
    icon: ShoppingCart,
    label: () => i18n.global.t('nav.orders'),
    title: () => i18n.global.t('orders.title'),
  },
  globalSearch: {
    groupLabel: () => i18n.global.t('nav.commandOrdersGroup'),
    monoTitle: true,
    search: async (query, limit, signal) => {
      const res = await fetchOrders({ page: 1, pageSize: limit, search: query }, signal)
      return res.items
    },
    getTitle: (item) => item.orderNo,
    getSubtitle: (item) => item.customerName,
    getTo: (item) => `/orders/${item.id}`,
  },
})
