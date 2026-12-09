<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { PageHeader } from '@/components/layout'
import { EmptyState } from '@/components/feedback'
import { DetailItem, DetailList } from '@/components/infolist'
import {
  ChordCanvas,
  GraphCanvas,
  SankeyCanvas,
  TreemapCanvas,
  type RelationLayoutKind,
  type RelationNode,
} from '@/components/graph'
import { Badge } from '@/components/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { createEnumSetter } from '@/lib/reactive'
import {
  GRAPH_LAYOUT_OPTIONS,
  catalogTreemap,
  catalogTreemapConfig,
  serviceGraph,
  serviceGraphConfig,
  teamChord,
  teamChordConfig,
  trafficSankey,
  trafficSankeyConfig,
} from './data'

const activeTab = shallowRef<string>('graph')
const layout = shallowRef<RelationLayoutKind>('force')
const selectedNode = shallowRef<RelationNode | null>(null)

/** 图例直接复用 ChartConfig 中声明的主题色 */
const graphLegend = computed(() =>
  Object.entries(serviceGraphConfig).map(([key, item]) => ({
    key,
    label: typeof item.label === 'string' ? item.label : key,
    color: item.color ?? 'var(--chart-1)',
  })),
)

const handleLayoutChange = createEnumSetter<RelationLayoutKind>(
  GRAPH_LAYOUT_OPTIONS.map((item) => item.value),
  (val) => {
    layout.value = val
  },
)

function handleNodeClick(node: RelationNode) {
  selectedNode.value = node
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="关系型可视化 Graph"
      description="基于 @unovis/vue 封装 Graph / Sankey / Chord / Treemap 四类关系图，复用 ChartContainer 与 ChartConfig 语义色"
    >
      <template #actions>
        <Badge variant="secondary">@unovis/vue 1.8</Badge>
      </template>
    </PageHeader>

    <Tabs v-model="activeTab" class="flex flex-col gap-6">
      <TabsList class="w-fit flex-wrap">
        <TabsTrigger value="graph">网络关系图</TabsTrigger>
        <TabsTrigger value="sankey">桑基流向</TabsTrigger>
        <TabsTrigger value="chord">弦图</TabsTrigger>
        <TabsTrigger value="treemap">矩形树图</TabsTrigger>
      </TabsList>

      <TabsContent value="graph">
        <div class="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>GraphCanvas · 微服务依赖图</CardTitle>
              <CardDescription>切换布局算法观察节点重排，点击节点在下方查看明细</CardDescription>
              <CardAction>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  :model-value="layout"
                  @update:model-value="handleLayoutChange"
                >
                  <ToggleGroupItem v-for="option in GRAPH_LAYOUT_OPTIONS" :key="option.value" :value="option.value">
                    {{ option.label }}
                  </ToggleGroupItem>
                </ToggleGroup>
              </CardAction>
            </CardHeader>
            <CardContent class="flex flex-col gap-4">
              <GraphCanvas
                :data="serviceGraph"
                :config="serviceGraphConfig"
                :layout="layout"
                height-class="h-[420px]"
                @node-click="handleNodeClick"
              />
              <ul class="flex flex-wrap gap-4 text-xs text-muted-foreground">
                <li v-for="item in graphLegend" :key="item.key" class="flex items-center gap-2">
                  <span class="size-2.5 rounded-full" :style="{ backgroundColor: item.color }" />
                  {{ item.label }}
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader class="pb-2">
              <CardTitle>节点明细</CardTitle>
              <CardDescription>
                {{ selectedNode ? '来自 GraphCanvas 的 nodeClick 事件' : '点击上方任意节点查看数据' }}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DetailList v-if="selectedNode" :columns="4">
                <DetailItem label="ID" :value="selectedNode.id" mono />
                <DetailItem label="名称" :value="selectedNode.label" />
                <DetailItem label="分组" :value="selectedNode.group" />
                <DetailItem label="指标值" :value="selectedNode.value" numeric />
              </DetailList>
              <EmptyState v-else description="暂无选中节点" class="border-0 py-4" />
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      <TabsContent value="sankey">
        <Card>
          <CardHeader>
            <CardTitle>SankeyCanvas · 渠道成交流向</CardTitle>
            <CardDescription>悬停节点高亮整条子树，连线宽度由 value 决定</CardDescription>
          </CardHeader>
          <CardContent>
            <SankeyCanvas :data="trafficSankey" :config="trafficSankeyConfig" height-class="h-[420px]" />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="chord">
        <Card>
          <CardHeader>
            <CardTitle>ChordCanvas · 团队协作强度</CardTitle>
            <CardDescription>弦带表示两两协作人次，颜色取源节点分组</CardDescription>
          </CardHeader>
          <CardContent>
            <ChordCanvas :data="teamChord" :config="teamChordConfig" height-class="h-[420px]" />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="treemap">
        <Card>
          <CardHeader>
            <CardTitle>TreemapCanvas · 品类销售占比</CardTitle>
            <CardDescription>layers 定义「品类 → 子类」两层结构，面积由 value 决定</CardDescription>
          </CardHeader>
          <CardContent>
            <TreemapCanvas
              :data="catalogTreemap"
              :config="catalogTreemapConfig"
              :layers="['branch', 'leaf']"
              label-key="leaf"
              height-class="h-[420px]"
            />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  </div>
</template>
