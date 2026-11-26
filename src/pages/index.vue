<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { Activity, CheckCircle2, DollarSign, Package, ShoppingBag, Users } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ChartConfig } from '@/components/ui/chart'
import { Empty, EmptyTitle } from '@/components/ui/empty'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  ChartWidget,
  StatsOverviewWidget,
  type ChartCurveMode,
  type ChartWidgetType,
  type StatItemConfig,
  type WidgetFilterField,
  type WidgetFilterValues,
} from '@/components/widget'
import {
  MapClusterLayer,
  MapGeoJsonLayer,
  MapInspectorLayout,
  MapLegendHud,
  MapToolbarHud,
  type MapLayerToggleItem,
  type MapLegendItem,
} from '@/components/map'
import {
  buildDashboardDensityGeoJson,
  buildDashboardFulfillmentPoints,
} from '@/features/orders/logistics-geo'
import { ORDER_STATUS_META, type OrderStatus } from '@/features/orders/api'
import {
  fetchOverview,
  type OverviewCategoryItem,
  type OverviewRange,
  type OverviewTrendPoint,
} from '@/features/overview/api'
import { formatCurrencyCents, formatUtcDateTime } from '@/lib/format'

const { t, locale } = useI18n()
const range = shallowRef<OverviewRange>('30d')
const trendChartType = shallowRef<'area' | 'line' | 'bar' | 'stacked-bar'>('area')
const categoryChartType = shallowRef<'horizontal-bar' | 'bar' | 'donut' | 'pie'>('horizontal-bar')
const trendFilterValues = shallowRef<WidgetFilterValues>({
  curveType: 'monotone',
  showAvg: true,
})
const selectedHubId = shallowRef<string | null>('hub-shanghai')
const showHubClusterLayer = shallowRef(true)
const showHeatmapLayer = shallowRef(false)
const fulfillmentPoints = computed(() => buildDashboardFulfillmentPoints())
const fulfillmentDensityGeoJson = computed(() => buildDashboardDensityGeoJson())
const mapLayerToggles = computed<MapLayerToggleItem[]>(() => [
  {
    id: 'hubs',
    label: t('overview.fulfillmentHubsLayer'),
    visible: showHubClusterLayer.value,
    color: '#0ea5e9',
    count: fulfillmentPoints.value.length,
  },
  {
    id: 'heat',
    label: t('overview.fulfillmentHeatLayer'),
    visible: showHeatmapLayer.value,
    color: '#f59e0b',
  },
])
const mapLegendItems = computed<MapLegendItem[]>(() => [
  { id: 'success', label: '华东 / 华南核心枢纽', color: '#10b981', count: '2 枢纽' },
  { id: 'primary', label: '华北 / 华中干线枢纽', color: '#0ea5e9', count: '2 枢纽' },
  { id: 'warning', label: '西南 / 西北区域仓', color: '#f59e0b', count: '2 枢纽' },
])

function handleToggleMapLayer(id: string, visible: boolean) {
  if (id === 'hubs') showHubClusterLayer.value = visible
  if (id === 'heat') showHeatmapLayer.value = visible
}

const { data, isPending, refetch } = useQuery({
  queryKey: computed(() => ['overview', range.value] as const),
  queryFn: ({ signal }) => fetchOverview(range.value, signal),
})

const trendData = computed<OverviewTrendPoint[]>(() => data.value?.trend ?? [])
const categoryData = computed<OverviewCategoryItem[]>(() => data.value?.categoryDistribution ?? [])
const recentOrders = computed(() => data.value?.recentOrders ?? [])

const stats = computed<StatItemConfig[]>(() => {
  const kpis = data.value?.kpis
  if (!kpis) return []
  return [
    {
      key: 'revenue',
      label: t('overview.revenue'),
      value: formatCurrencyCents(kpis.revenueCents, locale.value),
      deltaPct: kpis.revenueDeltaPct,
      deltaLabel: t('overview.vsPrevious'),
      tooltip: t('overview.revenueTooltip'),
      icon: DollarSign,
      color: 'primary',
      chartType: 'area',
      chart: trendData.value.map((p) => ({ value: p.revenueYuan, label: p.date })),
      progress: {
        value: kpis.revenueCents,
        max: 250_000,
        label: t('overview.monthlyGoal'),
      },
      to: '/orders',
    },
    {
      key: 'orders',
      label: t('overview.orders'),
      value: kpis.orderCount,
      badge: { label: t('overview.ordersBadge'), variant: 'outline' },
      deltaPct: kpis.ordersDeltaPct,
      deltaLabel: t('overview.vsPrevious'),
      tooltip: t('overview.ordersTooltip'),
      icon: ShoppingBag,
      color: 'success',
      chartType: 'bar',
      chart: trendData.value.map((p) => ({ value: p.orders, label: p.date })),
      to: '/orders',
    },
    {
      key: 'products',
      label: t('overview.products'),
      value: kpis.activeProducts,
      icon: Package,
      iconPosition: 'start',
      color: 'warning',
      descriptionIcon: Activity,
      description: t('overview.sparkProducts', {
        count: Math.max(0, kpis.totalProducts - kpis.activeProducts),
      }),
      to: '/products',
    },
    {
      key: 'users',
      label: t('overview.users'),
      value: kpis.activeUsers,
      icon: Users,
      iconPosition: 'start',
      color: 'primary',
      descriptionIcon: CheckCircle2,
      descriptionTone: 'success',
      description: t('overview.sparkUsers', { total: kpis.totalUsers }),
      to: '/users',
    },
  ]
})

