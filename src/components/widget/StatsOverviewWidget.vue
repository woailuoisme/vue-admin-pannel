<script setup lang="ts">
import { computed } from 'vue'
import { Pause, Play, RefreshCw } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import StatCard from './StatCard.vue'
import { useWidgetPolling } from './composables/useWidgetPolling'
import type { StatItemConfig, StatsOverviewColumns } from './types'
import { resolveStatsGridClass } from './utils'

const {
  stats,
  heading = undefined,
  description = undefined,
  columns = 4,
  loading = false,
  skeletonCount = 4,
  pollingInterval = null,
  onRefresh = undefined,
  pausable = true,
} = defineProps<{
  stats: readonly StatItemConfig[]
  heading?: string
  description?: string
  columns?: StatsOverviewColumns
  loading?: boolean
  skeletonCount?: number
  pollingInterval?: number | string | null
  onRefresh?: () => Promise<void> | void
  pausable?: boolean
}>()

const { t } = useI18n()
const gridClass = computed(() => resolveStatsGridClass(columns))
const polling = useWidgetPolling({
  interval: () => pollingInterval,
  onRefresh,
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

    <div v-if="loading" :class="cn('grid gap-4', gridClass)">
      <Skeleton v-for="i in skeletonCount" :key="i" class="h-32 w-full rounded-xl" />
    </div>

    <div v-else :class="cn('grid gap-4', gridClass)">
      <StatCard v-for="(item, idx) in stats" :key="item.key ?? idx" :stat="item" />
    </div>
  </section>
</template>
