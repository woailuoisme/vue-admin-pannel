<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Bell } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useNotificationCenter } from '../store'
import NotificationDrawer from './NotificationDrawer.vue'
import { m } from '@/paraglide/messages'

const { unreadCount } = useNotificationCenter()
const drawerOpen = shallowRef(false)

const badgeLabel = computed(() => (unreadCount.value > 99 ? '99+' : String(unreadCount.value)))
</script>

<template>
  <Button
    type="button"
    variant="ghost"
    size="icon"
    class="relative"
    :aria-label="m.notification_bell_aria_label()"
    @click="drawerOpen = true"
  >
    <Bell />
    <Badge
      v-if="unreadCount > 0"
      variant="destructive"
      class="absolute -top-1 -right-1 h-4 min-w-4 justify-center px-1 text-xs leading-none"
    >
      {{ badgeLabel }}
    </Badge>
  </Button>

  <NotificationDrawer v-model:open="drawerOpen" />
</template>
