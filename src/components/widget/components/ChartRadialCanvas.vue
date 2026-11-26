<script setup lang="ts" generic="TDatum extends Record<string, unknown>">
import { computed, shallowRef } from 'vue'
import { VisDonut, VisSingleContainer } from '@unovis/vue'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import { WIDGET_PALETTE } from '../utils'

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

const hiddenIndices = shallowRef<Set<number>>(new Set())
const hoveredIndex = shallowRef<number | null>(null)

const indexedItems = computed(() =>
  data.map((datum, idx) => ({
    idx,
    datum,
    label: String(datum[labelKey] ?? ''),
    value: Math.max(0, Number(datum[valueKey] ?? 0)),
    color: WIDGET_PALETTE[idx % WIDGET_PALETTE.length]!,
    hidden: hiddenIndices.value.has(idx),
  })),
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

interface RadialSlice {
  idx: number
  datum: TDatum
  label: string
  value: number
  color: string
  hidden: boolean
}

const sliceValue = (item: RadialSlice) => item.value
const sliceColor = (item: RadialSlice) => item.color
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
        />
        <ChartTooltip />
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
            <span v-if="!item.hidden" class="text-[11px] text-muted-foreground">
              {{ sharePercent(item.value) }}
            </span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
