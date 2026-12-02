<script setup lang="ts">
import { computed } from 'vue'
import { Graph } from '@unovis/ts'
import { VisGraph, VisSingleContainer } from '@unovis/vue'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import type { RelationGraphData, RelationLayoutKind, RelationNode } from './types'
import { createNodeClickEvents, useRelationGraph } from './utils'

const {
  data,
  config,
  layout = 'force',
  nodeLabelKey = 'label',
  nodeGroupKey = 'group',
  nodeValueKey = 'value',
  nodeSize = 30,
  linkWidth = 1.6,
  heightClass = 'h-96',
} = defineProps<{
  data: RelationGraphData
  config: ChartConfig
  layout?: RelationLayoutKind
  nodeLabelKey?: string
  nodeGroupKey?: string
  nodeValueKey?: string
  nodeSize?: number
  linkWidth?: number
  heightClass?: string
}>()

const emit = defineEmits<{
  nodeClick: [node: RelationNode]
}>()

const { chartData, nodeIndex, labelOf, nodeColor, createTooltip } = useRelationGraph({
  getData: () => data,
  getConfig: () => config,
  getNodeLabelKey: () => nodeLabelKey,
  getNodeGroupKey: () => nodeGroupKey,
  getNodeValueKey: () => nodeValueKey,
})

const events = computed(() =>
  createNodeClickEvents(
    Graph.selectors.node,
    () => nodeIndex.value,
    (node) => emit('nodeClick', node),
  ),
)

const tooltipTriggers = createTooltip(Graph.selectors.node)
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
