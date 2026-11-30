<script setup lang="ts">
import { computed } from 'vue'
import { VisChordDiagram, VisSingleContainer } from '@unovis/vue'
import { ChartContainer, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import type { RelationGraphData } from './types'
import {
  cloneRelationData,
  collectGroups,
  createRelationAccessors,
  fieldOf,
  positiveLinkValue,
  resolveGroupColor,
  resolveRelationColor,
} from './utils'

const {
  data,
  config,
  nodeLevels = undefined,
  nodeLabelKey = 'label',
  nodeGroupKey = 'group',
  linkValueKey = 'value',
  linkOpacity = 55,
  heightClass = 'h-96',
} = defineProps<{
  /** 节点与双向关系数据 */
  data: RelationGraphData
  /** 系列颜色配置，键需与节点 group 对应 */
  config: ChartConfig
  /** 层级分组字段，传入后节点按该字段聚合为外层扇区 */
  nodeLevels?: string[]
  /** 节点标签字段，默认 label */
  nodeLabelKey?: string
  /** 节点分组字段，默认 group */
  nodeGroupKey?: string
  /** 关系权重字段，默认 value */
  linkValueKey?: string
  /** 弦带透明度百分比，默认 55 */
  linkOpacity?: number
  /** 容器高度 class */
  heightClass?: string
}>()

const chartData = computed(() => cloneRelationData(data))
const groups = computed(() => collectGroups(data.nodes, nodeGroupKey))
const hierarchyKeys = computed(() => {
  const topLevel = nodeLevels?.[0]
  return topLevel ? collectGroups(data.nodes, topLevel) : []
})

const {
  groupOf,
  labelOf: leafLabelOf,
  nodeColor: leafNodeColor,
} = createRelationAccessors({
  getConfig: () => config,
  getGroups: () => groups.value,
  getNodeLabelKey: () => nodeLabelKey,
  getNodeGroupKey: () => nodeGroupKey,
})

/** 层级节点带有 values 字段，叶子节点为原始数据行 */
function isHierarchyNode(datum: unknown): boolean {
  return fieldOf(datum, 'values') !== undefined
}

function labelOf(datum: unknown): string {
  if (isHierarchyNode(datum)) {
    const key = fieldOf(datum, 'key')
    return key === undefined || key === null ? '' : String(key)
  }
  return leafLabelOf(datum)
}

function nodeColor(datum: unknown): string {
  if (isHierarchyNode(datum)) {
    const key = fieldOf(datum, 'key')
    if (typeof key === 'string' && key) {
      return resolveRelationColor(config, key, Math.max(0, hierarchyKeys.value.indexOf(key)))
    }
    return resolveRelationColor(config, null, 0)
  }
  return leafNodeColor(datum)
}

/** 弦带以源节点颜色的半透明版本呈现 */
function linkColor(link: unknown): string {
  const color = resolveGroupColor(config, groupOf(fieldOf(link, 'source')), groups.value)
  return `color-mix(in srgb, ${color} ${linkOpacity}%, transparent)`
}

function linkValue(link: unknown): number {
  return positiveLinkValue(link, linkValueKey)
}
</script>

<template>
  <ChartContainer :config="config" :class="cn('w-full', heightClass)">
    <VisSingleContainer :data="chartData">
      <VisChordDiagram
        :node-levels="nodeLevels"
        :node-label="labelOf"
        :node-color="nodeColor"
        :node-width="14"
        :pad-angle="0.035"
        :corner-radius="4"
        :link-value="linkValue"
        :link-color="linkColor"
      />
    </VisSingleContainer>
  </ChartContainer>
</template>
