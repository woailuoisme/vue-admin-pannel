<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import type { ColumnDef } from '@tanstack/vue-table'
import { Ban, ExternalLink, Eye, Plus, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, defineAction, useActionRunner } from '@/components/action'
import PageHeader from '@/components/PageHeader.vue'
import {
  actionsColumn,
  DataTableRoot,
  dateTimeColumn,
  moneyColumn,
  selectionColumn,
  textColumn,
  useBulkActions,
  useResourceTable,
  type AdminTableFeatures,
  type CsvColumnDef,
  type StatusDotTone,
  type TableBulkAction,
  type TableFilterConfig,
  type TableGroupingOption,
  type TableTabConfig,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { useResourceMutations } from '@/composables/useResourceMutations'
import OrderCreateDialog from '@/features/orders/OrderCreateDialog.vue'
import OrderPreviewSheet from '@/features/orders/OrderPreviewSheet.vue'
import {
  ORDER_STATUS_META,
  ordersApi,
  type CreateOrderPayload,
  type OrderListItem,
  type OrderStatus,
  type PatchOrderPayload,
} from '@/features/orders/api'
import { productsApi } from '@/features/products/api'
import { usersApi } from '@/features/users/api'
import { centsToDecimalString } from '@/lib/format'

const { t } = useI18n()

const ORDER_STATUS_DOT: Record<OrderStatus, StatusDotTone> = {
  pending: 'warning',
  paid: 'info',
  shipped: 'info',
  completed: 'success',
  cancelled: 'danger',
}

const createOpen = shallowRef(false)
const previewOrderId = shallowRef<string | null>(null)
const previewOpen = computed({
  get: () => Boolean(previewOrderId.value),
  set: (val: boolean) => {
    if (!val) previewOrderId.value = null
  },
})

const usersQuery = useQuery({
  queryKey: ['users', 'options'] as const,
  queryFn: ({ signal }) =>
    usersApi.list({ page: 1, pageSize: 100, filter: { status: 'active' } }, signal),
})
const productsQuery = useQuery({
  queryKey: ['products', 'options'] as const,
  queryFn: ({ signal }) =>
    productsApi.list({ page: 1, pageSize: 100, filter: { status: 'active' } }, signal),
})

const { createMutation, patchMutation, deleteMutation } = useResourceMutations<
  OrderListItem,
  CreateOrderPayload,
  PatchOrderPayload
>({
  resource: 'orders',
  extraInvalidateKeys: [['overview']],
  createFn: ordersApi.create,
  patchFn: ordersApi.patch,
  deleteFn: ordersApi.remove,
  messages: () => ({
    created: t('orders.messages.created'),
    updated: t('orders.messages.updated'),
    deleted: t('orders.messages.deleted'),
  }),
})

// eslint-disable-next-line typescript/no-explicit-any
const columns = computed<ColumnDef<AdminTableFeatures, OrderListItem, any>[]>(() => [
  selectionColumn<OrderListItem>(
    () => t('table.selectAll'),
    () => t('table.selectRow'),
  ),
  textColumn<OrderListItem, string>({
    accessorKey: 'orderNo',
    header: () => t('orders.columns.orderNo'),
    sortable: true,
    mono: true,
    copyable: 'hover',
    to: (row) => `/orders/${row.id}`,
  }),
  textColumn<OrderListItem, string>({
    accessorKey: 'customerName',
    header: () => t('orders.columns.customerName'),
    minSize: 180,
    leading: {
      circular: true,
      fallback: (val) =>
        String(val ?? '')
          .slice(0, 1)
          .toUpperCase(),
    },
    description: (row) => row.customerEmail,
  }),
  textColumn<OrderListItem, number>({
    accessorKey: 'itemCount',
    header: () => t('orders.columns.itemCount'),
    numeric: true,
    align: 'end',
    format: (val) => t('orders.itemUnit', { count: Number(val ?? 0) }),
    summarizers: [
      {
        id: 'itemsSum',
        type: 'sum',
        accessor: (row) => row.itemCount,
      },
    ],
  }),
  moneyColumn<OrderListItem, number>({
    accessorKey: 'totalCents',
    header: () => t('orders.columns.totalCents'),
    headerTooltip: () => t('orders.totalTooltip'),
    sortable: true,
    summary: ['sum', 'average'],
  }),
  textColumn<OrderListItem, OrderStatus>({
    accessorKey: 'status',
    header: () => t('orders.columns.status'),
    statusDot: (val) => ORDER_STATUS_DOT[val],
    badge: {
      variant: (val) => ORDER_STATUS_META[val].variant,
      label: (val) => t(`orders.status.${val}`),
    },
  }),
  dateTimeColumn<OrderListItem, string>({
    accessorKey: 'createdAt',
    header: () => t('orders.columns.createdAt'),
    sortable: true,
    since: true,
  }),
  actionsColumn<OrderListItem>({
    header: () => t('orders.columns.actions'),
    actions: [
      {
        key: 'preview',
        label: () => t('orders.previewAction'),
        icon: Eye,
        onClick: (item) => {
          previewOrderId.value = item.id
        },
      },
      {
        key: 'detail',
        label: () => t('actions.view'),
        icon: ExternalLink,
        grouped: true,
        to: (item) => `/orders/${item.id}`,
      },
      {
        key: 'delete',
        label: () => t('actions.delete'),
        icon: Trash2,
        grouped: true,
        variant: 'destructive',
        onClick: (item) => actionRunner.trigger(deleteAction, item),
      },
    ],
  }),
])

const list = useResourceTable({
  resource: 'orders',
  columns,
  fetcher: ordersApi.list,
  initialSort: [{ id: 'createdAt', desc: true }],
  defaultColumnOrder: ['orderNo', 'customerName', 'itemCount', 'totalCents', 'status', 'createdAt'],
})

const actionRunner = useActionRunner<OrderListItem>()

const deleteAction = defineAction<OrderListItem>({
  key: 'delete',
  label: () => t('actions.delete'),
  icon: Trash2,
  variant: 'destructive',
  requiresConfirmation: true,
  confirmTitle: () => t('orders.deleteTitle'),
  confirmDescription: (item) => t('orders.deleteDesc', { orderNo: item.orderNo }),
  handler: async (item) => {
    await deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulk = useBulkActions({
  resource: 'orders',
  extraInvalidateKeys: [['overview']],
  onCompleted: () => list.clearSelection(),
})

function buildDateWindowFilter(daysAgo: number): string {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return `>=${date.toISOString()}`
}

const tabs = computed<TableTabConfig[]>(() => [
  { key: 'all', label: t('orders.tabs.all') },
  { key: 'pending', label: t('orders.tabs.pending'), filterKey: 'status', value: 'pending' },
  { key: 'paid', label: t('orders.tabs.paid'), filterKey: 'status', value: 'paid' },
  { key: 'shipped', label: t('orders.tabs.shipped'), filterKey: 'status', value: 'shipped' },
  { key: 'completed', label: t('orders.tabs.completed'), filterKey: 'status', value: 'completed' },
  { key: 'cancelled', label: t('orders.tabs.cancelled'), filterKey: 'status', value: 'cancelled' },
])

const filters = computed<TableFilterConfig[]>(() => [
  {
    kind: 'select',
    key: 'status',
    label: t('orders.facets.status'),
    options: [
      { label: t('orders.status.pending'), value: 'pending' },
      { label: t('orders.status.paid'), value: 'paid' },
      { label: t('orders.status.shipped'), value: 'shipped' },
      { label: t('orders.status.completed'), value: 'completed' },
      { label: t('orders.status.cancelled'), value: 'cancelled' },
    ],
  },
  {
    kind: 'select',
    key: 'createdAt',
    label: t('orders.facets.createdAt'),
    multiple: false,
    options: [
      { label: t('orders.facets.last7d'), value: buildDateWindowFilter(7) },
      { label: t('orders.facets.last30d'), value: buildDateWindowFilter(30) },
      { label: t('orders.facets.last90d'), value: buildDateWindowFilter(90) },
    ],
  },
  {
    kind: 'query-builder',
    key: 'advanced',
    label: t('table.queryBuilder.label'),
    constraints: [
      { field: 'orderNo', label: t('orders.columns.orderNo'), type: 'text' },
      { field: 'customerName', label: t('orders.columns.customerName'), type: 'text' },
      { field: 'totalCents', label: t('orders.columns.totalCents'), type: 'number' },
      { field: 'itemCount', label: t('orders.columns.itemCount'), type: 'number' },
    ],
  },
])

const groupingOptions = computed<TableGroupingOption[]>(() => [
  { columnId: 'status', label: t('orders.columns.status') },
  { columnId: 'customerName', label: t('orders.columns.customerName') },
])

const bulkActions = computed<TableBulkAction[]>(() => [
  {
    key: 'cancel',
    label: t('orders.bulk.cancel'),
    icon: Ban,
    requireConfirm: true,
    handler: async (ids) => {
      await bulk.runBatch('cancel', ids, (id) =>
        ordersApi.patch({ id, data: { status: 'cancelled' } }),
      )
    },
  },
  {
    key: 'delete',
    label: t('orders.bulk.delete'),
    icon: Trash2,
    variant: 'destructive',
    requireConfirm: true,
    handler: async (ids) => {
      await bulk.runBatch('delete', ids, (id) => ordersApi.remove(id))
    },
  },
])

const exportColumns = computed<CsvColumnDef<OrderListItem>[]>(() => [
  { key: 'orderNo', header: t('orders.columns.orderNo'), accessor: (row) => row.orderNo },
  {
    key: 'customerName',
    header: t('orders.columns.customerName'),
    accessor: (row) => `${row.customerName} (${row.customerEmail})`,
  },
  { key: 'itemCount', header: t('orders.columns.itemCount'), accessor: (row) => row.itemCount },
  {
    key: 'totalYuan',
    header: t('orders.columns.totalCents'),
    accessor: (row) => centsToDecimalString(row.totalCents),
  },
  {
    key: 'status',
    header: t('orders.columns.status'),
    accessor: (row) => t(`orders.status.${row.status}`),
  },
  {
    key: 'createdAt',
    header: t('orders.columns.createdAt'),
    accessor: (row) => row.createdAt,
  },
])

async function handleCreateOrder(payload: CreateOrderPayload) {
  await createMutation.mutateAsync(payload)
}

async function handleTransition(id: string, status: OrderStatus) {
  await patchMutation.mutateAsync({ id, data: { status } })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="t('orders.title')" :description="t('orders.description')">
      <template #actions>
        <Button @click="createOpen = true">
          <Plus data-icon="inline-start" />
          {{ t('orders.createBtn') }}
        </Button>
      </template>
    </PageHeader>

    <DataTableRoot
      :list="list"
      :tabs="tabs"
      :filters="filters"
      filters-layout="modal"
      :grouping-options="groupingOptions"
      :bulk-actions="bulkActions"
      :bulk-pending="bulk.isRunning.value"
      :export-columns="exportColumns"
      export-filename="orders"
      :record-url="(row) => `/orders/${row.id}`"
      :search-placeholder="t('orders.searchPlaceholder')"
    />

    <OrderCreateDialog
      v-model:open="createOpen"
      :users="usersQuery.data.value?.items ?? []"
      :products="productsQuery.data.value?.items ?? []"
      :on-submit-payload="handleCreateOrder"
    />

    <OrderPreviewSheet
      v-model:open="previewOpen"
      :order-id="previewOrderId"
      :updating="patchMutation.isPending.value"
      :on-transition="handleTransition"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
