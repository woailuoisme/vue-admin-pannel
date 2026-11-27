<script setup lang="ts">
import { computed, nextTick, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { Activity, AlertCircle, Cpu, DollarSign, RefreshCw, Users } from '@lucide/vue'
import PageHeader from '@/components/PageHeader.vue'
import { notify } from '@/components/notification'
import { Button } from '@/components/ui/button'
import type { ChartConfig } from '@/components/ui/chart'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  ChartWidget,
  StatsOverviewWidget,
  type ChartCurveMode,
  type ChartWidgetType,
  type StatItemConfig,
  type WidgetFilterField,
  type WidgetFilterValues,
} from '@/components/widget'
import { fetchShowcaseMetrics } from '../api'

const loading = shallowRef(false)
const pollingEnabled = shallowRef(false)
const trafficChartType = shallowRef<'area' | 'stacked-area' | 'line' | 'bar' | 'stacked-bar'>(
  'area',
)
const trafficFilters = shallowRef<WidgetFilterValues>({
  curveType: 'monotone',
  showAvgLine: true,
})
const channelChartType = shallowRef<'donut' | 'pie' | 'horizontal-bar' | 'bar'>('donut')

const refreshSeq = shallowRef(0)

const { data, refetch } = useQuery({
  queryKey: computed(() => ['showcase', 'metrics', refreshSeq.value] as const),
  queryFn: ({ signal }) => fetchShowcaseMetrics(refreshSeq.value, signal),
})

const trafficData = computed(() => data.value?.traffic ?? [])
const channelData = computed(() => data.value?.channels ?? [])
const scatterData = computed(() => data.value?.scatter ?? [])

const totalRequests = computed(() => trafficData.value.reduce((acc, p) => acc + p.requests, 0))
const avgLatency = computed(() => {
  if (trafficData.value.length === 0) return 0
  return Math.round(
    trafficData.value.reduce((acc, p) => acc + p.latencyMs, 0) / trafficData.value.length,
  )
})

const statItems = computed<StatItemConfig[]>(() => [
  {
    key: 'requests',
    label: '周累计 API 请求量',
    value: totalRequests.value.toLocaleString(),
    deltaPct: 16.4,
    deltaLabel: '较上周',
    icon: Activity,
    color: 'primary',
    chartType: 'area',
    chart: trafficData.value.map((p) => ({ value: p.requests, label: p.label })),
    progress: { value: totalRequests.value, max: 20_000, label: '配额水位' },
    tooltip: '含 Area Sparkline 与配额进度条',
    to: '/showcase/table',
  },
  {
    key: 'latency',
    label: '平均响应延迟',
    value: `${avgLatency.value} ms`,
    badge: { label: 'P95 < 50ms', variant: 'secondary' },
    deltaPct: -8.2,
    deltaLabel: '延迟下降',
    icon: Cpu,
    color: 'success',
    chartType: 'bar',
    chart: trafficData.value.map((p) => ({ value: p.latencyMs, label: p.label })),
  },
  {
    key: 'revenue',
    label: '在线订阅收入',
    value: '¥128,400',
    icon: DollarSign,
    iconPosition: 'start',
    color: 'warning',
    descriptionIcon: Users,
    descriptionTone: 'success',
    description: '活跃付费租户 342 家',
  },
  {
    key: 'fallback',
    label: '待同步外部指标 (Placeholder)',
    value: null,
    placeholder: '等待遥测接入',
    icon: AlertCircle,
    iconPosition: 'start',
    color: 'neutral',
    description: '演示 value 为 null 时的优雅占位展示',
  },
])

const trafficConfig: ChartConfig = {
  requests: { label: '成功请求', color: 'var(--chart-1)' },
  errors: { label: '异常重试', color: 'var(--chart-5)' },
}

const channelConfig: ChartConfig = {
  volume: { label: '渠道请求量', color: 'var(--chart-2)' },
}

const scatterConfig: ChartConfig = {
  throughput: { label: '吞吐能力 (QPS)', color: 'var(--chart-3)' },
  cost: { label: '算力开销', color: 'var(--chart-4)' },
}

const trafficTypeOptions = [
  { label: 'Area', value: 'area' },
  { label: 'Stacked Area', value: 'stacked-area' },
  { label: 'Line', value: 'line' },
  { label: 'Bar', value: 'bar' },
  { label: 'Stacked Bar', value: 'stacked-bar' },
]

const channelTypeOptions = [
  { label: 'Donut', value: 'donut' },
  { label: 'Pie', value: 'pie' },
  { label: 'Horizontal Bar', value: 'horizontal-bar' },
  { label: 'Bar', value: 'bar' },
]

const trafficFilterFields: WidgetFilterField[] = [
  {
    key: 'curveType',
    kind: 'toggle-group',
    label: '曲线插值模式',
    defaultValue: 'monotone',
    options: [
      { label: '平滑', value: 'monotone' },
      { label: '折线', value: 'linear' },
      { label: '阶梯', value: 'step' },
    ],
  },
  {
    key: 'showAvgLine',
    kind: 'switch',
    label: '显示均值参考线',
    defaultValue: true,
  },
]

