<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { Activity, CheckCircle2, DollarSign, Package, ShoppingBag, Users } from '@lucide/vue'
import { PageHeader } from '@/components/layout'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { StatsOverviewWidget, type StatCardItem } from '@/components/widget'
import { formatCurrencyCents } from '@/lib/format'
import { createEnumSetter } from '@/lib/reactive'
import { type OverviewCategoryItem, type OverviewRange, type OverviewTrendPoint } from './api'
import { overviewQueries } from './queries'
import OverviewChartsSection from './OverviewChartsSection.vue'
import OverviewFulfillmentMapCard from './OverviewFulfillmentMapCard.vue'
import OverviewRecentOrdersCard from './OverviewRecentOrdersCard.vue'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'

const range = shallowRef<OverviewRange>('30d')

const { data, isPending, error, refetch } = useQuery(overviewQueries.detail(range))

const trendData = computed<OverviewTrendPoint[]>(() => data.value?.trend ?? [])
const categoryData = computed<OverviewCategoryItem[]>(() => data.value?.categoryDistribution ?? [])
const recentOrders = computed(() => data.value?.recentOrders ?? [])

const stats = computed<StatCardItem[]>(() => {
  const kpis = data.value?.kpis
  if (!kpis) return []
  return [
    {
      key: 'revenue',
      label: m.overview_revenue(),
      value: formatCurrencyCents(kpis.revenueCents, currentLocale.value),
      deltaPct: kpis.revenueDeltaPct,
      deltaLabel: m.overview_vs_previous(),
      tooltip: m.overview_revenue_tooltip(),
      icon: DollarSign,
      color: 'primary',
      chart: trendData.value.map((p) => ({ value: p.revenueCents, label: p.date })),
      chartType: 'area',
      progress: {
        value: kpis.revenueCents,
        max: 25_000_000,
        label: m.overview_monthly_goal(),
      },
      to: '/orders',
    },
    {
      key: 'orders',
      label: m.overview_orders(),
      value: kpis.orderCount,
      badge: { label: m.overview_orders_badge(), variant: 'outline' },
      deltaPct: kpis.ordersDeltaPct,
      deltaLabel: m.overview_vs_previous(),
      tooltip: m.overview_orders_tooltip(),
      icon: ShoppingBag,
      color: 'success',
      chart: trendData.value.map((p) => ({ value: p.orders, label: p.date })),
      chartType: 'bar',
      to: '/orders',
    },
    {
      key: 'products',
      label: m.overview_products(),
      value: kpis.activeProducts,
      icon: Package,
      iconPosition: 'start',
      color: 'warning',
      descriptionIcon: Activity,
      description: m.overview_spark_products({
        count: Math.max(0, kpis.totalProducts - kpis.activeProducts),
      }),
      to: '/products',
    },
    {
      key: 'users',
      label: m.overview_users(),
      value: kpis.activeUsers,
      icon: Users,
      iconPosition: 'start',
      color: 'primary',
      descriptionIcon: CheckCircle2,
      descriptionTone: 'success',
      description: m.overview_spark_users({ total: kpis.totalUsers }),
      to: '/users',
    },
  ]
})

const onRangeChange = createEnumSetter<OverviewRange>(['7d', '30d', '90d'], (val) => {
  range.value = val
})

async function handleOverviewRefresh() {
  await refetch()
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="m.overview_title()" :description="m.overview_description()">
      <template #actions>
        <ToggleGroup :model-value="range" type="single" variant="outline" @update:model-value="onRangeChange">
          <ToggleGroupItem value="7d">{{ m.overview_range7d() }}</ToggleGroupItem>
          <ToggleGroupItem value="30d">{{ m.overview_range30d() }}</ToggleGroupItem>
          <ToggleGroupItem value="90d">{{ m.overview_range90d() }}</ToggleGroupItem>
        </ToggleGroup>
      </template>
    </PageHeader>

    <StatsOverviewWidget
      :heading="m.overview_section_metrics()"
      :description="m.overview_section_metrics_desc()"
      :stats="stats"
      :loading="isPending"
      :error="error"
      :columns="{ default: 1, sm: 2, lg: 4 }"
      polling-interval="30s"
      :on-refresh="handleOverviewRefresh"
      @retry="handleOverviewRefresh"
    />

    <OverviewChartsSection
      :trend-data="trendData"
      :category-data="categoryData"
      :total-revenue-cents="data?.kpis.revenueCents ?? 0"
      :loading="isPending"
      :error="error"
      :on-refresh="handleOverviewRefresh"
    />

    <OverviewFulfillmentMapCard />

    <OverviewRecentOrdersCard
      :orders="recentOrders"
      :loading="isPending"
      :error="error"
      @retry="handleOverviewRefresh"
    />
  </div>
</template>
