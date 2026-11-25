<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { VisArea, VisAxis, VisGroupedBar, VisLine, VisXYContainer } from '@unovis/vue'
import { DollarSign, Package, ShoppingBag, Users } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import PageHeader from '@/components/admin/PageHeader.vue'
import StatCard from '@/components/admin/StatCard.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartCrosshair,
  ChartTooltip,
  ChartTooltipContent,
  componentToString,
  type ChartConfig,
} from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ORDER_STATUS_META, type OrderStatus } from '@/features/orders/api'
import {
  fetchOverview,
  type OverviewCategoryItem,
  type OverviewRange,
  type OverviewTrendPoint,
} from '@/features/overview/api'
import { formatCurrencyCents, formatUtcDateTime } from '@/lib/format'

const { t } = useI18n()
const range = shallowRef<OverviewRange>('30d')

const { data, isPending } = useQuery({
  queryKey: computed(() => ['overview', range.value] as const),
  queryFn: ({ signal }) => fetchOverview(range.value, signal),
})

const trendData = computed<OverviewTrendPoint[]>(() => data.value?.trend ?? [])
const categoryData = computed<OverviewCategoryItem[]>(() => data.value?.categoryDistribution ?? [])
const recentOrders = computed(() => data.value?.recentOrders ?? [])

const trendConfig = {
  revenueYuan: {
    label: '营收 (元)',
    color: 'var(--chart-1)',
  },
} satisfies ChartConfig

const categoryConfig = {
  revenueYuan: {
    label: '销售额 (元)',
    color: 'var(--chart-2)',
  },
} satisfies ChartConfig

function getOrderStatusMeta(status: string) {
  if (status in ORDER_STATUS_META) {
    return ORDER_STATUS_META[status as OrderStatus]
  }
  return { label: status, variant: 'outline' as const }
}

function onRangeChange(val: unknown) {
  if (val === '7d' || val === '30d' || val === '90d') {
    range.value = val
  }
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

    <div v-if="isPending" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Skeleton v-for="i in 4" :key="i" class="h-32 w-full rounded-xl" />
    </div>

    <div v-else-if="data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        :title="t('overview.revenue')"
        :value="formatCurrencyCents(data.kpis.revenueCents)"
        :delta-pct="data.kpis.revenueDeltaPct"
        subtitle="较上周期"
        :icon="DollarSign"
      />
      <StatCard
        :title="t('overview.orders')"
        :value="String(data.kpis.orderCount)"
        :delta-pct="data.kpis.ordersDeltaPct"
        subtitle="已排除取消订单"
        :icon="ShoppingBag"
      />
      <StatCard
        :title="t('overview.products')"
        :value="String(data.kpis.activeProducts)"
        :subtitle="`共 ${data.kpis.totalProducts} 个 SPUs`"
        :icon="Package"
      />
      <StatCard
        :title="t('overview.users')"
        :value="String(data.kpis.activeUsers)"
        :subtitle="`累计注册 ${data.kpis.totalUsers} 人`"
        :icon="Users"
      />
    </div>

    <div class="grid gap-4 lg:grid-cols-7">
      <Card class="lg:col-span-4">
        <CardHeader>
          <CardTitle>{{ t('overview.trendTitle') }}</CardTitle>
          <CardDescription>{{ t('overview.trendDesc') }}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer :config="trendConfig" class="h-64 w-full">
            <VisXYContainer :data="trendData">
              <VisArea
                :x="(_d: OverviewTrendPoint, i: number) => i"
                :y="(d: OverviewTrendPoint) => d.revenueYuan"
                color="var(--chart-1)"
                :opacity="0.18"
              />
              <VisLine
                :x="(_d: OverviewTrendPoint, i: number) => i"
                :y="(d: OverviewTrendPoint) => d.revenueYuan"
                color="var(--chart-1)"
              />
              <VisAxis
                type="x"
                :tick-line="false"
                :domain-line="false"
                :grid-line="false"
                :tick-format="(i: number) => trendData[Math.round(i)]?.date ?? ''"
              />
              <VisAxis
                type="y"
                :tick-line="false"
                :domain-line="false"
                :grid-line="true"
                :tick-format="(v: number) => `¥${v}`"
              />
              <ChartTooltip />
              <ChartCrosshair
                :template="
                  componentToString(trendConfig, ChartTooltipContent, {
                    labelFormatter: (x) => trendData[Math.round(Number(x))]?.date ?? '',
                  })
                "
                color="var(--chart-1)"
              />
            </VisXYContainer>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card class="lg:col-span-3">
        <CardHeader>
          <CardTitle>{{ t('overview.categoryTitle') }}</CardTitle>
          <CardDescription>{{ t('overview.categoryDesc') }}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer :config="categoryConfig" class="h-64 w-full">
            <VisXYContainer :data="categoryData">
              <VisGroupedBar
                :x="(_d: OverviewCategoryItem, i: number) => i"
                :y="[(d: OverviewCategoryItem) => d.revenueYuan]"
                :color="[categoryConfig.revenueYuan.color]"
                :rounded-corners="4"
              />
              <VisAxis
                type="x"
                :tick-line="false"
                :domain-line="false"
                :grid-line="false"
                :tick-format="(i: number) => categoryData[Math.round(i)]?.category ?? ''"
              />
              <VisAxis type="y" :tick-line="false" :domain-line="false" :grid-line="true" />
              <ChartTooltip />
              <ChartCrosshair
                :template="
                  componentToString(categoryConfig, ChartTooltipContent, {
                    labelFormatter: (x) => categoryData[Math.round(Number(x))]?.category ?? '',
                  })
                "
                :color="[categoryConfig.revenueYuan.color]"
              />
            </VisXYContainer>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>

    <Card>
      <CardHeader class="flex flex-row items-center justify-between">
        <div class="flex flex-col gap-1">
          <CardTitle>{{ t('overview.recentOrders') }}</CardTitle>
          <CardDescription>点击订单编号可直接进入详情与履约流转页</CardDescription>
        </div>
        <Button variant="outline" size="sm" as-child>
          <RouterLink to="/orders">全部订单</RouterLink>
        </Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>订单编号</TableHead>
              <TableHead>客户</TableHead>
              <TableHead>状态</TableHead>
              <TableHead class="text-right">金额</TableHead>
              <TableHead class="text-right">下单时间</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="order in recentOrders" :key="order.id">
              <TableCell class="font-medium">
                <RouterLink :to="`/orders/${order.id}`" class="hover:underline">
                  {{ order.orderNo }}
                </RouterLink>
              </TableCell>
              <TableCell>{{ order.customerName }}</TableCell>
              <TableCell>
                <Badge :variant="getOrderStatusMeta(order.status).variant">
                  {{ getOrderStatusMeta(order.status).label }}
                </Badge>
              </TableCell>
              <TableCell class="text-right tabular-nums">
                {{ formatCurrencyCents(order.totalCents) }}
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
