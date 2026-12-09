<script setup lang="ts">
import { computed, onWatcherCleanup, shallowRef, watch } from 'vue'
import { animate, useReducedMotion } from 'motion-v'
import { clamp } from 'es-toolkit/math'
import { Info, TrendingDown, TrendingUp } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { SparklineChart, type SparklineTone } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { cn } from 'cn'
import type { StatItemConfig, WidgetColorTone } from './types'
import { normalizeSparklinePoints, TONE_ACCENT_CLASS_MAP, TONE_ICON_BG_CLASS_MAP } from './utils'

const { stat } = defineProps<{
  stat: StatItemConfig
}>()

const hasValue = computed(() => stat.value !== null && stat.value !== undefined && String(stat.value) !== '')
const numericValue = computed(() => (typeof stat.value === 'number' ? stat.value : null))
const reduceMotion = useReducedMotion()
const animatedValue = shallowRef(0)
let hasAnimatedOnce = false

watch(
  numericValue,
  (target) => {
    if (target === null) return
    if (reduceMotion.value) {
      animatedValue.value = target
      return
    }
    const controls = animate(animatedValue.value, target, {
      duration: hasAnimatedOnce ? 0.25 : 0.6,
      ease: 'easeOut',
      onUpdate: (latest) => {
        animatedValue.value = latest
      },
    })
    hasAnimatedOnce = true
    onWatcherCleanup(() => controls.stop())
  },
  { immediate: true },
)

function countFractionDigits(num: number): number {
  if (!Number.isFinite(num) || Number.isInteger(num)) return 0
  const str = String(num)
  const expIndex = str.indexOf('e-')
  if (expIndex !== -1) {
    const exp = Number(str.slice(expIndex + 2))
    const mantissaFrac = (str.slice(0, expIndex).split('.')[1] ?? '').length
    return Math.min(20, mantissaFrac + (Number.isFinite(exp) ? exp : 0))
  }
  return Math.min(20, (str.split('.')[1] ?? '').length)
}

/** 整数目标取整，小数目标按原精度或显式 maximumFractionDigits 展示，避免硬截断高精度配置 */
function formatNumeric(value: number, target: number, maximumFractionDigits?: number): string {
  const targetDecimals = countFractionDigits(target)
  const hasMax = typeof maximumFractionDigits === 'number' && Number.isFinite(maximumFractionDigits)
  const clampedMax = hasMax ? Math.max(0, Math.min(20, Math.trunc(maximumFractionDigits))) : targetDecimals
  const decimals = Math.min(targetDecimals, clampedMax)
  if (decimals === 0) return String(Math.round(value))
  return value.toFixed(decimals)
}

const displayValue = computed(() => {
  if (!hasValue.value) return stat.placeholder ?? '-'
  if (numericValue.value !== null) {
    return formatNumeric(animatedValue.value, numericValue.value, stat.maximumFractionDigits)
  }
  return String(stat.value)
})

const isPositive = computed(() => (stat.deltaPct ?? 0) >= 0)
const deltaText = computed(() => {
  if (stat.deltaPct == null) return ''
  const sign = stat.deltaPct > 0 ? '+' : ''
  return `${sign}${stat.deltaPct}%`
})

const resolvedTone = computed<WidgetColorTone>(() => {
  if (stat.color) return stat.color
  if (stat.deltaPct != null) {
    return isPositive.value ? 'success' : 'danger'
  }
  return 'primary'
})

const resolvedSparklineTone = computed<SparklineTone>(() => {
  switch (resolvedTone.value) {
    case 'success':
      return 'success'
    case 'warning':
      return 'warning'
    case 'danger':
      return 'destructive'
    case 'neutral':
      return 'neutral'
    default:
      return 'primary'
  }
})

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

const isLinkTrigger = computed(() => Boolean(stat.to && !stat.onClick))
const isClickable = computed(() => Boolean(stat.to || stat.onClick))
const iconAtStart = computed(() => Boolean(stat.icon && stat.iconPosition === 'start'))

function handleCardActivate() {
  stat.onClick?.()
}
</script>

<template>
  <Card
    :class="
      cn(
        '@container relative overflow-hidden transition-colors',
        isClickable &&
          'hover:border-primary/40 hover:bg-muted/20 has-[[data-slot=stat-card-trigger]:focus-visible]:ring-2 has-[[data-slot=stat-card-trigger]:focus-visible]:ring-ring',
      )
    "
  >
    <CardHeader class="pb-2">
      <div class="flex min-w-0 items-center gap-1.5">
        <RouterLink
          v-if="isLinkTrigger && stat.to"
          :to="stat.to"
          data-slot="stat-card-trigger"
          class="min-w-0 cursor-pointer truncate text-left text-sm text-muted-foreground focus-visible:outline-none after:absolute after:inset-0"
        >
          {{ stat.label }}
        </RouterLink>
        <button
          v-else-if="stat.onClick"
          type="button"
          data-slot="stat-card-trigger"
          class="min-w-0 cursor-pointer truncate text-left text-sm text-muted-foreground focus-visible:outline-none after:absolute after:inset-0"
          @click="handleCardActivate()"
        >
          {{ stat.label }}
        </button>
        <CardDescription v-else class="truncate">{{ stat.label }}</CardDescription>
        <SafeTooltip v-if="stat.tooltip" :content="stat.tooltip">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            :aria-label="stat.tooltip"
            class="relative z-10 size-5 shrink-0 text-muted-foreground hover:text-foreground"
            @click.stop
          >
            <Info />
          </Button>
        </SafeTooltip>
      </div>

      <CardAction
        v-if="stat.badge || (stat.icon && !iconAtStart)"
        class="flex shrink-0 items-center gap-1.5 self-center"
      >
        <Badge v-if="stat.badge" :variant="stat.badge.variant ?? 'secondary'">
          {{ stat.badge.label }}
        </Badge>
        <component :is="stat.icon" v-if="stat.icon && !iconAtStart" class="size-4 text-muted-foreground" />
      </CardAction>
    </CardHeader>

    <CardContent class="flex flex-col gap-3">
      <div class="flex flex-col gap-2.5 @[240px]:flex-row @[240px]:items-end @[240px]:justify-between">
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

        <SparklineChart
          v-if="sparklinePoints.length > 0"
          :points="sparklinePoints"
          :type="stat.chartType ?? 'area'"
          :tone="resolvedSparklineTone"
          interactive
          svg-class="h-9 w-full @[240px]:w-28"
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

      <div v-if="stat.deltaPct != null || stat.description" class="flex flex-wrap items-center gap-2 text-xs">
        <Badge v-if="stat.deltaPct != null" :variant="isPositive ? 'secondary' : 'destructive'">
          <TrendingUp v-if="isPositive" data-icon="inline-start" />
          <TrendingDown v-else data-icon="inline-start" />
          <span class="tabular-nums">{{ deltaText }}</span>
        </Badge>

        <span v-if="stat.deltaLabel" class="text-muted-foreground">{{ stat.deltaLabel }}</span>

        <span v-if="stat.description" :class="cn('inline-flex items-center gap-1', descriptionToneClass)">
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
