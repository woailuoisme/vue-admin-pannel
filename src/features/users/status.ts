import type { UserRole, UserStatus } from '@/lib/api-types'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { m } from '@/paraglide/messages'

export const USER_ROLE_CATALOG = defineEnumCatalog<UserRole>([
  { value: 'admin', label: () => m.users_role_admin(), variant: 'default' },
  { value: 'viewer', label: () => m.users_role_viewer(), variant: 'secondary' },
])

export const USER_STATUS_CATALOG = defineEnumCatalog<UserStatus>([
  {
    value: 'active',
    label: () => m.users_status_active(),
    variant: 'outline',
    dot: 'success',
  },
  {
    value: 'banned',
    label: () => m.users_status_banned(),
    variant: 'destructive',
    dot: 'danger',
  },
])
