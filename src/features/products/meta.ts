import { Package } from '@lucide/vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { i18n } from '@/locales'
import { fetchProducts } from './api'

export const productsMeta = defineResourceMeta({
  name: 'products',
  routes: { list: '/products' },
  meta: {
    icon: Package,
    label: () => i18n.global.t('nav.products'),
    title: () => i18n.global.t('products.title'),
  },
  globalSearch: {
    groupLabel: () => i18n.global.t('nav.commandProductsGroup'),
    search: async (query, limit, signal) => {
      const res = await fetchProducts({ page: 1, pageSize: limit, search: query }, signal)
      return res.items
    },
    getTitle: (item) => item.name,
    getSubtitle: (item) => item.sku,
    getTo: (item) => `/products?search=${encodeURIComponent(item.sku)}`,
  },
})
