import type { UserRole, UserStatus } from '@/lib/api-types'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { i18n } from '@/locales'

export const USER_ROLE_CATALOG = defineEnumCatalog<UserRole>([
  { value: 'admin', label: () => i18n.global.t('users.role.admin'), variant: 'default' },
  { value: 'viewer', label: () => i18n.global.t('users.role.viewer'), variant: 'secondary' },
])

export const USER_STATUS_CATALOG = defineEnumCatalog<UserStatus>([
  {
    value: 'active',
    label: () => i18n.global.t('users.status.active'),
    variant: 'outline',
    dot: 'success',
  },
  {
    value: 'banned',
    label: () => i18n.global.t('users.status.banned'),
    variant: 'destructive',
    dot: 'danger',
  },
])
