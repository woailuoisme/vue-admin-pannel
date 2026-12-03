import { FolderTree } from '@lucide/vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { i18n } from '@/locales'

export const categoriesMeta = defineResourceMeta({
  name: 'categories',
  routes: { list: '/categories' },
  meta: {
    icon: FolderTree,
    label: () => i18n.global.t('nav.categories'),
    title: () => i18n.global.t('categories.title'),
  },
})
