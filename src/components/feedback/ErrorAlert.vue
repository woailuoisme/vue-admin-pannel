<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertCircle, RefreshCw } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

const {
  title = undefined,
  description = undefined,
  retryLabel = undefined,
  retrying = false,
  showRetry = true,
  class: className = undefined,
} = defineProps<{
  title?: string
  description?: string
  retryLabel?: string
  retrying?: boolean
  showRetry?: boolean
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  retry: []
}>()

const { t } = useI18n()
</script>

<template>
  <Alert variant="destructive" :class="className">
    <AlertCircle />
    <AlertTitle>{{ title ?? t('table.loadErrorTitle') }}</AlertTitle>
    <AlertDescription v-if="description || !title">
      {{ description || t('table.loadErrorDesc') }}
    </AlertDescription>
    <AlertAction v-if="showRetry">
      <Button type="button" variant="outline" size="xs" :disabled="retrying" @click="emit('retry')">
        <Spinner v-if="retrying" data-icon="inline-start" />
        <RefreshCw v-else data-icon="inline-start" />
        {{ retryLabel ?? t('actions.retry') }}
      </Button>
    </AlertAction>
  </Alert>
</template>
