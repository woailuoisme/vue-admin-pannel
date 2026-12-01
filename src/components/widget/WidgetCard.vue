<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { EmptyState, ErrorAlert } from '@/components/feedback'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import WidgetPollingControls from './components/WidgetPollingControls.vue'
import { useWidgetState } from './composables/useWidgetState'

const {
  title = undefined,
  description = undefined,
  loading = false,
  error = null,
  empty = false,
  emptyIcon = undefined,
  emptyTitle = undefined,
  emptyDescription = undefined,
  skeletonClass = 'h-64 w-full rounded-lg',
  pollingInterval = null,
  onRefresh = undefined,
  pausable = true,
  class: className = undefined,
} = defineProps<{
  title?: string
  description?: string
  loading?: boolean
  error?: string | Error | null
  empty?: boolean
  emptyIcon?: Component
  emptyTitle?: string
  emptyDescription?: string
  skeletonClass?: string
  pollingInterval?: number | string | null
  onRefresh?: () => Promise<void> | void
  pausable?: boolean
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  retry: []
}>()

const { polling, showSkeleton, activeError, errorMessage, handleRetry } = useWidgetState({
  loading: () => loading,
  error: () => error,
  pollingInterval: () => pollingInterval,
  onRefresh,
  onRetry: () => emit('retry'),
})

const hasChromeActions = computed(() => Boolean(polling.isEnabled.value || onRefresh))

defineExpose({
  refresh: polling.triggerRefresh,
  togglePause: polling.togglePause,
  isPaused: polling.isPaused,
  isRefreshing: polling.isRefreshing,
})
</script>

<template>
  <Card :class="cn('@container flex flex-col', className)">
    <CardHeader v-if="title || description || $slots.actions || hasChromeActions">
      <CardTitle v-if="title" class="truncate">{{ title }}</CardTitle>
      <CardDescription v-if="description">{{ description }}</CardDescription>
      <CardAction
        v-if="$slots.actions || hasChromeActions"
        class="flex flex-wrap items-center gap-2"
      >
        <slot name="actions" />
        <WidgetPollingControls
          v-if="hasChromeActions"
          :polling="polling"
          :pausable="pausable"
          :show-refresh="Boolean(onRefresh)"
        />
      </CardAction>
    </CardHeader>

    <CardContent class="flex flex-1 flex-col justify-center">
      <Skeleton v-if="showSkeleton" :class="skeletonClass" />

      <ErrorAlert
        v-else-if="activeError"
        :description="errorMessage || undefined"
        @retry="handleRetry"
      />

      <EmptyState
        v-else-if="empty"
        :icon="emptyIcon"
        :title="emptyTitle"
        :description="emptyDescription"
        class="border-0 py-8"
      />

      <slot v-else />
    </CardContent>
  </Card>
</template>
