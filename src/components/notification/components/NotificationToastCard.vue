<script setup lang="ts">
import { computed, inject, type Component } from 'vue'
import { X } from '@lucide/vue'
import { routerKey } from 'vue-router'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { executeNotificationAction } from '../actions'
import { NOTIFICATION_STATUS_META } from '../status'
import type { NotificationAction, NotificationStatus } from '../types'
import { m } from '@/paraglide/messages'

const {
  notificationId,
  title,
  body = undefined,
  status,
  icon = undefined,
  actions = undefined,
  onDismiss,
} = defineProps<{
  notificationId: string
  title: string
  body?: string
  status: NotificationStatus
  icon?: Component
  actions?: readonly NotificationAction[]
  onDismiss: () => void
}>()

const router = inject(routerKey, null)

const resolvedIcon = computed(() => icon ?? NOTIFICATION_STATUS_META[status].icon)
const iconClass = computed(() => NOTIFICATION_STATUS_META[status].iconClass)

function handleAction(action: NotificationAction) {
  void executeNotificationAction(action, {
    notificationId,
    router,
    onClose: onDismiss,
  })
}
</script>

<template>
  <div
    class="flex w-80 max-w-full items-start gap-3 rounded-lg border bg-popover p-3.5 text-popover-foreground shadow-lg"
  >
    <component :is="resolvedIcon" :class="cn('mt-0.5 size-5 shrink-0', iconClass)" />

    <div class="flex min-w-0 flex-1 flex-col gap-1.5">
      <div class="flex items-start justify-between gap-2">
        <p class="text-sm font-medium leading-snug">{{ title }}</p>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          class="-mt-1 -mr-1.5 shrink-0 text-muted-foreground"
          :aria-label="m.actions_cancel()"
          @click="onDismiss"
        >
          <X />
        </Button>
      </div>

      <p v-if="body" class="text-xs leading-relaxed text-muted-foreground">
        {{ body }}
      </p>

      <div v-if="actions?.length" class="flex flex-wrap items-center gap-1.5 pt-1">
        <Button
          v-for="(action, idx) in actions"
          :key="action.key ?? idx"
          type="button"
          size="sm"
          :variant="action.variant ?? (idx === 0 ? 'default' : 'outline')"
          @click="handleAction(action)"
        >
          <component :is="action.icon" v-if="action.icon" data-icon="inline-start" />
          {{ action.label }}
        </Button>
      </div>
    </div>
  </div>
</template>
