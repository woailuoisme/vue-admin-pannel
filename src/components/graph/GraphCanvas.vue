<script setup lang="ts">
import { computed } from 'vue'
import { Graph } from '@unovis/ts'
import { VisGraph, VisSingleContainer } from '@unovis/vue'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import type { RelationGraphData, RelationLayoutKind, RelationNode } from './types'
import {
  buildNodeIndex,
  cloneRelationData,
  collectGroups,
  createNodeClickEvents,
  createNodeTooltipTriggers,
  createRelationAccessors,
} from './utils'

const {
  data,
  config,
  layout = 'force',
  nodeLabelKey = 'label',
  nodeGroupKey = 'group',
  nodeValueKey = 'value',
  nodeSize = 40,
  linkWidth = 2,
  heightClass = 'h-96',
} = defineProps<{
  /** 节点与连线数据 */
  data: RelationGraphData
  /** 系列颜色配置，键需与节点 group 对应 */
  config: ChartConfig
  /** 布局算法，默认力导向 */
  layout?: RelationLayoutKind
  /** 节点标签字段，默认 label */
  nodeLabelKey?: string
  /** 节点分组字段，默认 group */
  nodeGroupKey?: string
  /** 节点数值字段，仅用于 tooltip */
  nodeValueKey?: string
  /** 节点直径（px） */
  nodeSize?: number
  /** 连线宽度（px） */
  linkWidth?: number
  /** 容器高度 class */
  heightClass?: string
}>()

const emit = defineEmits<{
  nodeClick: [node: RelationNode]
}>()

const chartData = computed(() => cloneRelationData(data))
const nodeIndex = computed(() => buildNodeIndex(data.nodes))
const groups = computed(() => collectGroups(data.nodes, nodeGroupKey))

const { groupOf, labelOf, nodeColor } = createRelationAccessors({
  getConfig: () => config,
  getGroups: () => groups.value,
  getNodeLabelKey: () => nodeLabelKey,
  getNodeGroupKey: () => nodeGroupKey,
})

const events = computed(() =>
  createNodeClickEvents(
    Graph.selectors.node,
    () => nodeIndex.value,
    (node) => emit('nodeClick', node),
  ),
)

const tooltipTriggers = computed(() =>
  createNodeTooltipTriggers({
    selector: Graph.selectors.node,
    getConfig: () => config,
    getNodeValueKey: () => nodeValueKey,
    getSourceById: () => nodeIndex.value,
    groupOf,
    labelOf,
  }),
)
</script>

<template>
  <ChartContainer :config="config" :class="cn('w-full', heightClass)">
    <VisSingleContainer :data="chartData">
      <VisGraph
        :layout-type="layout"
        :layout-node-group="nodeGroupKey"
        :layout-autofit="true"
        :fit-view-padding="28"
        :node-size="nodeSize"
        :node-fill="nodeColor"
        :node-label="labelOf"
        :link-width="linkWidth"
        :link-stroke="'color-mix(in srgb, var(--muted-foreground) 45%, transparent)'"
        :link-arrow="true"
        :link-curvature="0.15"
        :events="events"
      />
      <ChartTooltip :triggers="tooltipTriggers" />
    </VisSingleContainer>
  </ChartContainer>
</template>
