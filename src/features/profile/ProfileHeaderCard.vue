<script setup lang="ts">
import { computed } from 'vue'
import { Calendar, Clock, ShieldCheck, ShieldAlert } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Infolist, TextEntry } from '@/components/infolist'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { USER_ROLE_CATALOG, USER_STATUS_CATALOG } from '@/features/users/status'
import type { AuthUser } from '@/lib/api-types'

const { user } = defineProps<{
  user: AuthUser
}>()

const { t } = useI18n()

const initials = computed(() => {
  const normalized = user.name.trim()
  return (normalized || 'U').slice(0, 2).toUpperCase()
})

const metaSchema = [
  TextEntry.make<AuthUser>('lastLoginAt')
    .label(() => t('profile.lastLoginAt'))
    .icon(Clock)
    .dateTime(),
  TextEntry.make<AuthUser>('createdAt')
    .label(() => t('profile.createdAt'))
    .icon(Calendar)
    .dateTime(),
]
</script>

<template>
  <Card>
    <CardContent class="flex flex-col gap-4 pt-6 lg:flex-row lg:items-center lg:justify-between">
      <div class="flex items-center gap-4">
        <Avatar size="lg">
          <AvatarFallback class="text-base font-semibold">
            {{ initials }}
          </AvatarFallback>
        </Avatar>

        <div class="flex min-w-0 flex-col gap-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="truncate text-lg font-semibold">{{ user.name }}</h2>
            <Badge :variant="USER_ROLE_CATALOG.getVariant(user.role)">
              {{ USER_ROLE_CATALOG.get(user.role)?.label() ?? user.role }}
            </Badge>
            <Badge :variant="USER_STATUS_CATALOG.getVariant(user.status)">
              {{ USER_STATUS_CATALOG.get(user.status)?.label() ?? user.status }}
            </Badge>
            <Badge variant="outline" class="gap-1">
              <ShieldCheck v-if="user.emailVerified" class="text-primary" />
              <ShieldAlert v-else class="text-muted-foreground" />
              {{ user.emailVerified ? t('profile.emailVerified') : t('profile.emailUnverified') }}
            </Badge>
          </div>

          <p class="truncate text-sm text-muted-foreground">{{ user.email }}</p>
        </div>
      </div>

      <Separator class="lg:hidden" />

      <Infolist :record="user" :schema="metaSchema" :columns="2" class="lg:min-w-80" />
    </CardContent>
  </Card>
</template>
