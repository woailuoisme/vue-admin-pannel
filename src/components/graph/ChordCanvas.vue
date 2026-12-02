<script setup lang="ts">
import { computed } from 'vue'
import { ChordDiagram } from '@unovis/ts'
import { VisChordDiagram, VisSingleContainer } from '@unovis/vue'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import type { RelationGraphData } from './types'
import { collectGroups, fieldOf, positiveLinkValue, resolveRelationColor, useRelationGraph } from './utils'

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
  data: RelationGraphData
  config: ChartConfig
  nodeLevels?: string[]
  nodeLabelKey?: string
  nodeGroupKey?: string
  linkValueKey?: string
  linkOpacity?: number
  heightClass?: string
}>()

const {
  chartData,
  labelOf: leafLabelOf,
  nodeColor: leafNodeColor,
  linkSourceColor,
  createTooltip,
} = useRelationGraph({
  getData: () => data,
  getConfig: () => config,
  getNodeLabelKey: () => nodeLabelKey,
  getNodeGroupKey: () => nodeGroupKey,
  getNodeValueKey: () => linkValueKey,
})

const hierarchyKeys = computed(() => {
  const topLevel = nodeLevels?.[0]
  return topLevel ? collectGroups(data.nodes, topLevel) : []
})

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

function linkColor(link: unknown): string {
  return linkSourceColor(link, linkOpacity)
}

function linkValue(link: unknown): number {
  return positiveLinkValue(link, linkValueKey)
}

const tooltipTriggers = createTooltip(ChordDiagram.selectors.node)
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
      <ChartTooltip :triggers="tooltipTriggers" />
    </VisSingleContainer>
  </ChartContainer>
</template>
