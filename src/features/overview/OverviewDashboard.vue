<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { Activity, CheckCircle2, DollarSign, Package, ShoppingBag, Users } from '@lucide/vue'
import { PageHeader } from '@/components/layout'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Stat, StatsOverviewWidget } from '@/components/widget'
import { formatCurrencyCents } from '@/lib/format'
import { createEnumSetter } from '@/lib/reactive'
import { fetchOverview, type OverviewCategoryItem, type OverviewRange, type OverviewTrendPoint } from './api'
import { overviewKeys } from './keys'
import OverviewChartsSection from './OverviewChartsSection.vue'
import OverviewFulfillmentMapCard from './OverviewFulfillmentMapCard.vue'
import OverviewRecentOrdersCard from './OverviewRecentOrdersCard.vue'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'

const range = shallowRef<OverviewRange>('30d')

const { data, isPending, error, refetch } = useQuery({
  queryKey: computed(() => overviewKeys.range(range.value)),
  queryFn: ({ signal }) => fetchOverview(range.value, signal),
})

const trendData = computed<OverviewTrendPoint[]>(() => data.value?.trend ?? [])
const categoryData = computed<OverviewCategoryItem[]>(() => data.value?.categoryDistribution ?? [])
const recentOrders = computed(() => data.value?.recentOrders ?? [])

const stats = computed<Stat[]>(() => {
  const kpis = data.value?.kpis
  if (!kpis) return []
  return [
    Stat.make(m.overview_revenue(), formatCurrencyCents(kpis.revenueCents, currentLocale.value))
      .key('revenue')
      .delta(kpis.revenueDeltaPct, m.overview_vs_previous())
      .tooltip(m.overview_revenue_tooltip())
      .icon(DollarSign)
      .color('primary')
      .chart(
        trendData.value.map((p) => ({ value: p.revenueCents, label: p.date })),
        'area',
      )
      .progress(kpis.revenueCents, 25_000_000, m.overview_monthly_goal())
      .to('/orders'),
    Stat.make(m.overview_orders(), kpis.orderCount)
      .key('orders')
      .badge(m.overview_orders_badge(), 'outline')
      .delta(kpis.ordersDeltaPct, m.overview_vs_previous())
      .tooltip(m.overview_orders_tooltip())
      .icon(ShoppingBag)
      .color('success')
      .chart(
        trendData.value.map((p) => ({ value: p.orders, label: p.date })),
        'bar',
      )
      .to('/orders'),
    Stat.make(m.overview_products(), kpis.activeProducts)
      .key('products')
      .icon(Package, 'start')
      .color('warning')
      .descriptionIcon(Activity)
      .description(
        m.overview_spark_products({
          count: Math.max(0, kpis.totalProducts - kpis.activeProducts),
        }),
      )
      .to('/products'),
    Stat.make(m.overview_users(), kpis.activeUsers)
      .key('users')
      .icon(Users, 'start')
      .color('primary')
      .descriptionIcon(CheckCircle2)
      .descriptionTone('success')
      .description(m.overview_spark_users({ total: kpis.totalUsers }))
      .to('/users'),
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
