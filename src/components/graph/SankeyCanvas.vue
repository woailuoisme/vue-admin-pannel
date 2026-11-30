<script setup lang="ts">
import { computed } from 'vue'
import { FitMode, Sankey } from '@unovis/ts'
import { VisSankey, VisSingleContainer } from '@unovis/vue'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { cn } from 'cn'
import type { RelationGraphData, RelationNode } from './types'
import {
  buildNodeIndex,
  cloneRelationData,
  collectGroups,
  createNodeClickEvents,
  createNodeTooltipTriggers,
  createRelationAccessors,
  fieldOf,
  positiveLinkValue,
  resolveGroupColor,
} from './utils'

const {
  data,
  config,
  nodeLabelKey = 'label',
  nodeGroupKey = 'group',
  linkValueKey = 'value',
  heightClass = 'h-96',
} = defineProps<{
  /** 桑基节点与流向数据，连线 value 决定流量宽度 */
  data: RelationGraphData
  /** 系列颜色配置，键需与节点 group 对应 */
  config: ChartConfig
  /** 节点标签字段，默认 label */
  nodeLabelKey?: string
  /** 节点分组字段，默认 group */
  nodeGroupKey?: string
  /** 流向权重字段，默认 value */
  linkValueKey?: string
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

/** 流向使用源节点颜色的半透明版本，避免遮挡 */
function linkColor(link: unknown): string {
  const color = resolveGroupColor(config, groupOf(fieldOf(link, 'source')), groups.value)
  return `color-mix(in srgb, ${color} 45%, transparent)`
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

const tooltipTriggers = computed(() =>
  createNodeTooltipTriggers({
    selector: Sankey.selectors.node,
    getConfig: () => config,
    getNodeValueKey: () => 'value',
    getSourceById: () => nodeIndex.value,
    groupOf,
    labelOf,
  }),
)
</script>

<template>
  <ChartContainer :config="config" :class="cn('w-full', heightClass)">
    <VisSingleContainer :data="chartData">
      <VisSankey
        :label="labelOf"
        :label-fit="FitMode.Wrap"
        :label-max-width="120"
        :label-max-width-take-available-space="false"
        :node-color="nodeColor"
        :node-width="14"
        :node-padding="16"
        :iterations="32"
        :link-value="linkValue"
        :link-color="linkColor"
        :highlight-subtree-on-hover="true"
        :enable-zoom="true"
        :events="events"
      />
      <ChartTooltip :triggers="tooltipTriggers" />
    </VisSingleContainer>
  </ChartContainer>
</template>
