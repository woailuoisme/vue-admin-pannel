<script setup lang="ts">
import { computed, useId } from 'vue'
import { Treemap } from '@unovis/ts'
import { VisSingleContainer, VisTreemap } from '@unovis/vue'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { createChartTooltipTemplate, getStableFnId, hashTooltipParts } from '@/components/widget/chart-tooltip'
import { currentLocale } from '@/locales'
import { cn } from 'cn'
import type { TreemapRow } from './types'
import { fieldOf, formatRelationValue, resolveRelationColor } from './utils'

const {
  data,
  config = {},
  layers,
  valueKey = 'value',
  labelKey = 'label',
  heightClass = 'h-96',
} = defineProps<{
  data: TreemapRow[]
  config?: ChartConfig
  layers: ReadonlyArray<string | ((row: TreemapRow) => string)>
  valueKey?: string
  labelKey?: string
  heightClass?: string
}>()

const chartData = computed(() => data.map((row) => ({ ...row })))

const layerAccessors = computed(() =>
  layers.map((layer) => (typeof layer === 'function' ? layer : (row: TreemapRow) => String(row[layer] ?? ''))),
)

const branchIndexMap = computed(() => {
  const firstLayer = layerAccessors.value[0]
  const map = new Map<string, number>()
  if (!firstLayer) return map
  for (const row of data) {
    const key = firstLayer(row)
    if (key && !map.has(key)) {
      map.set(key, map.size)
    }
  }
  return map
})

function tileValue(datum: unknown): number {
  const raw = fieldOf(datum, valueKey)
  if (typeof raw === 'number') return raw
  return Number(raw ?? 0) || 0
}

function tileLabel(node: unknown): string {
  const leaf = fieldOf(fieldOf(node, 'data'), 'datum')
  if (leaf) {
    const raw = fieldOf(leaf, labelKey)
    if (raw !== undefined && raw !== null) return String(raw)
  }
  const key = fieldOf(fieldOf(node, 'data'), 'key')
  return key === undefined || key === null ? '' : String(key)
}

function tileColor(node: unknown): string | undefined {
  if (fieldOf(node, 'depth') !== 1) return undefined
  const key = fieldOf(fieldOf(node, 'data'), 'key')
  const branch = key === undefined || key === null ? '' : String(key)
  return resolveRelationColor(config, branch, branchIndexMap.value.get(branch) ?? 0)
}

const tooltipInstanceId = useId()

const layerVersionSignature = computed(() =>
  layers.map((layer) => (typeof layer === 'string' ? `s:${layer}` : `f:${getStableFnId(layer)}`)).join(','),
)

const treemapDataSignature = computed(() => {
  const parts: (string | number)[] = [chartData.value.length]
  for (const row of chartData.value) {
    parts.push(String(row[labelKey] ?? ''), String(row[valueKey] ?? ''))
    for (const accessor of layerAccessors.value) {
      parts.push(accessor(row))
    }
  }
  return hashTooltipParts(parts)
})

const tooltipTriggers = computed(() => {
  const version = [
    chartData.value.length,
    treemapDataSignature.value,
    layerVersionSignature.value,
    valueKey,
    labelKey,
    currentLocale.value,
  ].join('|')
  const tpl = createChartTooltipTemplate(config, ChartTooltipContent, {
    instanceId: tooltipInstanceId,
    hideLabel: true,
    version,
    resolveConfig: (raw, _extracted, baseConfig) => {
      const label = tileLabel(raw)
      if (!label || baseConfig[label]) return baseConfig
      const parentData = fieldOf(fieldOf(raw, 'parent'), 'data')
      const parentKey = String(fieldOf(parentData, 'key') ?? '')
      const branch = branchIndexMap.value.has(label) ? label : parentKey
      return {
        ...baseConfig,
        [label]: {
          label,
          color: resolveRelationColor(baseConfig, branch, branchIndexMap.value.get(branch) ?? 0),
        },
      }
    },
    transformPayload: (raw) => {
      const label = tileLabel(raw)
      if (!label) return null
      const val = Number(fieldOf(raw, 'value') ?? 0)
      return {
        [label]: formatRelationValue(val),
      }
    },
  })
  return tpl ? { [Treemap.selectors.tile]: tpl } : undefined
})
</script>

<template>
  <ChartContainer :config="config" :class="cn('w-full', heightClass)">
    <VisSingleContainer :data="chartData">
      <VisTreemap
        :layers="layerAccessors"
        :value="tileValue"
        :tile-label="tileLabel"
        :tile-color="tileColor"
        :tile-border-radius="4"
        :tile-padding="2"
        :label-internal-nodes="true"
        :enable-lightness-variance="true"
      />
      <ChartTooltip :triggers="tooltipTriggers" />
    </VisSingleContainer>
  </ChartContainer>
</template>
