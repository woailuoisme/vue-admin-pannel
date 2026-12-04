<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ArrowRight, BellOff, CheckCheck, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { navigateSafely } from '@/router/navigation'
import { EmptyState } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { createEnumSetter } from '@/lib/reactive'
import { notify } from '../notify'
import { useNotificationCenter } from '../store'
import NotificationItem from './NotificationItem.vue'

const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()
const router = useRouter()
const { notifications, unreadNotifications, unreadCount, markAsRead, markAsUnread, markAllAsRead, remove, clear } =
  useNotificationCenter()

const activeTab = shallowRef<'all' | 'unread'>('all')
const onTabChange = createEnumSetter(['all', 'unread'], (next) => {
  activeTab.value = next
})

const visibleItems = computed(() => (activeTab.value === 'unread' ? unreadNotifications.value : notifications.value))

async function handleViewAll() {
  open.value = false
  if (router) {
    await navigateSafely(router, '/notifications', notify.error, t('actions.operationFailed'))
  }
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent class="flex flex-col gap-0 p-0 sm:max-w-md">
      <SheetHeader class="px-4 pt-4 pb-3">
        <div class="flex items-center gap-2 pr-6">
          <SheetTitle>{{ t('notification.title') }}</SheetTitle>
          <Badge v-if="unreadCount > 0" variant="secondary">
            {{ t('notification.unreadCount', { count: unreadCount }) }}
          </Badge>
        </div>
        <SheetDescription>{{ t('notification.description') }}</SheetDescription>
      </SheetHeader>

      <div class="flex flex-wrap items-center justify-between gap-2 px-4 pb-3">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          :model-value="activeTab"
          @update:model-value="onTabChange"
        >
          <ToggleGroupItem value="all">{{ t('notification.tabAll') }}</ToggleGroupItem>
          <ToggleGroupItem value="unread">
            {{ t('notification.tabUnread') }}
            <span v-if="unreadCount > 0" class="ml-1 text-xs text-muted-foreground"> ({{ unreadCount }}) </span>
          </ToggleGroupItem>
        </ToggleGroup>

        <div class="flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" :disabled="unreadCount === 0" @click="markAllAsRead">
            <CheckCheck data-icon="inline-start" />
            {{ t('notification.markAllRead') }}
          </Button>
          <Button type="button" variant="ghost" size="sm" :disabled="notifications.length === 0" @click="clear">
            <Trash2 data-icon="inline-start" />
            {{ t('notification.clearAll') }}
          </Button>
        </div>
      </div>

      <Separator />

      <ScrollArea class="min-h-0 flex-1">
        <div v-if="visibleItems.length > 0" class="flex flex-col gap-2.5 p-4">
          <NotificationItem
            v-for="item in visibleItems"
            :key="item.id"
            :item="item"
            @read="markAsRead"
            @unread="markAsUnread"
            @remove="remove"
            @navigated="open = false"
          />
        </div>

        <EmptyState
          v-else
          :icon="BellOff"
          :title="activeTab === 'unread' ? t('notification.emptyUnreadTitle') : t('notification.emptyAllTitle')"
          :description="activeTab === 'unread' ? t('notification.emptyUnreadDesc') : t('notification.emptyAllDesc')"
          class="border-0 py-16"
        />
      </ScrollArea>

      <Separator />

      <div class="p-2">
        <Button type="button" variant="ghost" size="sm" class="w-full justify-between" @click="handleViewAll">
          <span>{{ t('notification.viewAll') }}</span>
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </SheetContent>
  </Sheet>
</template>
