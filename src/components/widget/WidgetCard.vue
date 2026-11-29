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
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { cn } from 'cn'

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
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  retry: []
}>()

const showSkeleton = useDelayedLoading(() => loading, { delayMs: 150, minDurationMs: 250 })
const errorMessage = computed(() =>
  error instanceof Error ? error.message : typeof error === 'string' ? error : '',
)
</script>

<template>
  <Card :class="cn('@container flex flex-col', className)">
    <CardHeader v-if="title || description || $slots.actions">
      <CardTitle v-if="title" class="truncate">{{ title }}</CardTitle>
      <CardDescription v-if="description">{{ description }}</CardDescription>
      <CardAction v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
        <slot name="actions" />
      </CardAction>
    </CardHeader>

    <CardContent class="flex flex-1 flex-col justify-center">
      <Skeleton v-if="showSkeleton" :class="skeletonClass" />

      <ErrorAlert
        v-else-if="error"
        :description="errorMessage || undefined"
        @retry="emit('retry')"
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
