import { FolderTree } from '@lucide/vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { m } from '@/paraglide/messages'

export const categoriesMeta = defineResourceMeta({
  name: 'categories',
  routes: { list: '/categories' },
  meta: {
    icon: FolderTree,
    label: () => m.nav_categories(),
    title: () => m.categories_title(),
  },
})
