<script setup lang="ts">
import { computed, useId } from 'vue'
import { RotateCcw } from '@lucide/vue'
import { notify, useNotificationPreferences, type NotificationPreferences } from '@/components/notification'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { m } from '@/paraglide/messages'

const idPrefix = useId()
const { preferences, setPreference, resetPreferences } = useNotificationPreferences()

const preferenceRows = computed<readonly { key: keyof NotificationPreferences; title: string; description: string }[]>(
  () => [
    {
      key: 'orders',
      title: m.notifications_page_pref_orders_title(),
      description: m.notifications_page_pref_orders_desc(),
    },
    {
      key: 'inventory',
      title: m.notifications_page_pref_inventory_title(),
      description: m.notifications_page_pref_inventory_desc(),
    },
    {
      key: 'bulkTasks',
      title: m.notifications_page_pref_bulk_title(),
      description: m.notifications_page_pref_bulk_desc(),
    },
    {
      key: 'system',
      title: m.notifications_page_pref_system_title(),
      description: m.notifications_page_pref_system_desc(),
    },
    {
      key: 'toastEnabled',
      title: m.notifications_page_pref_toast_title(),
      description: m.notifications_page_pref_toast_desc(),
    },
  ],
)

function handleReset() {
  resetPreferences()
  notify.info(m.notifications_page_prefs_reset_success())
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ m.notifications_page_prefs_title() }}</CardTitle>
      <CardDescription>{{ m.notifications_page_prefs_description() }}</CardDescription>
      <CardAction>
        <Button type="button" variant="outline" size="sm" @click="handleReset">
          <RotateCcw data-icon="inline-start" />
          {{ m.notifications_page_prefs_reset() }}
        </Button>
      </CardAction>
    </CardHeader>

    <CardContent class="flex flex-col gap-0">
      <template v-for="(row, index) in preferenceRows" :key="row.key">
        <Separator v-if="index > 0" />
        <Field orientation="horizontal" class="py-4">
          <FieldContent>
            <FieldLabel :for="`${idPrefix}-${row.key}`">{{ row.title }}</FieldLabel>
            <FieldDescription>{{ row.description }}</FieldDescription>
          </FieldContent>
          <Switch
            :id="`${idPrefix}-${row.key}`"
            :model-value="preferences[row.key]"
            :aria-label="row.title"
            @update:model-value="(val) => setPreference(row.key, Boolean(val))"
          />
        </Field>
      </template>
    </CardContent>
  </Card>
</template>
