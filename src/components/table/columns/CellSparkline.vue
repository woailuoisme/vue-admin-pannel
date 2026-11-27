<script setup lang="ts">
import { computed, useId } from 'vue'
import { cn } from 'cn'

const {
  values,
  showLatest = true,
  showDelta = true,
  formattedLatest = undefined,
  tone = 'auto',
} = defineProps<{
  values: readonly number[]
  showLatest?: boolean
  showDelta?: boolean
  formattedLatest?: string
  tone?: 'auto' | 'primary' | 'destructive' | 'neutral'
}>()

const gradientId = useId()
const SVG_W = 84
const SVG_H = 26
const PAD = 3

const validValues = computed(() =>
  values.filter((v) => typeof v === 'number' && Number.isFinite(v)),
)

const firstVal = computed(() => validValues.value[0] ?? 0)
const latestVal = computed(() => validValues.value.at(-1) ?? 0)

const deltaPercent = computed<number | null>(() => {
  if (validValues.value.length < 2) return null
  const first = firstVal.value
  const last = latestVal.value
  if (first === 0) return last === 0 ? 0 : null
  return ((last - first) / Math.abs(first)) * 100
})

const resolvedTone = computed<'primary' | 'destructive' | 'neutral'>(() => {
  if (tone !== 'auto') return tone
  if (validValues.value.length < 2) return 'neutral'
  if (latestVal.value > firstVal.value) return 'primary'
  if (latestVal.value < firstVal.value) return 'destructive'
  return 'neutral'
})

const strokeColor = computed(() => {
  if (resolvedTone.value === 'destructive') return 'var(--destructive)'
  if (resolvedTone.value === 'neutral') return 'var(--muted-foreground)'
  return 'var(--primary)'
})

const geometry = computed(() => {
  const vals = validValues.value
  if (vals.length === 0) return null
  let min = vals[0]!
  let max = vals[0]!
  for (const v of vals) {
    if (v < min) min = v
    if (v > max) max = v
  }
  const span = max - min || 1
  const usableW = SVG_W - PAD * 2
  const usableH = SVG_H - PAD * 2

  const pts = vals.map((v, idx) => {
    const x = vals.length === 1 ? SVG_W / 2 : PAD + (idx / (vals.length - 1)) * usableW
    const y = PAD + usableH - ((v - min) / span) * usableH
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) }
  })

  const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ')
  const area = `${PAD},${SVG_H - PAD} ${polyline} ${pts.at(-1)!.x},${SVG_H - PAD}`
  const last = pts.at(-1)!
  return { polyline, area, last }
})
</script>

<template>
  <span v-if="!geometry" class="text-xs text-muted-foreground">—</span>
  <span v-else class="inline-flex items-center gap-2">
    <svg
      :width="SVG_W"
      :height="SVG_H"
      :viewBox="`0 0 ${SVG_W} ${SVG_H}`"
      class="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="strokeColor" stop-opacity="0.22" />
          <stop offset="100%" :stop-color="strokeColor" stop-opacity="0" />
        </linearGradient>
      </defs>
      <polygon
        v-if="validValues.length > 1"
        :points="geometry.area"
        :fill="`url(#${gradientId})`"
      />
      <polyline
        v-if="validValues.length > 1"
        :points="geometry.polyline"
        fill="none"
        :stroke="strokeColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle :cx="geometry.last.x" :cy="geometry.last.y" r="2.2" :fill="strokeColor" />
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
            'text-[11px] font-medium tabular-nums',
            resolvedTone === 'destructive' && 'text-destructive',
            resolvedTone === 'primary' && 'text-primary',
            resolvedTone === 'neutral' && 'text-muted-foreground',
          )
        "
      >
        {{ `${deltaPercent > 0 ? '+' : ''}${deltaPercent.toFixed(1)}%` }}
      </span>
    </span>
  </span>
</template>
