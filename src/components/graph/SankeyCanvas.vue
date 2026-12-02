<script setup lang="ts">
import { computed } from 'vue'
import { FitMode, Sankey } from '@unovis/ts'
import { VisSankey, VisSingleContainer } from '@unovis/vue'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import type { RelationGraphData, RelationNode } from './types'
import { createNodeClickEvents, positiveLinkValue, useRelationGraph } from './utils'

const {
  data,
  config,
  nodeLabelKey = 'label',
  nodeGroupKey = 'group',
  linkValueKey = 'value',
  heightClass = 'h-96',
} = defineProps<{
  data: RelationGraphData
  config: ChartConfig
  nodeLabelKey?: string
  nodeGroupKey?: string
  linkValueKey?: string
  heightClass?: string
}>()

const emit = defineEmits<{
  nodeClick: [node: RelationNode]
}>()

const { chartData, nodeIndex, labelOf, nodeColor, linkSourceColor, createTooltip } = useRelationGraph({
  getData: () => data,
  getConfig: () => config,
  getNodeLabelKey: () => nodeLabelKey,
  getNodeGroupKey: () => nodeGroupKey,
  getNodeValueKey: () => linkValueKey,
})

function linkColor(link: unknown): string {
  return linkSourceColor(link, 45)
}

function linkValue(link: unknown): number {
  return positiveLinkValue(link, linkValueKey)
}

const events = computed(() =>
  createNodeClickEvents(
    Sankey.selectors.node,
    () => nodeIndex.value,
    (node) => emit('nodeClick', node),
  ),
)

const tooltipTriggers = createTooltip(Sankey.selectors.node)
</script>

<template>
  <ChartContainer :config="config" :class="cn('w-full', heightClass)">
    <VisSingleContainer :data="chartData">
      <VisSankey
        :node-label="labelOf"
        :node-color="nodeColor"
        :node-width="14"
        :node-padding="14"
        :label-fit="FitMode.Wrap"
        :label-max-width="120"
        :link-color="linkColor"
        :link-value="linkValue"
        :events="events"
      />
      <ChartTooltip :triggers="tooltipTriggers" />
    </VisSingleContainer>
  </ChartContainer>
</template>
