<script setup lang="ts" generic="TDatum extends object">
import { computed, shallowRef } from 'vue'
import { Donut } from '@unovis/ts'
import { VisDonut, VisSingleContainer } from '@unovis/vue'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import type { ChartWidgetSelectPayload } from '../types'
import { WIDGET_PALETTE } from '../utils'

interface RadialSlice<T extends object> {
  idx: number
  datum: T
  label: string
  value: number
  color: string
  hidden: boolean
}

const {
  mode,
  data,
  config,
  labelKey,
  valueKey,
  centralLabel = undefined,
  centralSubLabel = undefined,
  yTickFormat = undefined,
  heightClass = 'h-64',
  maxHeight = undefined,
} = defineProps<{
  mode: 'donut' | 'pie'
  data: readonly TDatum[]
  config: ChartConfig
  labelKey: keyof TDatum & string
  valueKey: keyof TDatum & string
  centralLabel?: string
  centralSubLabel?: string
  yTickFormat?: (value: number) => string
  heightClass?: string
  maxHeight?: string
}>()

const emit = defineEmits<{
  select: [payload: ChartWidgetSelectPayload<TDatum>]
}>()

const hiddenIndices = shallowRef<Set<number>>(new Set())
const hoveredIndex = shallowRef<number | null>(null)

const indexedItems = computed<RadialSlice<TDatum>[]>(() =>
  data.map((datum, idx) => {
    const rec = datum as Record<string, unknown>
    return {
      idx,
      datum,
      label: String(rec[labelKey] ?? ''),
      value: Math.max(0, Number(rec[valueKey] ?? 0)),
      color: WIDGET_PALETTE[idx % WIDGET_PALETTE.length]!,
      hidden: hiddenIndices.value.has(idx),
    }
  }),
)

const activeItems = computed(() => indexedItems.value.filter((item) => !item.hidden))
const totalValue = computed(() => activeItems.value.reduce((acc, item) => acc + item.value, 0))

const activeHoverItem = computed(() => {
  if (hoveredIndex.value === null) return null
  return indexedItems.value.find((item) => item.idx === hoveredIndex.value && !item.hidden) ?? null
})

const resolvedCentralLabel = computed(() => {
  if (mode === 'pie') return undefined
  if (activeHoverItem.value) {
    return yTickFormat
      ? yTickFormat(activeHoverItem.value.value)
      : String(activeHoverItem.value.value)
  }
  if (centralLabel) return centralLabel
  return yTickFormat ? yTickFormat(totalValue.value) : String(totalValue.value)
})

const resolvedCentralSub = computed(() => {
  if (mode === 'pie') return undefined
  if (activeHoverItem.value) return activeHoverItem.value.label
  return centralSubLabel
})

function sharePercent(value: number): string {
  if (totalValue.value <= 0) return '0%'
  return `${Math.round((value / totalValue.value) * 1000) / 10}%`
}

function toggleSlice(idx: number) {
  const next = new Set(hiddenIndices.value)
  if (next.has(idx)) {
    next.delete(idx)
  } else {
    next.add(idx)
  }
  hiddenIndices.value = next
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

const radialTooltipTriggers = computed(() => ({
  [Donut.selectors.segment]: (arcDatum: unknown): string => {
    const slice =
      arcDatum && typeof arcDatum === 'object' && 'data' in arcDatum
        ? (arcDatum as { data: RadialSlice<TDatum> }).data
        : (arcDatum as RadialSlice<TDatum>)
    if (!slice) return ''
    const formattedVal = yTickFormat ? yTickFormat(slice.value) : String(slice.value)
    const share = sharePercent(slice.value)
    return [
      '<div class="border-border/50 bg-background grid min-w-32 gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs shadow-xl">',
      '<div class="flex items-center justify-between gap-3">',
      `<span class="inline-flex items-center gap-1.5 text-muted-foreground"><span class="size-2 shrink-0 rounded-full" style="background-color:${escapeHtml(slice.color)}"></span><span>${escapeHtml(slice.label)}</span></span>`,
      `<span class="font-mono font-medium text-foreground tabular-nums">${escapeHtml(formattedVal)} (${escapeHtml(share)})</span>`,
      '</div>',
      '</div>',
    ].join('')
  },
}))

const donutEvents = computed(() => ({
  [Donut.selectors.segment]: {
    pointerenter: (arcDatum: unknown) => {
      const slice = (arcDatum as { data?: RadialSlice<TDatum> })?.data
      if (slice) hoveredIndex.value = slice.idx
    },
    pointerleave: () => {
      hoveredIndex.value = null
    },
    click: (arcDatum: unknown) => {
      const slice = (arcDatum as { data?: RadialSlice<TDatum> })?.data
      if (!slice) return
      emit('select', {
        index: slice.idx,
        datum: slice.datum,
        label: slice.label,
        value: slice.value,
        seriesKey: valueKey,
      })
    },
  },
}))

const sliceValue = (item: RadialSlice<TDatum>) => item.value
const sliceColor = (item: RadialSlice<TDatum>) => item.color
</script>

<template>
  <div class="@container flex flex-col gap-4 @[440px]:flex-row @[440px]:items-center">
    <ChartContainer
      :config="config"
      :class="cn('w-full @[440px]:flex-1', heightClass)"
      :style="maxHeight ? { maxHeight } : undefined"
    >
      <VisSingleContainer :data="activeItems">
        <VisDonut
          :value="sliceValue"
          :color="sliceColor"
          :arc-width="mode === 'donut' ? 28 : 0"
          :pad-angle="0.02"
          :corner-radius="mode === 'donut' ? 4 : 2"
          :central-label="resolvedCentralLabel"
          :central-sub-label="resolvedCentralSub"
          :events="donutEvents"
        />
        <ChartTooltip :triggers="radialTooltipTriggers" />
      </VisSingleContainer>
    </ChartContainer>

    <ul class="flex min-w-44 flex-col gap-1.5 text-xs">
      <li v-for="item in indexedItems" :key="item.idx">
        <button
          type="button"
          :aria-pressed="!item.hidden"
          :class="
            cn(
              'flex w-full items-center justify-between gap-3 rounded-md px-2 py-1 text-left transition-colors hover:bg-muted/60',
              item.hidden && 'opacity-45 line-through',
              hoveredIndex === item.idx && !item.hidden && 'bg-muted/80',
            )
          "
          @click="toggleSlice(item.idx)"
          @pointerenter="hoveredIndex = item.idx"
          @pointerleave="hoveredIndex = null"
        >
          <span class="inline-flex min-w-0 items-center gap-2">
            <span
              class="size-2.5 shrink-0 rounded-full"
              :style="{ backgroundColor: item.color }"
              aria-hidden="true"
            />
            <span class="truncate text-muted-foreground">{{ item.label }}</span>
          </span>
          <span class="flex shrink-0 items-center gap-1.5 font-medium tabular-nums">
            <span>{{ yTickFormat ? yTickFormat(item.value) : item.value }}</span>
            <span v-if="!item.hidden" class="text-xs text-muted-foreground">
              {{ sharePercent(item.value) }}
            </span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
