<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

defineProps<{
  title?: string
  description?: string
}>()

const emit = defineEmits<{
  retry: []
}>()

const { t } = useI18n()
</script>

<template>
  <Alert variant="destructive">
    <AlertTitle>{{ title || t('table.loadErrorTitle') }}</AlertTitle>
    <AlertDescription class="flex flex-col gap-3">
      <span>{{ description || t('table.loadErrorDesc') }}</span>
      <Button type="button" variant="outline" size="sm" class="self-start" @click="emit('retry')">
        <RefreshCw data-icon="inline-start" />
        {{ t('actions.retry') }}
      </Button>
    </AlertDescription>
  </Alert>
</template>
