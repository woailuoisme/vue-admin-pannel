<script setup lang="ts">
import { shallowRef } from 'vue'
import { Bell, BellPlus, SlidersHorizontal } from '@lucide/vue'
import { PageHeader } from '@/components/layout'
import { notify, useNotificationCenter } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import NotificationInboxTab from './NotificationInboxTab.vue'
import NotificationPreferencesTab from './NotificationPreferencesTab.vue'
import { m } from '@/paraglide/messages'

const isMockEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCK === 'true'

const { unreadCount } = useNotificationCenter()

const activeTab = shallowRef<'inbox' | 'preferences'>('inbox')

function sendTestNotification() {
  notify()
    .title(m.notifications_page_test_title())
    .body(m.notifications_page_test_body())
    .info()
    .action({
      label: m.notifications_page_test_action(),
      to: '/orders',
      markAsRead: true,
    })
    .send({ inbox: true })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="m.notifications_page_title()" :description="m.notifications_page_description()">
      <template v-if="isMockEnabled" #actions>
        <Button type="button" variant="outline" size="sm" @click="sendTestNotification">
          <BellPlus data-icon="inline-start" />
          {{ m.notifications_page_send_test() }}
        </Button>
      </template>
    </PageHeader>

    <Tabs v-model="activeTab" class="flex flex-col gap-4">
      <TabsList class="w-fit">
        <TabsTrigger value="inbox">
          <Bell data-icon="inline-start" />
          {{ m.notifications_page_tab_inbox() }}
          <Badge v-if="unreadCount > 0" variant="secondary">
            {{ unreadCount > 99 ? '99+' : unreadCount }}
          </Badge>
        </TabsTrigger>
        <TabsTrigger value="preferences">
          <SlidersHorizontal data-icon="inline-start" />
          {{ m.notifications_page_tab_preferences() }}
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
