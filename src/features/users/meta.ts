import { Users } from '@lucide/vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { i18n } from '@/locales'
import { fetchUsers } from './api'

export const usersMeta = defineResourceMeta({
  name: 'users',
  routes: { list: '/users' },
  meta: {
    icon: Users,
    label: () => i18n.global.t('nav.users'),
    title: () => i18n.global.t('users.title'),
  },
  globalSearch: {
    groupLabel: () => i18n.global.t('nav.commandUsersGroup'),
    search: async (query, limit, signal) => {
      const res = await fetchUsers({ page: 1, pageSize: limit, search: query }, signal)
      return res.items
    },
    getTitle: (item) => item.name,
    getSubtitle: (item) => item.email,
    getTo: (item) => `/users?search=${encodeURIComponent(item.email)}`,
  },
})