const avgRequestLine = computed(() => {
  if (!trafficFilters.value.showAvgLine || trafficData.value.length === 0) return undefined
  return {
    value: Math.round(totalRequests.value / trafficData.value.length),
    label: '均值线',
  }
})

const curveMode = computed<ChartCurveMode>(() => {
  const val = trafficFilters.value.curveType
  return val === 'linear' || val === 'step' ? val : 'monotone'
})

async function refreshMetrics(silent = false) {
  refreshSeq.value += 1
  await nextTick()
  const result = await refetch()
  if (result.error) {
    if (!silent) {
      notify.error(
        result.error instanceof Error ? result.error.message : '刷新指标失败，请稍后重试',
      )
    }
    return
  }
  if (!silent) {
    notify.success('图表与统计指标已刷新')
  }
}

async function handleRefresh() {
  await refreshMetrics(false)
}

async function handleSilentPollingRefresh() {
  await refreshMetrics(true)
}

function onTrafficTypeChange(val: string) {
  if (
    val === 'area' ||
    val === 'stacked-area' ||
    val === 'line' ||
    val === 'bar' ||
    val === 'stacked-bar'
  ) {
    trafficChartType.value = val
  }
}

function onChannelTypeChange(val: string) {
  if (val === 'donut' || val === 'pie' || val === 'horizontal-bar' || val === 'bar') {
    channelChartType.value = val
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="指标与图表 Widget Showcase"
      description="展示 KPI 统计卡片组（迷你图/进度条/趋势角标/占位兜底）与全类型交互式图表卡片（数据来自 MSW + faker 服务端）"
    >
      <template #actions>
        <div class="flex flex-wrap items-center gap-4">
          <div class="flex items-center gap-2">
            <Switch
              id="showcase-widget-loading"
              :model-value="loading"
              @update:model-value="loading = Boolean($event)"
            />
            <Label for="showcase-widget-loading" class="cursor-pointer text-sm">
              模拟加载骨架
            </Label>
          </div>
          <div class="flex items-center gap-2">
            <Switch
              id="showcase-widget-polling"
              :model-value="pollingEnabled"
              @update:model-value="pollingEnabled = Boolean($event)"
            />
            <Label for="showcase-widget-polling" class="cursor-pointer text-sm">
              5 秒自动轮询
            </Label>
          </div>
          <Button type="button" variant="outline" size="sm" @click="handleRefresh">
            <RefreshCw data-icon="inline-start" />
            刷新图表数据
          </Button>
        </div>
      </template>
    </PageHeader>

    <StatsOverviewWidget
      heading="StatsOverviewWidget & StatCard 全形态组合"
      description="支持 Area/Bar Sparkline、Progress 进度条、Badge、Delta 趋势、Start 图标卡与 Placeholder 兜底"
      :stats="statItems"
      :columns="{ default: 1, sm: 2, xl: 4 }"
      :loading="loading"
      :polling-interval="pollingEnabled ? 5000 : null"
      :on-refresh="handleSilentPollingRefresh"
    />

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div class="lg:col-span-7">
        <ChartWidget
          :type="trafficChartType"
          title="多序列 XY 交互图表 (ChartWidget)"
          description="支持图表形态切换、Filter Popover、均值参考线、图例系列显隐控制与 CSV 导出"
          :data="trafficData"
          :config="trafficConfig"
          label-key="label"
          value-key="requests"
          :series-keys="['requests', 'errors']"
          :filters="trafficTypeOptions"
          :filter="trafficChartType"
          :filter-fields="trafficFilterFields"
          :filter-values="trafficFilters"
          :curve-type="curveMode"
          :reference-line="avgRequestLine"
          :loading="loading"
          :on-refresh="handleRefresh"
          exportable
          export-filename="showcase-traffic-chart"
          @update:filter="onTrafficTypeChange"
          @update:filter-values="trafficFilters = $event"
        />
      </div>

      <div class="lg:col-span-5">
        <ChartWidget
          :type="channelChartType"
          title="渠道分布图 (Donut / Pie / Bar)"
          description="支持环形图中心主副标签与辐射/柱状切换"
          :data="channelData"
          :config="channelConfig"
          label-key="channel"
          value-key="volume"
          central-label="1,145"
          central-sub-label="总采样量"
          :filters="channelTypeOptions"
          :filter="channelChartType"
          :loading="loading"
          exportable
          export-filename="showcase-channel-chart"
          @update:filter="onChannelTypeChange"
        />
      </div>
    </div>

    <ChartWidget
      type="scatter"
      title="吞吐与算力散点分布图 (Scatter)"
      description="展示 ChartWidget 散点图与多维数值分布能力"
      :data="scatterData"
      :config="scatterConfig"
      label-key="step"
      value-key="throughput"
      :series-keys="['throughput', 'cost']"
      :loading="loading"
      height-class="h-56"
    />
  </div>
</template>
