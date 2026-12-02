<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ChartConfig } from '@/components/ui/chart'
import { ChartWidget, type ChartCurveMode, type WidgetFilterField, type WidgetFilterValues } from '@/components/widget'
import { formatCurrencyCents } from '@/lib/format'
import type { OverviewCategoryItem, OverviewTrendPoint } from './api'

const {
  trendData,
  categoryData,
  totalRevenueCents,
  loading,
  error = null,
  onRefresh,
} = defineProps<{
  trendData: readonly OverviewTrendPoint[]
  categoryData: readonly OverviewCategoryItem[]
  totalRevenueCents: number
  loading: boolean
  error?: string | Error | null
  onRefresh: () => Promise<void> | void
}>()

const emit = defineEmits<{
  retry: []
}>()

const { t, locale } = useI18n()

const trendChartType = shallowRef<'area' | 'line' | 'bar' | 'stacked-bar'>('area')
const categoryChartType = shallowRef<'horizontal-bar' | 'bar' | 'donut' | 'pie'>('horizontal-bar')
const trendFilterValues = shallowRef<WidgetFilterValues>({
  curveType: 'monotone',
  showAvg: true,
})

const trendConfig = computed<ChartConfig>(() => ({
  revenueCents: {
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
  if (!trendFilterValues.value.showAvg || trendData.length === 0) return undefined
  const total = trendData.reduce((acc, p) => acc + p.revenueCents, 0)
  return {
    value: Math.round(total / trendData.length),
    label: t('overview.avgReference'),
  }
})

const categoryConfig = computed<ChartConfig>(() => ({
  revenueCents: {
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
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-7">
    <ChartWidget
      class="lg:col-span-4"
      :type="trendChartType"
      :title="t('overview.trendTitle')"
      :description="t('overview.trendDesc')"
      :data="trendData"
      :config="trendConfig"
      label-key="date"
      value-key="revenueCents"
      :curve-type="String(trendFilterValues.curveType || 'monotone') as ChartCurveMode"
      :reference-line="avgRevenueLine"
      :y-tick-format="(v) => formatCurrencyCents(Number(v), locale, { maximumFractionDigits: 0 })"
      :filters="trendChartTypeOptions"
      :filter="trendChartType"
      :filter-fields="trendFilterFields"
      :filter-values="trendFilterValues"
      :exportable="true"
      export-filename="revenue-trend"
      :on-refresh="onRefresh"
      :loading="loading"
      :error="error"
      @retry="emit('retry')"
      @update:filter="onTrendTypeChange"
      @update:filter-values="(next) => (trendFilterValues = next)"
    />

    <ChartWidget
      class="lg:col-span-3"
      :type="categoryChartType"
      :title="t('overview.categoryTitle')"
      :description="t('overview.categoryDesc')"
      :data="categoryData"
      :config="categoryConfig"
      label-key="category"
      value-key="revenueCents"
      :central-label="formatCurrencyCents(totalRevenueCents, locale)"
      :y-tick-format="(v) => formatCurrencyCents(Number(v), locale, { maximumFractionDigits: 0 })"
      :filters="categoryFilters"
      :filter="categoryChartType"
      :exportable="true"
      export-filename="category-revenue"
      :on-refresh="onRefresh"
      :loading="loading"
      :error="error"
      @retry="emit('retry')"
      @update:filter="onCategoryChartFilterChange"
    />
  </div>
</template>
