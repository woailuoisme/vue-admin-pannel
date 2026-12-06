import { Package } from '@lucide/vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { fetchProducts } from './api'
import { m } from '@/paraglide/messages'

export const productsMeta = defineResourceMeta({
  name: 'products',
  routes: { list: '/products' },
  meta: {
    icon: Package,
    label: () => m.nav_products(),
    title: () => m.products_title(),
  },
  globalSearch: {
    groupLabel: () => m.nav_command_products_group(),
    search: async (query, limit, signal) => {
      const res = await fetchProducts({ page: 1, pageSize: limit, search: query }, signal)
      return res.items
    },
    getTitle: (item) => item.name,
    getSubtitle: (item) => item.sku,
    getTo: (item) => `/products?search=${encodeURIComponent(item.sku)}`,
  },
})
