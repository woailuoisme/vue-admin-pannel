import { ShoppingCart } from '@lucide/vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { fetchOrders } from './api'
import { m } from '@/paraglide/messages'

export const ordersMeta = defineResourceMeta({
  name: 'orders',
  routes: {
    list: '/orders',
    show: (id: string) => `/orders/${id}`,
  },
  meta: {
    icon: ShoppingCart,
    label: () => m.nav_orders(),
    title: () => m.orders_title(),
  },
  globalSearch: {
    groupLabel: () => m.nav_command_orders_group(),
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
