<script setup lang="ts" generic="TDatum extends Record<string, unknown>">
import { computed } from 'vue'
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
  componentToString,
  type ChartConfig,
} from '@/components/ui/chart'
import { cn } from 'cn'
import type { ChartCurveMode, ChartReferenceLineConfig, ChartWidgetType } from '../types'
import { resolveChartConfigColor, resolveUnovisCurveType } from '../utils'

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

const mutableData = computed<TDatum[]>(() => [...data])
const isHorizontal = computed(() => type === 'horizontal-bar')
const curve = computed(() => resolveUnovisCurveType(curveType))

const keyIndexMap = computed(() => new Map(allKeys.map((k, idx) => [k, idx] as const)))

function colorForKey(key: string): string {
  return resolveChartConfigColor(config, key, keyIndexMap.value.get(key) ?? 0)
}

const barColors = computed(() => visibleKeys.map((k) => colorForKey(k)))
const barAccessors = computed(() => visibleKeys.map((k) => (d: TDatum) => Number(d[k] ?? 0)))

const stackedAreaLayers = computed(() => {
  // Build cumulative layers in reverse order so smaller layers render cleanly over larger ones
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
      accessor: (d: TDatum) => sliceKeys.reduce((acc, k) => acc + Number(d[k] ?? 0), 0),
    })
  }
  return layers
})

function resolveCategoryLabel(index: number): string {
  const rounded = Math.round(index)
  const datum = mutableData.value[rounded]
  if (xTickFormat) return xTickFormat(rounded, datum)
  return datum ? String(datum[labelKey] ?? '') : ''
}

function resolveAdaptiveCategoryTick(index: number): string {
  const rounded = Math.round(index)
  if (shouldShowTick && !shouldShowTick(rounded, mutableData.value.length)) {
    return ''
  }
  return resolveCategoryLabel(rounded)
}

const tooltipTemplate = computed(() =>
  componentToString(config, ChartTooltipContent, {
    labelFormatter: (x) => resolveCategoryLabel(Number(x)),
  }),
)

const primaryColor = computed(() => {
  const first = visibleKeys[0]
  return first ? colorForKey(first) : 'var(--chart-1)'
})

function seriesOpacity(key: string): number {
  if (!hoveredKey) return 0.18
  return hoveredKey === key ? 0.34 : 0.06
}
</script>

<template>
  <ChartContainer
    :config="config"
    :class="cn('w-full', heightClass)"
    :style="maxHeight ? { maxHeight } : undefined"
  >
    <VisXYContainer :data="mutableData">
      <template v-if="type === 'stacked-area'">
        <template v-for="layer in stackedAreaLayers" :key="layer.key">
          <VisArea
            :x="(_d: TDatum, i: number) => i"
            :y="layer.accessor"
            :color="layer.color"
            :opacity="layer.opacity"
            :curve-type="curve"
          />
          <VisLine
            :x="(_d: TDatum, i: number) => i"
            :y="layer.accessor"
            :color="layer.color"
            :curve-type="curve"
          />
        </template>
      </template>

      <template v-else-if="type === 'area' || type === 'line'">
        <template v-for="key in visibleKeys" :key="key">
          <VisArea
            v-if="type === 'area'"
            :x="(_d: TDatum, i: number) => i"
            :y="(d: TDatum) => Number(d[key] ?? 0)"
            :color="colorForKey(key)"
            :opacity="seriesOpacity(key)"
            :curve-type="curve"
          />
          <VisLine
            :x="(_d: TDatum, i: number) => i"
            :y="(d: TDatum) => Number(d[key] ?? 0)"
            :color="colorForKey(key)"
            :curve-type="curve"
            :line-width="hoveredKey === key ? 3 : 2"
          />
        </template>
      </template>

      <VisStackedBar
        v-else-if="type === 'stacked-bar'"
        :x="(_d: TDatum, i: number) => i"
        :y="barAccessors"
        :color="barColors"
        :rounded-corners="3"
        :bar-min-height1-px="true"
      />

      <VisGroupedBar
        v-else-if="type === 'bar' || type === 'horizontal-bar'"
        :x="(_d: TDatum, i: number) => i"
        :y="barAccessors"
        :color="barColors"
        :orientation="isHorizontal ? 'horizontal' : 'vertical'"
        :rounded-corners="4"
        :bar-min-height="1"
      />

      <template v-else-if="type === 'scatter'">
        <VisScatter
          v-for="key in visibleKeys"
          :key="key"
          :x="(_d: TDatum, i: number) => i"
          :y="(d: TDatum) => Number(d[key] ?? 0)"
          :color="colorForKey(key)"
          :size="hoveredKey === key ? 11 : hoveredKey ? 6 : 8"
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
        :tick-format="
          isHorizontal
            ? (v: number) => (yTickFormat ? yTickFormat(v) : String(v))
            : resolveAdaptiveCategoryTick
        "
      />
      <VisAxis
        type="y"
        :tick-line="false"
        :domain-line="false"
        :grid-line="!isHorizontal"
        :tick-format="
          isHorizontal
            ? resolveCategoryLabel
            : (v: number) => (yTickFormat ? yTickFormat(v) : String(v))
        "
      />

      <ChartTooltip />
      <ChartCrosshair v-if="!isHorizontal" :template="tooltipTemplate" :color="primaryColor" />
    </VisXYContainer>
  </ChartContainer>
</template>
