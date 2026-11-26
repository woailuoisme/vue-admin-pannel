<script setup lang="ts">
import { computed } from 'vue'
import { Calendar, Clock, ShieldCheck, ShieldAlert } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import type { AuthUser } from '@/lib/api-types'
import { formatUtcDateTime } from '@/lib/format'

const props = defineProps<{
  user: AuthUser
}>()

const { t, locale } = useI18n()

const initials = computed(() => {
  const normalized = props.user.name.trim()
  return (normalized || 'U').slice(0, 2).toUpperCase()
})

const lastLoginFormatted = computed(() => formatUtcDateTime(props.user.lastLoginAt, locale.value))
const createdFormatted = computed(() => formatUtcDateTime(props.user.createdAt, locale.value))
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
            <Badge :variant="user.role === 'admin' ? 'default' : 'secondary'">
              {{ t(`users.role.${user.role}`) }}
            </Badge>
            <Badge :variant="user.status === 'active' ? 'secondary' : 'destructive'">
              {{ t(`users.status.${user.status}`) }}
            </Badge>
            <Badge variant="outline" class="gap-1">
              <ShieldCheck v-if="user.emailVerified" class="size-3.5 text-primary" />
              <ShieldAlert v-else class="size-3.5 text-muted-foreground" />
              {{ user.emailVerified ? t('profile.emailVerified') : t('profile.emailUnverified') }}
            </Badge>
          </div>

          <p class="truncate text-sm text-muted-foreground">{{ user.email }}</p>
        </div>
      </div>

      <Separator class="lg:hidden" />

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-6">
        <div class="flex items-center gap-2 text-sm">
          <Clock class="size-4 shrink-0 text-muted-foreground" />
          <div class="flex flex-col">
            <span class="text-xs text-muted-foreground">{{ t('profile.lastLoginAt') }}</span>
            <span class="font-medium tabular-nums">{{ lastLoginFormatted }}</span>
          </div>
        </div>

        <div class="flex items-center gap-2 text-sm">
          <Calendar class="size-4 shrink-0 text-muted-foreground" />
          <div class="flex flex-col">
            <span class="text-xs text-muted-foreground">{{ t('profile.createdAt') }}</span>
            <span class="font-medium tabular-nums">{{ createdFormatted }}</span>
          </div>
        </div>
      </div>
    </CardContent>
  </Card>
</template>
