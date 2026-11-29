<script setup lang="ts">
import { computed } from 'vue'
import { Check, RotateCcw, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { cn } from 'cn'
import { StatusDot } from '@/components/display'
import { Button } from '@/components/ui/button'
import { formatRelativeTime } from '@/lib/format'
import { NOTIFICATION_STATUS_META } from '../status'
import type { InboxNotification, NotificationAction } from '../types'

const props = defineProps<{
  item: InboxNotification
}>()

const emit = defineEmits<{
  read: [id: string]
  unread: [id: string]
  remove: [id: string]
  navigated: []
}>()

const { t, locale } = useI18n()
const router = useRouter()

const isUnread = computed(() => props.item.readAt === null)
const statusMeta = computed(() => NOTIFICATION_STATUS_META[props.item.status])
const relativeTime = computed(() => formatRelativeTime(props.item.createdAt, locale.value))

async function handleAction(action: NotificationAction) {
  if (action.markAsRead !== false && isUnread.value) {
    emit('read', props.item.id)
  }
  try {
    await action.onClick?.()
    if (action.to && router) {
      await router.push(action.to)
      emit('navigated')
    }
  } catch {
    // 动作执行或导航中止时不抛未捕获 rejection
  }
}
</script>

<template>
  <div
    :data-unread="isUnread ? 'true' : 'false'"
    :class="
      cn(
        'group relative flex items-start gap-3 rounded-lg border p-3 transition-colors',
        isUnread ? 'bg-accent/50' : 'bg-card',
      )
    "
  >
    <slot name="leading" />
    <component :is="statusMeta.icon" :class="cn('mt-0.5 size-4 shrink-0', statusMeta.iconClass)" />

    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <div class="flex items-start justify-between gap-2">
        <div class="flex min-w-0 items-center gap-2">
          <StatusDot v-if="isUnread" tone="info" />
          <p class="truncate text-sm font-medium">{{ item.title }}</p>
        </div>

        <div class="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            :aria-label="isUnread ? t('notification.markAsRead') : t('notification.markAsUnread')"
            @click="isUnread ? emit('read', item.id) : emit('unread', item.id)"
          >
            <Check v-if="isUnread" />
            <RotateCcw v-else />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="text-muted-foreground"
            :aria-label="t('notification.remove')"
            @click="emit('remove', item.id)"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <p v-if="item.body" class="text-xs leading-relaxed text-muted-foreground">
        {{ item.body }}
      </p>

      <div
        v-if="item.actions?.length || relativeTime"
        class="flex flex-wrap items-center justify-between gap-2 pt-1"
      >
        <div v-if="item.actions?.length" class="flex flex-wrap items-center gap-1.5">
          <Button
            v-for="(action, idx) in item.actions"
            :key="action.key ?? idx"
            type="button"
            size="sm"
            :variant="action.variant ?? 'outline'"
            @click="handleAction(action)"
          >
            <component :is="action.icon" v-if="action.icon" data-icon="inline-start" />
            {{ action.label }}
          </Button>
        </div>
        <span v-if="relativeTime" class="ml-auto text-[11px] text-muted-foreground">
          {{ relativeTime }}
        </span>
      </div>
    </div>
  </div>
</template>
