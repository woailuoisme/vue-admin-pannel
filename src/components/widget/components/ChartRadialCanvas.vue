<script setup lang="ts" generic="TDatum extends object">
import { computed, shallowRef, useId, watch } from 'vue'
import { Donut } from '@unovis/ts'
import { VisDonut, VisSingleContainer } from '@unovis/vue'
import { Button } from '@/components/ui/button'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { createChartTooltipTemplate, getStableFnId, resolveChartConfigColor } from '../chart-tooltip'
import { currentLocale } from '@/locales'
import { cn } from 'cn'
import type { ChartWidgetSelectPayload } from '../types'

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

watch(
  () => [data, labelKey] as const,
  () => {
    hiddenIndices.value = new Set()
    hoveredIndex.value = null
  },
)

const indexedItems = computed<RadialSlice<TDatum>[]>(() =>
  data.map((datum, idx) => {
    const rec = datum as Record<string, unknown>
    const label = String(rec[labelKey] ?? '')
    return {
      idx,
      datum,
      label,
      value: Math.max(0, Number(rec[valueKey] ?? 0)),
      color: resolveChartConfigColor(config, label, idx),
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
    return yTickFormat ? yTickFormat(activeHoverItem.value.value) : String(activeHoverItem.value.value)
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

const tooltipInstanceId = useId()

const radialTooltipConfig = computed<ChartConfig>(() => {
  const next: ChartConfig = {}
  for (const item of indexedItems.value) {
    next[item.label] = {
      label: item.label,
      color: item.color,
    }
  }
  return next
})

const radialTooltipTriggers = computed(() => {
  const tpl = createChartTooltipTemplate(radialTooltipConfig.value, ChartTooltipContent, {
    instanceId: tooltipInstanceId,
    hideLabel: true,
    version: [
      activeItems.value.length,
      totalValue.value,
      labelKey,
      valueKey,
      yTickFormat ? getStableFnId(yTickFormat) : 'default',
      currentLocale.value,
    ].join('|'),
    transformPayload: (_raw, extracted) => {
      const slice = extracted as unknown as RadialSlice<TDatum>
      if (!slice?.label) return null
      const formattedVal = yTickFormat ? yTickFormat(slice.value) : String(slice.value)
      return {
        [slice.label]: `${formattedVal} (${sharePercent(slice.value)})`,
      }
    },
  })
  return tpl ? { [Donut.selectors.segment]: tpl } : undefined
})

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
        <Button
          type="button"
          variant="ghost"
          size="sm"
          :aria-pressed="!item.hidden"
          :class="
            cn(
              'h-auto w-full justify-between gap-3 px-2 py-1 text-left text-xs font-normal hover:bg-muted/60',
              item.hidden && 'opacity-45 line-through',
              hoveredIndex === item.idx && !item.hidden && 'bg-muted/80',
            )
          "
          @click="toggleSlice(item.idx)"
          @pointerenter="hoveredIndex = item.idx"
          @pointerleave="hoveredIndex = null"
        >
          <span class="inline-flex min-w-0 items-center gap-2">
            <span class="size-2.5 shrink-0 rounded-full" :style="{ backgroundColor: item.color }" aria-hidden="true" />
            <span class="truncate text-muted-foreground">{{ item.label }}</span>
          </span>
          <span class="flex shrink-0 items-center gap-1.5 font-medium tabular-nums">
            <span>{{ yTickFormat ? yTickFormat(item.value) : item.value }}</span>
            <span v-if="!item.hidden" class="text-xs text-muted-foreground">
              {{ sharePercent(item.value) }}
            </span>
          </span>
        </Button>
      </li>
    </ul>
  </div>
</template>
