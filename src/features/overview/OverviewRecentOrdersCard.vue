<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyTitle } from '@/components/ui/empty'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ORDER_STATUS_META, type OrderStatus } from '@/features/orders/resource'
import { formatCurrencyCents, formatUtcDateTime } from '@/lib/format'
import type { OverviewRecentOrder } from './api'

defineProps<{
  orders: readonly OverviewRecentOrder[]
  loading: boolean
}>()

const { t, locale } = useI18n()

function getOrderStatusVariant(status: string) {
  if (status in ORDER_STATUS_META) {
    return ORDER_STATUS_META[status as OrderStatus].variant
  }
  return 'outline' as const
}
</script>

<template>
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
      <Empty v-if="!loading && orders.length === 0" class="py-10">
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
          <TableRow v-for="order in orders" :key="order.id">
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
              {{ formatUtcDateTime(order.createdAt, locale) }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </CardContent>
  </Card>
</template>
