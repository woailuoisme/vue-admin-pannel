<script setup lang="ts">
import { computed } from 'vue'
import { Pause, Play, RefreshCw } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { EmptyState, ErrorAlert } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { cn } from 'cn'
import type { Stat } from './Stat'
import StatCard from './StatCard.vue'
import { useWidgetPolling } from './composables/useWidgetPolling'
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
const polling = useWidgetPolling({
  interval: () => pollingInterval,
  onRefresh,
})
const showSkeleton = useDelayedLoading(() => loading, { delayMs: 150, minDurationMs: 250 })

const activeError = computed(() => error ?? polling.error.value)
const errorMessage = computed(() => {
  const err = activeError.value
  if (!err) return undefined
  return err instanceof Error ? err.message : err
})

function handleRetry() {
  if (onRefresh) {
    void polling.triggerRefresh()
  }
  emit('retry')
}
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
        <Button
          v-if="polling.isEnabled.value && pausable"
          type="button"
          variant="ghost"
          size="xs"
          :aria-label="
            polling.isPaused.value ? t('widget.resumePolling') : t('widget.pausePolling')
          "
          @click="polling.togglePause"
        >
          <Play v-if="polling.isPaused.value" data-icon="inline-start" />
          <Pause v-else data-icon="inline-start" />
          <span>{{
            polling.isPaused.value ? t('widget.pollingPaused') : t('widget.pollingLive')
          }}</span>
        </Button>

        <Button
          v-if="onRefresh"
          type="button"
          variant="outline"
          size="xs"
          :disabled="polling.isRefreshing.value"
          :aria-label="t('widget.refresh')"
          @click="polling.triggerRefresh"
        >
          <RefreshCw
            data-icon="inline-start"
            :class="cn(polling.isRefreshing.value && 'animate-spin')"
          />
          <span>{{ t('widget.refresh') }}</span>
        </Button>
      </div>
    </div>

    <div v-if="showSkeleton" :class="cn('grid gap-4', gridClass)">
      <Skeleton v-for="i in skeletonCount" :key="i" class="h-32 w-full rounded-xl" />
    </div>

    <ErrorAlert v-else-if="activeError" :description="errorMessage" @retry="handleRetry" />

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
