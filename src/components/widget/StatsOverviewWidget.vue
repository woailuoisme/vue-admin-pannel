<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { EmptyState, ErrorAlert } from '@/components/feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import type { Stat } from './Stat'
import StatCard from './StatCard.vue'
import WidgetPollingControls from './components/WidgetPollingControls.vue'
import { useWidgetState } from './composables/useWidgetState'
import type { StatsOverviewColumns } from './types'
import { resolveStatsGridClass } from './utils'

const {
  stats,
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
  stats: readonly Stat[]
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

const { t } = useI18n()
const gridClass = computed(() => resolveStatsGridClass(columns))
const { polling, showSkeleton, activeError, errorMessage, handleRetry } = useWidgetState({
  loading: () => loading,
  error: () => error,
  pollingInterval: () => pollingInterval,
  onRefresh,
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
        <WidgetPollingControls
          :polling="polling"
          :pausable="pausable"
          :show-refresh="Boolean(onRefresh)"
          show-labels
        />
      </div>
    </div>

    <div v-if="showSkeleton" :class="cn('grid gap-4', gridClass)">
      <Skeleton v-for="i in skeletonCount" :key="i" class="h-32 w-full rounded-xl" />
    </div>

    <ErrorAlert
      v-else-if="activeError"
      :description="errorMessage || undefined"
      @retry="handleRetry"
    />

    <EmptyState
      v-else-if="stats.length === 0"
      :title="t('table.emptyTitle')"
      :description="t('widget.noChartData')"
      class="border py-8"
    />

    <div v-else :class="cn('grid gap-4', gridClass)">
      <StatCard v-for="(item, idx) in stats" :key="item.toConfig().key ?? idx" :stat="item" />
    </div>
  </section>
</template>
