<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { cn } from 'cn'

export interface SparklinePoint {
  value: number
  label?: string
}

export type SparklineType = 'area' | 'bar'
export type SparklineTone =
  | 'auto'
  | 'primary'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'danger'
  | 'neutral'

const {
  values = undefined,
  points = undefined,
  type = 'area',
  interactive = false,
  showLatest = false,
  showDelta = false,
  formattedLatest = undefined,
  tone = 'auto',
  svgClass = undefined,
} = defineProps<{
  values?: readonly number[]
  points?: readonly SparklinePoint[]
  type?: SparklineType
  interactive?: boolean
  showLatest?: boolean
  showDelta?: boolean
  formattedLatest?: string
  tone?: SparklineTone
  svgClass?: string
}>()

const gradientId = useId()
const SVG_W = 96
const SVG_H = 30
const PAD = 3

const normalizedPoints = computed<readonly SparklinePoint[]>(() => {
  if (points) {
    return points.filter((p) => typeof p.value === 'number' && Number.isFinite(p.value))
  }
  if (!values) return []
  return values
    .filter((v) => typeof v === 'number' && Number.isFinite(v))
    .map((value) => ({ value }))
})

const firstVal = computed(() => normalizedPoints.value[0]?.value ?? 0)
const latestVal = computed(() => normalizedPoints.value.at(-1)?.value ?? 0)

const deltaPercent = computed<number | null>(() => {
  if (normalizedPoints.value.length < 2) return null
  const first = firstVal.value
  const last = latestVal.value
  if (first === 0) return last === 0 ? 0 : null
  return ((last - first) / Math.abs(first)) * 100
})

const resolvedTone = computed<'primary' | 'success' | 'warning' | 'destructive' | 'neutral'>(() => {
  if (tone === 'danger') return 'destructive'
  if (tone !== 'auto') return tone
  if (normalizedPoints.value.length < 2) return 'neutral'
  if (latestVal.value > firstVal.value) return 'primary'
  if (latestVal.value < firstVal.value) return 'destructive'
  return 'neutral'
})

const strokeColor = computed(() => {
  switch (resolvedTone.value) {
    case 'destructive':
      return 'var(--destructive)'
    case 'success':
      return 'var(--chart-2)'
    case 'warning':
      return 'var(--chart-1)'
    case 'neutral':
      return 'var(--muted-foreground)'
    default:
      return 'var(--primary)'
  }
})

const metrics = computed(() => {
  const pts = normalizedPoints.value
  if (pts.length === 0) return null
  let min = pts[0]!.value
  let max = pts[0]!.value
  for (const p of pts) {
    if (p.value < min) min = p.value
    if (p.value > max) max = p.value
  }
  const span = max - min || 1
  return { min, max, span }
})

const areaGeometry = computed(() => {
  const pts = normalizedPoints.value
  const m = metrics.value
  if (!m || pts.length === 0) return null

  const usableW = SVG_W - PAD * 2
  const usableH = SVG_H - PAD * 2

  const coords = pts.map((point, idx) => {
    const x = pts.length === 1 ? SVG_W / 2 : PAD + (idx / (pts.length - 1)) * usableW
    const y = PAD + usableH - ((point.value - m.min) / m.span) * usableH
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), point }
  })

  const polyline = coords.map((p) => `${p.x},${p.y}`).join(' ')
  const area = `${PAD},${SVG_H - PAD} ${polyline} ${coords.at(-1)!.x},${SVG_H - PAD}`
  const last = coords.at(-1)!
  return { coords, polyline, area, last }
})

const barRects = computed(() => {
  const pts = normalizedPoints.value
  const m = metrics.value
  if (!m || pts.length === 0) return []

  const gap = 2
  const usableH = SVG_H - PAD * 2
  const slotWidth = (SVG_W - PAD * 2) / pts.length
  const barWidth = Math.max(2, slotWidth - gap)

  return pts.map((point, idx) => {
    const normalized = m.max === m.min ? 0.6 : (point.value - m.min) / m.span
    const height = Math.max(3, normalized * usableH)
    const x = PAD + idx * slotWidth + (slotWidth - barWidth) / 2
    const y = SVG_H - PAD - height
    return { x, y, width: barWidth, height, point, index: idx }
  })
})

