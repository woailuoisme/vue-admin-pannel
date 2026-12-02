<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import {
  DataTableRoot,
  DateTimeColumn,
  MoneyColumn,
  StatusColumn,
  TextColumn,
  useResourceTable,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { WidgetCard } from '@/components/widget'
import { ORDER_STATUS_CATALOG } from '@/features/orders/status'
import type { OverviewRecentOrder } from './api'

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

const { t } = useI18n()

const orderColumns = [
  TextColumn.make<OverviewRecentOrder>('orderNo')
    .label(() => t('orders.columns.orderNo'))
    .mono()
    .to((row) => `/orders/${row.id}`),
  TextColumn.make<OverviewRecentOrder>('customerName').label(() => t('orders.columns.customerName')),
  StatusColumn.make<OverviewRecentOrder>('status')
    .label(() => t('orders.columns.status'))
    .options(ORDER_STATUS_CATALOG.toColumnOptions()),
  MoneyColumn.make<OverviewRecentOrder>('totalCents').label(() => t('orders.columns.totalCents')),
  DateTimeColumn.make<OverviewRecentOrder>('createdAt')
    .label(() => t('orders.columns.createdAt'))
    .align('end'),
]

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
    :title="t('overview.recentOrders')"
    :description="t('overview.recentOrdersDesc')"
    :loading="loading && orders.length === 0"
    :error="error"
    :empty="!loading && !error && orders.length === 0"
    :empty-title="t('overview.emptyRecent')"
    @retry="emit('retry')"
  >
    <template #actions>
      <Button variant="outline" size="sm" as-child>
        <RouterLink to="/orders">{{ t('overview.viewAllOrders') }}</RouterLink>
      </Button>
    </template>

    <DataTableRoot :list="recentOrdersList" embedded />
  </WidgetCard>
</template>
