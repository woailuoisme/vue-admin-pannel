<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AlertCircle, RefreshCw } from '@lucide/vue'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { m } from '@/paraglide/messages'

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
</script>

<template>
  <Alert variant="destructive" :class="className">
    <AlertCircle />
    <AlertTitle>{{ title ?? m.table_load_error_title() }}</AlertTitle>
    <AlertDescription v-if="description || !title">
      {{ description || m.table_load_error_desc() }}
    </AlertDescription>
    <AlertAction v-if="showRetry">
      <Button type="button" variant="outline" size="xs" :disabled="retrying" @click="emit('retry')">
        <Spinner v-if="retrying" data-icon="inline-start" />
        <RefreshCw v-else data-icon="inline-start" />
        {{ retryLabel ?? m.actions_retry() }}
      </Button>
    </AlertAction>
  </Alert>
</template>
