<script setup lang="ts">
import { computed } from 'vue'
import { RotateCcw } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { notify, useNotificationPreferences, type NotificationPreferences } from '@/components/notification'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'

const { t } = useI18n()
const { preferences, setPreference, resetPreferences } = useNotificationPreferences()

const preferenceRows = computed<readonly { key: keyof NotificationPreferences; title: string; description: string }[]>(
  () => [
    {
      key: 'orders',
      title: t('notificationsPage.prefOrdersTitle'),
      description: t('notificationsPage.prefOrdersDesc'),
    },
    {
      key: 'inventory',
      title: t('notificationsPage.prefInventoryTitle'),
      description: t('notificationsPage.prefInventoryDesc'),
    },
    {
      key: 'bulkTasks',
      title: t('notificationsPage.prefBulkTitle'),
      description: t('notificationsPage.prefBulkDesc'),
    },
    {
      key: 'system',
      title: t('notificationsPage.prefSystemTitle'),
      description: t('notificationsPage.prefSystemDesc'),
    },
    {
      key: 'toastEnabled',
      title: t('notificationsPage.prefToastTitle'),
      description: t('notificationsPage.prefToastDesc'),
    },
  ],
)

function handleReset() {
  resetPreferences()
  notify.info(t('notificationsPage.prefsResetSuccess'))
}
</script>

<template>
  <Card>
    <CardHeader class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-col gap-1">
        <CardTitle>{{ t('notificationsPage.prefsTitle') }}</CardTitle>
        <CardDescription>{{ t('notificationsPage.prefsDescription') }}</CardDescription>
      </div>
      <Button type="button" variant="outline" size="sm" @click="handleReset">
        <RotateCcw data-icon="inline-start" />
        {{ t('notificationsPage.prefsReset') }}
      </Button>
    </CardHeader>

    <CardContent class="flex flex-col gap-0">
      <template v-for="(row, index) in preferenceRows" :key="row.key">
        <Separator v-if="index > 0" />
        <Field orientation="horizontal" class="py-4">
          <FieldContent>
            <FieldLabel :for="`notif-pref-${row.key}`">{{ row.title }}</FieldLabel>
            <FieldDescription>{{ row.description }}</FieldDescription>
          </FieldContent>
          <Switch
            :id="`notif-pref-${row.key}`"
            :model-value="preferences[row.key]"
            :aria-label="row.title"
            @update:model-value="(val) => setPreference(row.key, Boolean(val))"
          />
        </Field>
      </template>
    </CardContent>
  </Card>
</template>