const trendConfig = computed<ChartConfig>(() => ({
  revenueYuan: {
    label: t('overview.revenueLabel'),
    color: 'var(--chart-1)',
  },
}))

const trendChartTypeOptions = computed(() => [
  { label: t('overview.chartArea'), value: 'area' },
  { label: t('overview.chartLine'), value: 'line' },
  { label: t('overview.chartBar'), value: 'bar' },
  { label: t('overview.chartStackedBar'), value: 'stacked-bar' },
])

const trendFilterFields = computed<WidgetFilterField[]>(() => [
  {
    key: 'curveType',
    kind: 'toggle-group',
    label: t('overview.curveMode'),
    defaultValue: 'monotone',
    options: [
      { label: t('overview.curveMonotone'), value: 'monotone' },
      { label: t('overview.curveLinear'), value: 'linear' },
      { label: t('overview.curveStep'), value: 'step' },
    ],
  },
  {
    key: 'showAvg',
    kind: 'switch',
    label: t('overview.showAverageLine'),
    defaultValue: true,
  },
])

const avgRevenueLine = computed(() => {
  if (!trendFilterValues.value.showAvg || trendData.value.length === 0) return undefined
  const total = trendData.value.reduce((acc, p) => acc + p.revenueYuan, 0)
  return {
    value: Math.round((total / trendData.value.length) * 100) / 100,
    label: t('overview.avgReference'),
  }
})

const categoryConfig = computed<ChartConfig>(() => ({
  revenueYuan: {
    label: t('overview.revenueLabel'),
    color: 'var(--chart-2)',
  },
}))

const categoryFilters = computed(() => [
  { label: t('overview.chartHorizontalBar'), value: 'horizontal-bar' },
  { label: t('overview.chartBar'), value: 'bar' },
  { label: t('overview.chartDonut'), value: 'donut' },
  { label: t('overview.chartPie'), value: 'pie' },
])

function getOrderStatusVariant(status: string) {
  if (status in ORDER_STATUS_META) {
    return ORDER_STATUS_META[status as OrderStatus].variant
  }
  return 'outline' as const
}

function onRangeChange(val: unknown) {
  if (val === '7d' || val === '30d' || val === '90d') {
    range.value = val
  }
}

function onTrendTypeChange(next: string) {
  if (next === 'area' || next === 'line' || next === 'bar' || next === 'stacked-bar') {
    trendChartType.value = next
  }
}

function onCategoryChartFilterChange(next: string) {
  if (next === 'horizontal-bar' || next === 'bar' || next === 'donut' || next === 'pie') {
    categoryChartType.value = next
  }
}

