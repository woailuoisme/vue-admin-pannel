<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { ChartConfig } from '@/components/ui/chart'
import { ChartWidget, type ChartCurveMode, type WidgetFilterField, type WidgetFilterValues } from '@/components/widget'
import { formatCurrencyCents } from '@/lib/format'
import { createEnumSetter } from '@/lib/reactive'
import type { OverviewCategoryItem, OverviewTrendPoint } from './api'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'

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

const trendChartType = shallowRef<'area' | 'line' | 'bar' | 'stacked-bar'>('area')
const categoryChartType = shallowRef<'horizontal-bar' | 'bar' | 'donut' | 'pie'>('horizontal-bar')
const trendFilterValues = shallowRef<WidgetFilterValues>({
  curveType: 'monotone',
  showAvg: true,
})

const trendConfig = computed<ChartConfig>(() => ({
  revenueCents: {
    label: m.overview_revenue_label(),
    color: 'var(--chart-1)',
  },
}))

const trendChartTypeOptions = computed(() => [
  { label: m.overview_chart_area(), value: 'area' },
  { label: m.overview_chart_line(), value: 'line' },
  { label: m.overview_chart_bar(), value: 'bar' },
  { label: m.overview_chart_stacked_bar(), value: 'stacked-bar' },
])

const trendFilterFields = computed<WidgetFilterField[]>(() => [
  {
    key: 'curveType',
    kind: 'toggle-group',
    label: m.overview_curve_mode(),
    defaultValue: 'monotone',
    options: [
      { label: m.overview_curve_monotone(), value: 'monotone' },
      { label: m.overview_curve_linear(), value: 'linear' },
      { label: m.overview_curve_step(), value: 'step' },
    ],
  },
  {
    key: 'showAvg',
    kind: 'switch',
    label: m.overview_show_average_line(),
    defaultValue: true,
  },
])

const avgRevenueLine = computed(() => {
  if (!trendFilterValues.value.showAvg || trendData.length === 0) return undefined
  const total = trendData.reduce((acc, p) => acc + p.revenueCents, 0)
  return {
    value: Math.round(total / trendData.length),
    label: m.overview_avg_reference(),
  }
})

const categoryConfig = computed<ChartConfig>(() => ({
  revenueCents: {
    label: m.overview_revenue_label(),
    color: 'var(--chart-2)',
  },
}))

const categoryFilters = computed(() => [
  { label: m.overview_chart_horizontal_bar(), value: 'horizontal-bar' },
  { label: m.overview_chart_bar(), value: 'bar' },
  { label: m.overview_chart_donut(), value: 'donut' },
  { label: m.overview_chart_pie(), value: 'pie' },
])

const onTrendTypeChange = createEnumSetter(['area', 'line', 'bar', 'stacked-bar'], (next) => {
  trendChartType.value = next
})

const onCategoryChartFilterChange = createEnumSetter(['horizontal-bar', 'bar', 'donut', 'pie'], (next) => {
  categoryChartType.value = next
})
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-7">
    <ChartWidget
      class="lg:col-span-4"
      :type="trendChartType"
      :title="m.overview_trend_title()"
      :description="m.overview_trend_desc()"
      :data="trendData"
      :config="trendConfig"
      label-key="date"
      value-key="revenueCents"
      :curve-type="String(trendFilterValues.curveType || 'monotone') as ChartCurveMode"
      :reference-line="avgRevenueLine"
      :y-tick-format="(v) => formatCurrencyCents(Number(v), currentLocale, { maximumFractionDigits: 0 })"
      :filters="trendChartTypeOptions"
      :filter="trendChartType"
      :filter-fields="trendFilterFields"
      :filter-values="trendFilterValues"
      :exportable="true"
      export-filename="revenue-trend"
      :on-refresh="onRefresh"
      :loading="loading"
      :error="error"
      @retry="onRefresh()"
      @update:filter="onTrendTypeChange"
      @update:filter-values="(next) => (trendFilterValues = next)"
    />

    <ChartWidget
      class="lg:col-span-3"
      :type="categoryChartType"
      :title="m.overview_category_title()"
      :description="m.overview_category_desc()"
      :data="categoryData"
      :config="categoryConfig"
      label-key="category"
      value-key="revenueCents"
      :central-label="formatCurrencyCents(totalRevenueCents, currentLocale)"
      :y-tick-format="(v) => formatCurrencyCents(Number(v), currentLocale, { maximumFractionDigits: 0 })"
      :filters="categoryFilters"
      :filter="categoryChartType"
      :exportable="true"
      export-filename="category-revenue"
      :on-refresh="onRefresh"
      :loading="loading"
      :error="error"
      @retry="onRefresh()"
      @update:filter="onCategoryChartFilterChange"
    />
  </div>
</template>
