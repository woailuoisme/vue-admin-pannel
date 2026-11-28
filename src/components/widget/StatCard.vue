<script setup lang="ts">
import { computed } from 'vue'
import { clamp } from 'es-toolkit/math'
import { Info, TrendingDown, TrendingUp } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from 'cn'
import StatSparkline from './components/StatSparkline.vue'
import type { StatItemConfig } from './types'
import { normalizeSparklinePoints, TONE_ACCENT_CLASS_MAP, TONE_ICON_BG_CLASS_MAP } from './utils'

const { stat } = defineProps<{
  stat: StatItemConfig
}>()

const router = useRouter()

const hasValue = computed(
  () => stat.value !== null && stat.value !== undefined && String(stat.value) !== '',
)
const displayValue = computed(() =>
  hasValue.value ? String(stat.value) : (stat.placeholder ?? '-'),
)

const isPositive = computed(() => (stat.deltaPct ?? 0) >= 0)
const deltaText = computed(() => {
  if (stat.deltaPct == null) return ''
  const sign = stat.deltaPct > 0 ? '+' : ''
  return `${sign}${stat.deltaPct}%`
})

const resolvedTone = computed(() => {
  if (stat.color) return stat.color
  if (stat.deltaPct != null) {
    return isPositive.value ? 'success' : 'danger'
  }
  return 'primary'
})

const toneClass = computed(() => TONE_ACCENT_CLASS_MAP[resolvedTone.value])
const iconBgClass = computed(() => TONE_ICON_BG_CLASS_MAP[resolvedTone.value])
const descriptionToneClass = computed(() =>
  stat.descriptionTone ? TONE_ACCENT_CLASS_MAP[stat.descriptionTone] : 'text-muted-foreground',
)

const sparklinePoints = computed(() => normalizeSparklinePoints(stat.chart))

const progressPercentage = computed(() => {
  if (!stat.progress) return null
  const max = stat.progress.max && stat.progress.max > 0 ? stat.progress.max : 100
  const pct = (stat.progress.value / max) * 100
  return clamp(Math.round(pct), 0, 100)
})

const isClickable = computed(() => Boolean(stat.to || stat.onClick))
const iconAtStart = computed(() => Boolean(stat.icon && stat.iconPosition === 'start'))

function handleCardActivate() {
  if (stat.onClick) {
    stat.onClick()
    return
  }
  if (stat.to) {
    void router.push(stat.to)
  }
}
</script>

<template>
  <Card
    :role="isClickable ? 'button' : undefined"
    :tabindex="isClickable ? 0 : undefined"
    :class="
      cn(
        '@container overflow-hidden transition-colors',
        isClickable &&
          'cursor-pointer hover:border-primary/40 hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      )
    "
    @click="handleCardActivate"
    @keydown.enter.prevent="handleCardActivate"
    @keydown.space.prevent="handleCardActivate"
  >
    <CardHeader class="flex flex-row items-center justify-between gap-2 pb-2">
      <div class="flex min-w-0 items-center gap-1.5">
        <CardDescription class="truncate">{{ stat.label }}</CardDescription>
        <TooltipProvider v-if="stat.tooltip" :delay-duration="200">
          <Tooltip>
            <TooltipTrigger as-child>
              <button
                type="button"
                class="inline-flex shrink-0 text-muted-foreground hover:text-foreground"
                @click.stop
              >
                <Info class="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent class="max-w-xs">{{ stat.tooltip }}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <Badge v-if="stat.badge" :variant="stat.badge.variant ?? 'secondary'">
          {{ stat.badge.label }}
        </Badge>
        <component
          :is="stat.icon"
          v-if="stat.icon && !iconAtStart"
          class="size-4 text-muted-foreground"
        />
      </div>
    </CardHeader>

    <CardContent class="flex flex-col gap-3">
      <div
        class="flex flex-col gap-2.5 @[240px]:flex-row @[240px]:items-end @[240px]:justify-between"
      >
        <div class="flex min-w-0 items-center gap-3">
          <div
            v-if="iconAtStart"
            :class="cn('flex size-10 shrink-0 items-center justify-center rounded-lg', iconBgClass)"
          >
            <component :is="stat.icon" class="size-5" />
          </div>
          <div
            :class="
              cn(
                'truncate text-2xl font-bold tracking-tight tabular-nums',
                !hasValue && 'text-muted-foreground font-normal',
              )
            "
          >
            {{ displayValue }}
          </div>
        </div>

        <StatSparkline
          v-if="sparklinePoints.length > 0"
          :points="sparklinePoints"
          :type="stat.chartType ?? 'area'"
          :tone-class="toneClass"
        />
      </div>

      <div v-if="progressPercentage !== null && stat.progress" class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span v-if="stat.progress.label" class="truncate">{{ stat.progress.label }}</span>
          <span v-if="stat.progress.showValue !== false" class="ml-auto font-medium tabular-nums">
            {{ progressPercentage }}%
          </span>
        </div>
        <Progress :model-value="progressPercentage" />
      </div>

      <div
        v-if="stat.deltaPct != null || stat.description"
        class="flex flex-wrap items-center gap-2 text-xs"
      >
        <Badge v-if="stat.deltaPct != null" :variant="isPositive ? 'secondary' : 'destructive'">
          <TrendingUp v-if="isPositive" />
          <TrendingDown v-else />
          <span class="tabular-nums">{{ deltaText }}</span>
        </Badge>

        <span v-if="stat.deltaLabel" class="text-muted-foreground">{{ stat.deltaLabel }}</span>

        <span
          v-if="stat.description"
          :class="cn('inline-flex items-center gap-1', descriptionToneClass)"
        >
          <component
            :is="stat.descriptionIcon"
            v-if="stat.descriptionIcon && stat.descriptionIconPosition !== 'after'"
            class="size-3.5 shrink-0"
          />
          <span>{{ stat.description }}</span>
          <component
            :is="stat.descriptionIcon"
            v-if="stat.descriptionIcon && stat.descriptionIconPosition === 'after'"
            class="size-3.5 shrink-0"
          />
        </span>
      </div>
    </CardContent>
  </Card>
</template>
