<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import PageHeader from '@/components/PageHeader.vue'
import {
  ChordCanvas,
  GraphCanvas,
  SankeyCanvas,
  TreemapCanvas,
  type RelationLayoutKind,
  type RelationNode,
} from '@/components/graph'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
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

function handleLayoutChange(value: unknown) {
  if (typeof value !== 'string') return
  const option = GRAPH_LAYOUT_OPTIONS.find((item) => item.value === value)
  if (option) layout.value = option.value
}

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

      <TabsContent value="graph" class="mt-0">
        <div class="flex flex-col gap-4">
          <Card>
            <CardHeader class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div class="flex flex-col gap-1">
                <CardTitle>GraphCanvas · 微服务依赖图</CardTitle>
                <CardDescription>切换布局算法观察节点重排，点击节点在下方查看明细</CardDescription>
              </div>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                :model-value="layout"
                @update:model-value="handleLayoutChange"
              >
                <ToggleGroupItem
                  v-for="option in GRAPH_LAYOUT_OPTIONS"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </ToggleGroupItem>
              </ToggleGroup>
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
                {{
                  selectedNode ? '来自 GraphCanvas 的 nodeClick 事件' : '点击上方任意节点查看数据'
                }}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl v-if="selectedNode" class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div class="flex flex-col gap-1">
                  <dt class="text-xs text-muted-foreground">ID</dt>
                  <dd class="font-mono text-xs">{{ selectedNode.id }}</dd>
                </div>
                <div class="flex flex-col gap-1">
                  <dt class="text-xs text-muted-foreground">名称</dt>
                  <dd>{{ selectedNode.label }}</dd>
                </div>
                <div class="flex flex-col gap-1">
                  <dt class="text-xs text-muted-foreground">分组</dt>
                  <dd>{{ selectedNode.group }}</dd>
                </div>
                <div class="flex flex-col gap-1">
                  <dt class="text-xs text-muted-foreground">指标值</dt>
                  <dd class="tabular-nums">{{ selectedNode.value }}</dd>
                </div>
              </dl>
              <p v-else class="text-sm text-muted-foreground">暂无选中节点</p>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      <TabsContent value="sankey" class="mt-0">
        <Card>
          <CardHeader>
            <CardTitle>SankeyCanvas · 渠道成交流向</CardTitle>
            <CardDescription>悬停节点高亮整条子树，连线宽度由 value 决定</CardDescription>
          </CardHeader>
          <CardContent>
            <SankeyCanvas
              :data="trafficSankey"
              :config="trafficSankeyConfig"
              height-class="h-[420px]"
            />
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="chord" class="mt-0">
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

      <TabsContent value="treemap" class="mt-0">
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
