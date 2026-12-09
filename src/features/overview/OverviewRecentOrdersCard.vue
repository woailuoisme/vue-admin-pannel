<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { DataTableRoot, defineColumns, useResourceTable } from '@/components/table'
import { Button } from '@/components/ui/button'
import { WidgetCard } from '@/components/widget'
import { ORDER_STATUS_CATALOG } from '@/features/orders/status'
import type { OverviewRecentOrder } from './api'
import { m } from '@/paraglide/messages'

const {
  orders,
  loading,
  error = null,
} = defineProps<{
  orders: readonly OverviewRecentOrder[]
  loading: boolean
  error?: string | Error | null
}>()

const emit = defineEmits<{
  retry: []
}>()

const orderColumns = defineColumns<OverviewRecentOrder>((col) => [
  col.text('orderNo', {
    label: () => m.orders_columns_order_no(),
    mono: true,
    to: (row) => `/orders/${row.id}`,
  }),
  col.text('customerName', { label: () => m.orders_columns_customer_name() }),
  col.status('status', {
    label: () => m.orders_columns_status(),
    options: ORDER_STATUS_CATALOG.toColumnOptions(),
  }),
  col.money('totalCents', { label: () => m.orders_columns_total_cents() }),
  col.dateTime('createdAt', {
    label: () => m.orders_columns_created_at(),
    align: 'end',
  }),
])

const recentOrdersList = useResourceTable<OverviewRecentOrder>({
  resource: 'overview-recent-orders',
  data: computed(() => orders),
  columns: orderColumns,
  syncUrl: false,
  enableRowSelection: false,
  initialPageSize: 50,
  defaultDensity: 'compact',
})
</script>

<template>
  <WidgetCard
    :title="m.overview_recent_orders()"
    :description="m.overview_recent_orders_desc()"
    :loading="loading && orders.length === 0"
    :error="error"
    :empty="!loading && !error && orders.length === 0"
    :empty-title="m.overview_empty_recent()"
    @retry="emit('retry')"
  >
    <template #actions>
      <Button variant="outline" size="sm" as-child>
        <RouterLink to="/orders">{{ m.overview_view_all_orders() }}</RouterLink>
      </Button>
    </template>

    <DataTableRoot :list="recentOrdersList" embedded />
  </WidgetCard>
</template>