const hoveredIndex = shallowRef<number | null>(null)

const activePoint = computed(() => {
  if (!interactive || hoveredIndex.value === null) return null
  return normalizedPoints.value[hoveredIndex.value] ?? null
})

const activeDot = computed(() => {
  if (!interactive || hoveredIndex.value === null || !areaGeometry.value) return null
  return areaGeometry.value.coords[hoveredIndex.value] ?? null
})

function onPointerMove(event: PointerEvent) {
  if (!interactive || normalizedPoints.value.length === 0) return
  const target = event.currentTarget as SVGSVGElement | null
  if (!target) return
  const rect = target.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
  const len = normalizedPoints.value.length
  hoveredIndex.value =
    type === 'bar' ? Math.min(len - 1, Math.floor(ratio * len)) : Math.round(ratio * (len - 1))
}

function onPointerLeave() {
  hoveredIndex.value = null
}
</script>

<template>
  <span v-if="normalizedPoints.length === 0" class="text-xs text-muted-foreground">—</span>
  <span v-else class="relative inline-flex items-center gap-2">
    <span
      v-if="activePoint"
      class="pointer-events-none absolute -top-6 right-0 z-10 rounded-md bg-popover px-1.5 py-0.5 text-xs font-medium text-popover-foreground shadow-sm ring-1 ring-border tabular-nums"
    >
      {{ activePoint.label ? `${activePoint.label}: ${activePoint.value}` : activePoint.value }}
    </span>

    <svg
      :viewBox="`0 0 ${SVG_W} ${SVG_H}`"
      preserveAspectRatio="none"
      :class="cn('h-7 w-21 shrink-0 overflow-visible', svgClass)"
      aria-hidden="true"
      @pointermove="onPointerMove"
      @pointerleave="onPointerLeave"
    >
      <template v-if="type === 'bar'">
        <rect
          v-for="bar in barRects"
          :key="bar.index"
          :x="bar.x"
          :y="bar.y"
          :width="bar.width"
          :height="bar.height"
          rx="1.5"
          :fill="strokeColor"
          :fill-opacity="hoveredIndex === null || hoveredIndex === bar.index ? 0.85 : 0.3"
          class="transition-opacity duration-150"
        />
      </template>

      <template v-else-if="areaGeometry">
        <defs>
          <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" :stop-color="strokeColor" stop-opacity="0.24" />
            <stop offset="100%" :stop-color="strokeColor" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        <polygon
          v-if="normalizedPoints.length > 1"
          :points="areaGeometry.area"
          :fill="`url(#${gradientId})`"
        />
        <polyline
          v-if="normalizedPoints.length > 1"
          :points="areaGeometry.polyline"
          fill="none"
          :stroke="strokeColor"
          stroke-width="1.75"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle
          :cx="activeDot ? activeDot.x : areaGeometry.last.x"
          :cy="activeDot ? activeDot.y : areaGeometry.last.y"
          :r="activeDot ? 2.8 : 2.2"
          :fill="strokeColor"
          :stroke="activeDot ? 'var(--background)' : undefined"
          :stroke-width="activeDot ? 1.25 : undefined"
        />
      </template>
    </svg>

    <span
      v-if="showLatest || (showDelta && deltaPercent !== null)"
      class="flex items-baseline gap-1"
    >
      <span v-if="showLatest" class="text-xs font-medium text-foreground tabular-nums">
        {{ formattedLatest ?? latestVal.toLocaleString() }}
      </span>
      <span
        v-if="showDelta && deltaPercent !== null"
        :class="
          cn(
            'text-xs font-medium tabular-nums',
            resolvedTone === 'destructive' && 'text-destructive',
            (resolvedTone === 'primary' || resolvedTone === 'success') && 'text-primary',
            resolvedTone === 'warning' && 'text-foreground',
            resolvedTone === 'neutral' && 'text-muted-foreground',
          )
        "
      >
        {{ `${deltaPercent > 0 ? '+' : ''}${deltaPercent.toFixed(1)}%` }}
      </span>
    </span>
  </span>
</template>
