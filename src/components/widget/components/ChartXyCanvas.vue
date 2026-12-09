<script setup lang="ts" generic="TDatum extends object">
import { computed, useId } from 'vue'
import { GroupedBar, Scatter, StackedBar } from '@unovis/ts'
import {
  VisArea,
  VisAxis,
  VisGroupedBar,
  VisLine,
  VisPlotline,
  VisScatter,
  VisStackedBar,
  VisXYContainer,
} from '@unovis/vue'
import {
  ChartContainer,
  ChartCrosshair,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { createChartTooltipTemplate, getStableFnId, hashTooltipParts, resolveChartConfigColor } from '../chart-tooltip'
import { currentLocale } from '@/locales'
import { cn } from 'cn'
import type { ChartCurveMode, ChartReferenceLineConfig, ChartWidgetSelectPayload, ChartWidgetType } from '../types'
import { resolveUnovisCurveType } from '../utils'

const {
  type,
  data,
  config,
  labelKey,
  visibleKeys,
  allKeys,
  hoveredKey = null,
  curveType = 'monotone',
  referenceLine = undefined,
  xTickFormat = undefined,
  yTickFormat = undefined,
  shouldShowTick = undefined,
  heightClass = 'h-64',
  maxHeight = undefined,
} = defineProps<{
  type: Exclude<ChartWidgetType, 'donut' | 'pie'>
  data: readonly TDatum[]
  config: ChartConfig
  labelKey: keyof TDatum & string
  visibleKeys: readonly string[]
  allKeys: readonly string[]
  hoveredKey?: string | null
  curveType?: ChartCurveMode
  referenceLine?: ChartReferenceLineConfig
  xTickFormat?: (index: number, datum?: TDatum) => string
  yTickFormat?: (value: number) => string
  shouldShowTick?: (index: number, total: number) => boolean
  heightClass?: string
  maxHeight?: string
}>()

const emit = defineEmits<{
  select: [payload: ChartWidgetSelectPayload<TDatum>]
}>()

const mutableData = computed<TDatum[]>(() => [...data])
const isHorizontal = computed(() => type === 'horizontal-bar')
const isCrosshairChart = computed(() => type === 'line' || type === 'area' || type === 'stacked-area')
const curve = computed(() => resolveUnovisCurveType(curveType))

const keyIndexMap = computed(() => new Map(allKeys.map((k, idx) => [k, idx] as const)))

function colorForKey(key: string): string {
  return resolveChartConfigColor(config, key, keyIndexMap.value.get(key) ?? 0)
}

function effectiveSeriesColor(key: string): string {
  const base = colorForKey(key)
  if (!hoveredKey || hoveredKey === key) return base
  return `color-mix(in srgb, ${base} 28%, transparent)`
}

const barColors = computed(() => visibleKeys.map((k) => effectiveSeriesColor(k)))
const barAccessors = computed(() =>
  visibleKeys.map((k) => (d: TDatum) => Number((d as Record<string, unknown>)[k] ?? 0)),
)

const lineAreaLayers = computed(() =>
  visibleKeys.map((key) => ({
    key,
    color: colorForKey(key),
    opacity: !hoveredKey ? 0.18 : hoveredKey === key ? 0.34 : 0.06,
    lineWidth: hoveredKey === key ? 3 : 2,
    scatterSize: hoveredKey === key ? 11 : hoveredKey ? 6 : 8,
    accessor: (d: TDatum) => Number((d as Record<string, unknown>)[key] ?? 0),
    scatterEvents: {
      [Scatter.selectors.point]: {
        click: (d: unknown) => handleElementSelect(d, key),
      },
    },
  })),
)

const stackedAreaLayers = computed(() => {
  const layers: Array<{
    key: string
    color: string
    accessor: (d: TDatum) => number
    opacity: number
  }> = []
  for (let i = visibleKeys.length - 1; i >= 0; i -= 1) {
    const sliceKeys = visibleKeys.slice(0, i + 1)
    const seriesKey = visibleKeys[i]!
    const dimmed = Boolean(hoveredKey && hoveredKey !== seriesKey)
    layers.push({
      key: seriesKey,
      color: colorForKey(seriesKey),
      opacity: dimmed ? 0.12 : 0.28,
      accessor: (d: TDatum) => sliceKeys.reduce((acc, k) => acc + Number((d as Record<string, unknown>)[k] ?? 0), 0),
    })
  }
  return layers
})

function resolveCategoryLabel(index: number): string {
  const rounded = Math.round(index)
  const datum = mutableData.value[rounded]
  if (xTickFormat) return xTickFormat(rounded, datum)
  return datum ? String((datum as Record<string, unknown>)[labelKey] ?? '') : ''
}

function resolveAdaptiveCategoryTick(index: number): string {
  const rounded = Math.round(index)
  if (shouldShowTick && !shouldShowTick(rounded, mutableData.value.length)) {
    return ''
  }
  return resolveCategoryLabel(rounded)
}

const tooltipInstanceId = useId()

const xyDataSignature = computed(() => {
  const parts: (string | number)[] = [mutableData.value.length]
  for (const row of mutableData.value) {
    const rec = row as Record<string, unknown>
    parts.push(String(rec[labelKey] ?? ''))
    for (const key of visibleKeys) {
      parts.push(String(rec[key] ?? ''))
    }
  }
  return hashTooltipParts(parts)
})

const tooltipTemplate = computed(() =>
  createChartTooltipTemplate(config, ChartTooltipContent, {
    instanceId: tooltipInstanceId,
    labelFormatter: (x, datum) => {
      if (xTickFormat) {
        return resolveCategoryLabel(Number(x))
      }
      if (datum && labelKey in datum) {
        return String(datum[labelKey] ?? '')
      }
      return resolveCategoryLabel(Number(x))
    },
    version: [
      type,
      visibleKeys.join(','),
      labelKey,
      xTickFormat ? getStableFnId(xTickFormat) : 'default',
      currentLocale.value,
      xyDataSignature.value,
    ].join('|'),
  }),
)

const tooltipTriggers = computed(() => {
  const tpl = tooltipTemplate.value
  if (!tpl || isCrosshairChart.value) return undefined
  return {
    [GroupedBar.selectors.bar]: tpl,
    [StackedBar.selectors.bar]: tpl,
    [Scatter.selectors.point]: tpl,
  }
})

function handleElementSelect(raw: unknown, explicitSeriesKey?: string) {
  if (!raw || typeof raw !== 'object') return
  const obj = raw as Record<string, unknown>
  const datum = (obj.datum ?? obj.data ?? obj) as TDatum
  const dataIdx = mutableData.value.indexOf(datum)
  const index = dataIdx >= 0 ? dataIdx : typeof obj.index === 'number' ? obj.index : -1
  if (index < 0) return

  const rec = datum as Record<string, unknown>
  const resolvedSeriesKey =
    explicitSeriesKey ??
    (typeof obj.seriesKey === 'string'
      ? obj.seriesKey
      : typeof obj.key === 'string'
        ? obj.key
        : visibleKeys.length === 1
          ? visibleKeys[0]
          : undefined)
  emit('select', {
    index,
    datum,
    label: resolveCategoryLabel(index),
    value: resolvedSeriesKey ? Number(rec[resolvedSeriesKey] ?? 0) : undefined,
    seriesKey: resolvedSeriesKey,
  })
}

const xyEvents = computed(() => ({
  [GroupedBar.selectors.bar]: {
    click: (d: unknown) => handleElementSelect(d),
  },
  [StackedBar.selectors.bar]: {
    click: (d: unknown) => handleElementSelect(d),
  },
  [Scatter.selectors.point]: {
    click: (d: unknown) => handleElementSelect(d),
  },
}))

const primaryColor = computed(() => {
  const first = visibleKeys[0]
  return first ? colorForKey(first) : 'var(--chart-1)'
})

function indexAccessor(_d: TDatum, i: number): number {
  return i
}

function formatYTickValue(v: number): string {
  return yTickFormat ? yTickFormat(v) : String(v)
}
</script>

<template>
  <ChartContainer :config="config" :class="cn('w-full', heightClass)" :style="maxHeight ? { maxHeight } : undefined">
    <VisXYContainer :data="mutableData">
      <template v-if="type === 'stacked-area'">
        <template v-for="layer in stackedAreaLayers" :key="layer.key">
          <VisArea
            :x="indexAccessor"
            :y="layer.accessor"
            :color="layer.color"
            :opacity="layer.opacity"
            :curve-type="curve"
          />
          <VisLine :x="indexAccessor" :y="layer.accessor" :color="layer.color" :curve-type="curve" />
        </template>
      </template>

      <template v-else-if="type === 'area' || type === 'line'">
        <template v-for="layer in lineAreaLayers" :key="layer.key">
          <VisArea
            v-if="type === 'area'"
            :x="indexAccessor"
            :y="layer.accessor"
            :color="layer.color"
            :opacity="layer.opacity"
            :curve-type="curve"
          />
          <VisLine
            :x="indexAccessor"
            :y="layer.accessor"
            :color="layer.color"
            :curve-type="curve"
            :line-width="layer.lineWidth"
          />
        </template>
      </template>

      <VisStackedBar
        v-else-if="type === 'stacked-bar'"
        :x="indexAccessor"
        :y="barAccessors"
        :color="barColors"
        :rounded-corners="3"
        :bar-min-height="1"
        :events="xyEvents"
      />

      <VisGroupedBar
        v-else-if="type === 'bar' || type === 'horizontal-bar'"
        :x="indexAccessor"
        :y="barAccessors"
        :color="barColors"
        :orientation="isHorizontal ? 'horizontal' : 'vertical'"
        :rounded-corners="4"
        :bar-min-height="1"
        :events="xyEvents"
      />

      <template v-else-if="type === 'scatter'">
        <VisScatter
          v-for="layer in lineAreaLayers"
          :key="layer.key"
          :x="indexAccessor"
          :y="layer.accessor"
          :color="layer.color"
          :size="layer.scatterSize"
          :events="layer.scatterEvents"
        />
      </template>

      <VisPlotline
        v-if="referenceLine"
        :axis="isHorizontal ? 'x' : 'y'"
        :value="referenceLine.value"
        :color="referenceLine.color ?? 'var(--muted-foreground)'"
        :line-style="[4, 4]"
        :line-width="1.5"
        :label-text="referenceLine.label"
      />

      <VisAxis
        type="x"
        :tick-line="false"
        :domain-line="false"
        :grid-line="isHorizontal"
        :tick-format="isHorizontal ? formatYTickValue : resolveAdaptiveCategoryTick"
      />
      <VisAxis
        type="y"
        :tick-line="false"
        :domain-line="false"
        :grid-line="!isHorizontal"
        :tick-format="isHorizontal ? resolveCategoryLabel : formatYTickValue"
      />

      <ChartTooltip :triggers="tooltipTriggers" />
      <ChartCrosshair v-if="isCrosshairChart" :template="tooltipTemplate" :color="primaryColor" />
    </VisXYContainer>
  </ChartContainer>
</template>
