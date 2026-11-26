<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { cn } from 'cn'
import type { StatSparklinePoint, StatSparklineType } from '../types'

const {
  points,
  type = 'area',
  toneClass = 'text-primary',
} = defineProps<{
  points: readonly StatSparklinePoint[]
  type?: StatSparklineType
  toneClass?: string
}>()

const VIEW_W = 120
const VIEW_H = 34
const PAD_Y = 3

const rawId = useId()
const gradientId = computed(() => `spark-grad-${rawId.replaceAll(':', '')}`)
const hoveredIndex = shallowRef<number | null>(null)

const metrics = computed(() => {
  if (points.length === 0) return null
  const values = points.map((p) => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  return { min, max, span }
})

const areaGeometry = computed(() => {
  const m = metrics.value
  if (!m || points.length < 2) return null

  const coords: Array<{ x: number; y: number; point: StatSparklinePoint }> = []
  for (let idx = 0; idx < points.length; idx += 1) {
    const point = points[idx]!
    const x = (idx / (points.length - 1)) * VIEW_W
    const y = VIEW_H - PAD_Y - ((point.value - m.min) / m.span) * (VIEW_H - PAD_Y * 2)
    coords.push({ x, y, point })
  }

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const areaPoints = `0,${VIEW_H} ${linePoints} ${VIEW_W},${VIEW_H}`
  return { coords, linePoints, areaPoints }
})

const barRects = computed(() => {
  const m = metrics.value
  if (!m || points.length === 0) return []

  const gap = 2
  const slotWidth = VIEW_W / points.length
  const barWidth = Math.max(2, slotWidth - gap)
  return points.map((point, idx) => {
    const normalized = m.max === m.min ? 0.6 : (point.value - m.min) / m.span
    const height = Math.max(4, normalized * (VIEW_H - PAD_Y * 2))
    const x = idx * slotWidth + (slotWidth - barWidth) / 2
    const y = VIEW_H - PAD_Y - height
    return { x, y, width: barWidth, height, point, index: idx }
  })
})

const activePoint = computed(() => {
  if (hoveredIndex.value === null) return null
  return points[hoveredIndex.value] ?? null
})

const activeDot = computed(() => {
  if (hoveredIndex.value === null || !areaGeometry.value) return null
  return areaGeometry.value.coords[hoveredIndex.value] ?? null
})

function onPointerMove(event: PointerEvent) {
  const target = event.currentTarget as SVGSVGElement | null
  if (!target || points.length === 0) return
  const rect = target.getBoundingClientRect()
  if (rect.width <= 0) return
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
  const idx =
    type === 'bar'
      ? Math.min(points.length - 1, Math.floor(ratio * points.length))
      : Math.round(ratio * (points.length - 1))
  hoveredIndex.value = idx
}

function onPointerLeave() {
  hoveredIndex.value = null
}
</script>

<template>
  <div v-if="points.length > 0" class="relative flex flex-col items-end gap-0.5">
    <span
      v-if="activePoint"
      class="pointer-events-none absolute -top-5 right-0 rounded bg-popover px-1.5 py-0.5 text-[10px] font-medium text-popover-foreground shadow-sm ring-1 ring-border tabular-nums"
    >
      {{ activePoint.label ? `${activePoint.label}: ${activePoint.value}` : activePoint.value }}
    </span>

    <svg
      :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
      preserveAspectRatio="none"
      :class="cn('h-9 w-full @[240px]:w-28 shrink-0 overflow-visible', toneClass)"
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
          fill="currentColor"
          :fill-opacity="hoveredIndex === null || hoveredIndex === bar.index ? 0.85 : 0.3"
          class="transition-opacity duration-150"
        />
      </template>

      <template v-else-if="areaGeometry">
        <defs>
          <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="currentColor" stop-opacity="0.28" />
            <stop offset="100%" stop-color="currentColor" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        <polygon :points="areaGeometry.areaPoints" :fill="`url(#${gradientId})`" />
        <polyline
          :points="areaGeometry.linePoints"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle
          v-if="activeDot"
          :cx="activeDot.x"
          :cy="activeDot.y"
          r="3"
          fill="currentColor"
          stroke="var(--background)"
          stroke-width="1.5"
        />
      </template>
    </svg>
  </div>
</template>