async function handleOverviewRefresh() {
  await refetch()
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="t('overview.title')" :description="t('overview.description')">
      <template #actions>
        <ToggleGroup
          :model-value="range"
          type="single"
          variant="outline"
          @update:model-value="onRangeChange"
        >
          <ToggleGroupItem value="7d">{{ t('overview.range7d') }}</ToggleGroupItem>
          <ToggleGroupItem value="30d">{{ t('overview.range30d') }}</ToggleGroupItem>
          <ToggleGroupItem value="90d">{{ t('overview.range90d') }}</ToggleGroupItem>
        </ToggleGroup>
      </template>
    </PageHeader>

    <StatsOverviewWidget
      :heading="t('overview.sectionMetrics')"
      :description="t('overview.sectionMetricsDesc')"
      :stats="stats"
      :loading="isPending"
      :columns="{ default: 1, sm: 2, lg: 4 }"
      polling-interval="30s"
      :on-refresh="handleOverviewRefresh"
    />

    <div class="grid gap-4 lg:grid-cols-7">
      <ChartWidget
        class="lg:col-span-4"
        :type="trendChartType as ChartWidgetType"
        :title="t('overview.trendTitle')"
        :description="t('overview.trendDesc')"
        :data="trendData as unknown as Record<string, unknown>[]"
        :config="trendConfig"
        label-key="date"
        value-key="revenueYuan"
        :curve-type="String(trendFilterValues.curveType || 'monotone') as ChartCurveMode"
        :reference-line="avgRevenueLine"
        :y-tick-format="(v) => `¥${v}`"
        :filters="trendChartTypeOptions"
        :filter="trendChartType"
        :filter-fields="trendFilterFields"
        :filter-values="trendFilterValues"
        :exportable="true"
        export-filename="revenue-trend"
        :on-refresh="handleOverviewRefresh"
        :loading="isPending"
        @update:filter="onTrendTypeChange"
        @update:filter-values="(next) => (trendFilterValues = next)"
      />

      <ChartWidget
        class="lg:col-span-3"
        :type="categoryChartType as ChartWidgetType"
        :title="t('overview.categoryTitle')"
        :description="t('overview.categoryDesc')"
        :data="categoryData as unknown as Record<string, unknown>[]"
        :config="categoryConfig"
        label-key="category"
        value-key="revenueYuan"
        :central-label="formatCurrencyCents(data?.kpis.revenueCents ?? 0, locale)"
        :y-tick-format="(v) => `¥${v}`"
        :filters="categoryFilters"
        :filter="categoryChartType"
        :exportable="true"
        export-filename="category-revenue"
        :loading="isPending"
        @update:filter="onCategoryChartFilterChange"
      />
    </div>

    <Card>
      <CardHeader class="flex flex-col gap-1">
        <CardTitle>{{ t('overview.fulfillmentMapTitle') }}</CardTitle>
        <CardDescription>{{ t('overview.fulfillmentMapDesc') }}</CardDescription>
      </CardHeader>
      <CardContent>
        <MapInspectorLayout
          v-model:selected-id="selectedHubId"
          :points="fulfillmentPoints"
          height-class="h-[380px]"
        >
          <template #layers="{ points }">
            <MapGeoJsonLayer
              v-if="showHeatmapLayer"
              :data="fulfillmentDensityGeoJson"
              mode="heatmap"
              :heatmap-radius="40"
            />
            <MapClusterLayer
              v-if="showHubClusterLayer"
              :points="points"
              :cluster-thresholds="[2, 4]"
              @point-click="(pt) => pt && (selectedHubId = pt.id)"
            />
          </template>
          <template #hud-top-right="{ fitTargets }">
            <MapToolbarHud
              :layers="mapLayerToggles"
              :fit-targets="fitTargets"
              @toggle-layer="handleToggleMapLayer"
            />
          </template>
          <template #hud-bottom-left>
            <MapLegendHud :items="mapLegendItems" :interactive="false" />
          </template>
        </MapInspectorLayout>
      </CardContent>
    </Card>

    <Card>
      <CardHeader class="flex flex-row items-center justify-between">
        <div class="flex flex-col gap-1">
          <CardTitle>{{ t('overview.recentOrders') }}</CardTitle>
          <CardDescription>{{ t('overview.recentOrdersDesc') }}</CardDescription>
        </div>
        <Button variant="outline" size="sm" as-child>
          <RouterLink to="/orders">{{ t('overview.viewAllOrders') }}</RouterLink>
        </Button>
      </CardHeader>
      <CardContent>
        <Empty v-if="!isPending && recentOrders.length === 0" class="py-10">
          <EmptyTitle>{{ t('overview.emptyRecent') }}</EmptyTitle>
        </Empty>
        <Table v-else>
          <TableHeader>
            <TableRow>
              <TableHead>{{ t('orders.columns.orderNo') }}</TableHead>
              <TableHead>{{ t('orders.columns.customerName') }}</TableHead>
              <TableHead>{{ t('orders.columns.status') }}</TableHead>
              <TableHead class="text-right">{{ t('orders.columns.totalCents') }}</TableHead>
              <TableHead class="text-right">{{ t('orders.columns.createdAt') }}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="order in recentOrders" :key="order.id">
              <TableCell class="font-medium">
                <RouterLink :to="`/orders/${order.id}`" class="font-mono hover:underline">
                  {{ order.orderNo }}
                </RouterLink>
              </TableCell>
              <TableCell>{{ order.customerName }}</TableCell>
              <TableCell>
                <Badge :variant="getOrderStatusVariant(order.status)">
                  {{ t(`orders.status.${order.status}`) }}
                </Badge>
              </TableCell>
              <TableCell class="text-right tabular-nums">
                {{ formatCurrencyCents(order.totalCents, locale) }}
              </TableCell>
              <TableCell class="text-right text-muted-foreground">
                {{ formatUtcDateTime(order.createdAt) }}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  </div>
</template>
