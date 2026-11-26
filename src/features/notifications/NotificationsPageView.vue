<script setup lang="ts">
import { shallowRef } from 'vue'
import { Bell, BellPlus, SlidersHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import PageHeader from '@/components/PageHeader.vue'
import { notify, useNotificationCenter } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import NotificationInboxTab from './NotificationInboxTab.vue'
import NotificationPreferencesTab from './NotificationPreferencesTab.vue'

const isMockEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCK === 'true'

const { t } = useI18n()
const { unreadCount } = useNotificationCenter()

const activeTab = shallowRef<'inbox' | 'preferences'>('inbox')

function sendTestNotification() {
  notify()
    .title(t('notificationsPage.testTitle'))
    .body(t('notificationsPage.testBody'))
    .info()
    .action({
      label: t('notificationsPage.testAction'),
      to: '/orders',
      markAsRead: true,
    })
    .send({ inbox: true })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      :title="t('notificationsPage.title')"
      :description="t('notificationsPage.description')"
    >
      <template v-if="isMockEnabled" #actions>
        <Button type="button" variant="outline" size="sm" @click="sendTestNotification">
          <BellPlus data-icon="inline-start" />
          {{ t('notificationsPage.sendTest') }}
        </Button>
      </template>
    </PageHeader>

    <Tabs v-model="activeTab" class="flex flex-col gap-4">
      <TabsList class="w-fit">
        <TabsTrigger value="inbox">
          <Bell data-icon="inline-start" />
          {{ t('notificationsPage.tabInbox') }}
          <Badge v-if="unreadCount > 0" variant="secondary" class="ml-1.5">
            {{ unreadCount > 99 ? '99+' : unreadCount }}
          </Badge>
        </TabsTrigger>
        <TabsTrigger value="preferences">
          <SlidersHorizontal data-icon="inline-start" />
          {{ t('notificationsPage.tabPreferences') }}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="inbox">
        <NotificationInboxTab />
      </TabsContent>

      <TabsContent value="preferences">
        <NotificationPreferencesTab />
      </TabsContent>
    </Tabs>
  </div>
</template>
