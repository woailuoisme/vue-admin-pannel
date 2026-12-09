<script setup lang="ts">
import { computed } from 'vue'
import { Calendar, Clock, ShieldCheck, ShieldAlert } from '@lucide/vue'
import { DetailItem, DetailList } from '@/components/infolist'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { USER_ROLE_CATALOG, USER_STATUS_CATALOG } from '@/features/users/status'
import { formatUtcDateTime } from '@/lib/date'
import type { AuthUser } from '@/types/auth'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'

const { user } = defineProps<{
  user: AuthUser
}>()

const initials = computed(() => {
  const normalized = user.name.trim()
  return (normalized || 'U').slice(0, 2).toUpperCase()
})
</script>

<template>
  <Card>
    <CardContent class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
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
              {{ user.emailVerified ? m.profile_email_verified() : m.profile_email_unverified() }}
            </Badge>
          </div>

          <p class="truncate text-sm text-muted-foreground">{{ user.email }}</p>
        </div>
      </div>

      <Separator class="lg:hidden" />

      <DetailList :columns="2" class="lg:min-w-80">
        <DetailItem
          :label="m.profile_last_login_at()"
          :value="formatUtcDateTime(user.lastLoginAt, currentLocale)"
          :icon="Clock"
        />
        <DetailItem
          :label="m.profile_created_at()"
          :value="formatUtcDateTime(user.createdAt, currentLocale)"
          :icon="Calendar"
        />
      </DetailList>
    </CardContent>
  </Card>
</template>
