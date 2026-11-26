<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { Activity, CheckCircle2, DollarSign, Package, ShoppingBag, Users } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import PageHeader from '@/components/PageHeader.vue'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { StatsOverviewWidget, type StatItemConfig } from '@/components/widget'
import { formatCurrencyCents } from '@/lib/format'
import {
  fetchOverview,
  type OverviewCategoryItem,
  type OverviewRange,
  type OverviewTrendPoint,
} from './api'
import OverviewChartsSection from './OverviewChartsSection.vue'
import OverviewFulfillmentMapCard from './OverviewFulfillmentMapCard.vue'
import OverviewRecentOrdersCard from './OverviewRecentOrdersCard.vue'

const { t, locale } = useI18n()
const range = shallowRef<OverviewRange>('30d')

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

function onRangeChange(val: unknown) {
  if (val === '7d' || val === '30d' || val === '90d') {
    range.value = val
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

    <OverviewChartsSection
      :trend-data="trendData"
      :category-data="categoryData"
      :total-revenue-cents="data?.kpis.revenueCents ?? 0"
      :loading="isPending"
      :on-refresh="handleOverviewRefresh"
    />

    <OverviewFulfillmentMapCard />

    <OverviewRecentOrdersCard :orders="recentOrders" :loading="isPending" />
  </div>
</template>
