<script setup lang="ts">
import { computed } from 'vue'
import { VisSingleContainer, VisTreemap } from '@unovis/vue'
import { ChartContainer, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import type { TreemapRow } from './types'
import { fieldOf, resolveRelationColor } from './utils'

const {
  data,
  config = {},
  layers,
  valueKey = 'value',
  labelKey = 'label',
  heightClass = 'h-96',
} = defineProps<{
  /** 平面数据行，层级由 layers 字段顺序决定 */
  data: TreemapRow[]
  /** 图表配置，用于注入 CSS 变量与系列标签 */
  config?: ChartConfig
  /** 层级字段名或自定义访问器，如 ['branch', 'leaf'] */
  layers: ReadonlyArray<string | ((row: TreemapRow) => string)>
  /** 数值字段，默认 value */
  valueKey?: string
  /** 叶子标签字段，默认 label */
  labelKey?: string
  /** 容器高度 class */
  heightClass?: string
}>()

function toLayerAccessor(layer: string | ((row: TreemapRow) => string)) {
  return typeof layer === 'function'
    ? layer
    : (row: TreemapRow) => {
        const val = fieldOf(row, layer)
        return val === undefined || val === null ? '' : String(val)
      }
}

const chartData = computed(() => data.map((row) => ({ ...row })))

/** Unovis 的访问器只会对函数求值，因此将字段名统一转换为取值函数 */
const layerAccessors = computed(() => layers.map(toLayerAccessor))

/** 顶层分支顺序映射，用于稳定分配首层分组颜色 */
const branchIndexMap = computed(() => {
  const firstLayer = layers[0]
  const map = new Map<string, number>()
  if (!firstLayer) return map
  const accessor = toLayerAccessor(firstLayer)
  for (const row of data) {
    const branch = accessor(row)
    if (branch && !map.has(branch)) map.set(branch, map.size)
  }
  return map
})

function tileValue(datum: unknown): number {
  const raw = fieldOf(datum, valueKey)
  if (typeof raw === 'number') return raw
  return Number(raw ?? 0) || 0
}

/** 叶子取原始行标签，内部节点取层级键 */
function tileLabel(node: unknown): string {
  const leaf = fieldOf(fieldOf(node, 'data'), 'datum')
  if (leaf) {
    const raw = fieldOf(leaf, labelKey)
    if (raw !== undefined && raw !== null) return String(raw)
  }
  const key = fieldOf(fieldOf(node, 'data'), 'key')
  return key === undefined || key === null ? '' : String(key)
}

/** 仅对 depth === 1 的顶层分组返回主色；子层返回 undefined 交由 Unovis 自动派生明度层次 */
function tileColor(node: unknown): string | undefined {
  if (fieldOf(node, 'depth') !== 1) return undefined
  const key = fieldOf(fieldOf(node, 'data'), 'key')
  const branch = key === undefined || key === null ? '' : String(key)
  return resolveRelationColor(config, branch, branchIndexMap.value.get(branch) ?? 0)
}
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
    </VisSingleContainer>
  </ChartContainer>
</template>
