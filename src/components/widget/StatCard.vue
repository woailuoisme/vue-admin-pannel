<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { animate, useReducedMotion } from 'motion-v'
import { clamp } from 'es-toolkit/math'
import { Info, TrendingDown, TrendingUp } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { SparklineChart, type SparklineTone } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { cn } from 'cn'
import type { Stat } from './Stat'
import type { WidgetColorTone } from './types'
import { normalizeSparklinePoints, TONE_ACCENT_CLASS_MAP, TONE_ICON_BG_CLASS_MAP } from './utils'

const { stat } = defineProps<{
  stat: Stat
}>()

const router = useRouter()
const cfg = computed(() => stat.toConfig())

const hasValue = computed(
  () => cfg.value.value !== null && cfg.value.value !== undefined && String(cfg.value.value) !== '',
)
const numericValue = computed(() => (typeof cfg.value.value === 'number' ? cfg.value.value : null))
const reduceMotion = useReducedMotion()
const animatedValue = shallowRef(0)
let stopAnimation: (() => void) | undefined
let hasAnimatedOnce = false

watch(
  numericValue,
  (target) => {
    stopAnimation?.()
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
    stopAnimation = () => controls.stop()
  },
  { immediate: true },
)

onScopeDispose(() => stopAnimation?.())

/** 整数目标取整，小数目标按原精度展示，避免 Math.round 改变 4.5 这类合法数值 */
function formatNumeric(value: number, target: number): string {
  if (Number.isInteger(target)) return String(Math.round(value))
  const decimals = Math.min(2, (String(target).split('.')[1] ?? '').length)
  return value.toFixed(decimals)
}

const displayValue = computed(() => {
  if (!hasValue.value) return cfg.value.placeholder ?? '-'
  if (numericValue.value !== null) return formatNumeric(animatedValue.value, numericValue.value)
  return String(cfg.value.value)
})

const isPositive = computed(() => (cfg.value.deltaPct ?? 0) >= 0)
const deltaText = computed(() => {
  if (cfg.value.deltaPct == null) return ''
  const sign = cfg.value.deltaPct > 0 ? '+' : ''
  return `${sign}${cfg.value.deltaPct}%`
})

const resolvedTone = computed<WidgetColorTone>(() => {
  if (cfg.value.color) return cfg.value.color
  if (cfg.value.deltaPct != null) {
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
  cfg.value.descriptionTone ? TONE_ACCENT_CLASS_MAP[cfg.value.descriptionTone] : 'text-muted-foreground',
)

const sparklinePoints = computed(() => normalizeSparklinePoints(cfg.value.chart))

const progressPercentage = computed(() => {
  if (!cfg.value.progress) return null
  const max = cfg.value.progress.max && cfg.value.progress.max > 0 ? cfg.value.progress.max : 100
  const pct = (cfg.value.progress.value / max) * 100
  return clamp(Math.round(pct), 0, 100)
})

const isClickable = computed(() => Boolean(cfg.value.to || cfg.value.onClick))
const iconAtStart = computed(() => Boolean(cfg.value.icon && cfg.value.iconPosition === 'start'))

function handleCardActivate() {
  if (cfg.value.onClick) {
    cfg.value.onClick()
    return
  }
  if (cfg.value.to) {
    void router.push(cfg.value.to)
  }
}
</script>

<template>
  <Card
    :class="
      cn(
        '@container relative overflow-hidden transition-colors',
        isClickable &&
          'hover:border-primary/40 hover:bg-muted/20 has-[button[data-slot=stat-card-trigger]:focus-visible]:ring-2 has-[button[data-slot=stat-card-trigger]:focus-visible]:ring-ring',
      )
    "
  >
    <CardHeader class="flex flex-row items-center justify-between gap-2 pb-2">
      <div class="flex min-w-0 items-center gap-1.5">
        <button
          v-if="isClickable"
          type="button"
          data-slot="stat-card-trigger"
          class="min-w-0 cursor-pointer truncate text-left text-sm text-muted-foreground focus-visible:outline-none after:absolute after:inset-0"
          @click="handleCardActivate()"
        >
          {{ cfg.label }}
        </button>
        <CardDescription v-else class="truncate">{{ cfg.label }}</CardDescription>
        <SafeTooltip v-if="cfg.tooltip" :content="cfg.tooltip">
          <button
            type="button"
            :aria-label="cfg.tooltip"
            class="relative z-10 inline-flex shrink-0 text-muted-foreground hover:text-foreground"
            @click.stop
          >
            <Info class="size-3.5" />
          </button>
        </SafeTooltip>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <Badge v-if="cfg.badge" :variant="cfg.badge.variant ?? 'secondary'">
          {{ cfg.badge.label }}
        </Badge>
        <component :is="cfg.icon" v-if="cfg.icon && !iconAtStart" class="size-4 text-muted-foreground" />
      </div>
    </CardHeader>

    <CardContent class="flex flex-col gap-3">
      <div class="flex flex-col gap-2.5 @[240px]:flex-row @[240px]:items-end @[240px]:justify-between">
        <div class="flex min-w-0 items-center gap-3">
          <div
            v-if="iconAtStart"
            :class="cn('flex size-10 shrink-0 items-center justify-center rounded-lg', iconBgClass)"
          >
            <component :is="cfg.icon" class="size-5" />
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
          :type="cfg.chartType ?? 'area'"
          :tone="resolvedSparklineTone"
          interactive
          svg-class="h-9 w-full @[240px]:w-28"
        />
      </div>

      <div v-if="progressPercentage !== null && cfg.progress" class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span v-if="cfg.progress.label" class="truncate">{{ cfg.progress.label }}</span>
          <span v-if="cfg.progress.showValue !== false" class="ml-auto font-medium tabular-nums">
            {{ progressPercentage }}%
          </span>
        </div>
        <Progress :model-value="progressPercentage" />
      </div>

      <div v-if="cfg.deltaPct != null || cfg.description" class="flex flex-wrap items-center gap-2 text-xs">
        <Badge v-if="cfg.deltaPct != null" :variant="isPositive ? 'secondary' : 'destructive'">
          <TrendingUp v-if="isPositive" data-icon="inline-start" />
          <TrendingDown v-else data-icon="inline-start" />
          <span class="tabular-nums">{{ deltaText }}</span>
        </Badge>

        <span v-if="cfg.deltaLabel" class="text-muted-foreground">{{ cfg.deltaLabel }}</span>

        <span v-if="cfg.description" :class="cn('inline-flex items-center gap-1', descriptionToneClass)">
          <component
            :is="cfg.descriptionIcon"
            v-if="cfg.descriptionIcon && cfg.descriptionIconPosition !== 'after'"
            class="size-3.5 shrink-0"
          />
          <span>{{ cfg.description }}</span>
          <component
            :is="cfg.descriptionIcon"
            v-if="cfg.descriptionIcon && cfg.descriptionIconPosition === 'after'"
            class="size-3.5 shrink-0"
          />
        </span>
      </div>
    </CardContent>
  </Card>
</template>
