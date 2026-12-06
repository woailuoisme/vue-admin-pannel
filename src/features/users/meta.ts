import { Users } from '@lucide/vue'
import { defineResourceMeta } from '@/lib/resource-meta'
import { fetchUsers } from './api'
import { m } from '@/paraglide/messages'

export const usersMeta = defineResourceMeta({
  name: 'users',
  routes: { list: '/users' },
  meta: {
    icon: Users,
    label: () => m.nav_users(),
    title: () => m.users_title(),
  },
  globalSearch: {
    groupLabel: () => m.nav_command_users_group(),
    search: async (query, limit, signal) => {
      const res = await fetchUsers({ page: 1, pageSize: limit, search: query }, signal)
      return res.items
    },
    getTitle: (item) => item.name,
    getSubtitle: (item) => item.email,
    getTo: (item) => `/users?search=${encodeURIComponent(item.email)}`,
  },
})
