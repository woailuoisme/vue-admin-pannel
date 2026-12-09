<script setup lang="ts">
import { computed } from 'vue'
import { EmptyState, ErrorAlert } from '@/components/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import StatCard from './StatCard.vue'
import WidgetPollingControls from './components/WidgetPollingControls.vue'
import { useWidgetState } from './composables/useWidgetState'
import type { StatItemConfig, StatsOverviewColumns } from './types'
import { resolveStatsGridClass } from './utils'
import { m } from '@/paraglide/messages'

const {
  stats = undefined,
  heading = undefined,
  description = undefined,
  columns = 4,
  loading = false,
  error = null,
  skeletonCount = 4,
  pollingInterval = null,
  onRefresh = undefined,
  pausable = true,
} = defineProps<{
  stats?: readonly StatItemConfig[]
  heading?: string
  description?: string
  columns?: StatsOverviewColumns
  loading?: boolean
  error?: string | Error | null
  skeletonCount?: number
  pollingInterval?: number | string | null
  onRefresh?: () => Promise<void> | void
  pausable?: boolean
}>()

const emit = defineEmits<{
  retry: []
}>()

const gridClass = computed(() => resolveStatsGridClass(columns))
const { polling, showSkeleton, activeError, errorMessage, handleRetry } = useWidgetState({
  loading: () => loading,
  error: () => error,
  pollingInterval: () => pollingInterval,
  getRefresh: () => onRefresh,
  onRetry: () => emit('retry'),
})
</script>

<template>
  <section class="flex flex-col gap-3">
    <div
      v-if="heading || description || polling.isEnabled.value || onRefresh || $slots.actions"
      class="flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex flex-col gap-0.5">
        <h2 v-if="heading" class="text-base font-semibold tracking-tight">{{ heading }}</h2>
        <p v-if="description" class="text-xs text-muted-foreground">{{ description }}</p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <slot name="actions" />
        <WidgetPollingControls :polling="polling" :pausable="pausable" :show-refresh="Boolean(onRefresh)" show-labels />
      </div>
    </div>

    <div v-if="showSkeleton" :class="cn('grid gap-4', gridClass)">
      <Skeleton v-for="i in skeletonCount" :key="i" class="h-32 w-full rounded-xl" />
    </div>

    <ErrorAlert v-else-if="activeError" :description="errorMessage || undefined" @retry="handleRetry" />

    <EmptyState
      v-else-if="!$slots.default && (!stats || stats.length === 0)"
      :title="m.table_empty_title()"
      :description="m.widget_no_chart_data()"
      class="border py-8"
    />

    <div v-else :class="cn('grid gap-4', gridClass)">
      <slot>
        <StatCard v-for="(item, idx) in stats" :key="item.key ?? idx" :stat="item" />
      </slot>
    </div>
  </section>
</template>
