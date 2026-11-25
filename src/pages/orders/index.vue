<script setup lang="ts">
import { computed, h, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { Eye, Plus, Trash2 } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import ConfirmDeleteDialog from '@/components/admin/ConfirmDeleteDialog.vue'
import DataTable from '@/components/admin/DataTable.vue'
import DataTableToolbar, { type FacetFilterConfig } from '@/components/admin/DataTableToolbar.vue'
import PageHeader from '@/components/admin/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useResourceList, type AdminTableFeatures } from '@/composables/useResourceList'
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
import { formatCurrencyCents, formatUtcDateTime } from '@/lib/format'

const createOpen = shallowRef(false)
const previewOrderId = shallowRef<string | null>(null)
const previewOpen = computed({
  get: () => Boolean(previewOrderId.value),
  set: (val: boolean) => {
    if (!val) previewOrderId.value = null
  },
})

const deleteTarget = shallowRef<OrderListItem | null>(null)
const deleteDialogOpen = computed({
  get: () => Boolean(deleteTarget.value),
  set: (val: boolean) => {
    if (!val) deleteTarget.value = null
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
  createFn: ordersApi.create,
  patchFn: ordersApi.patch,
  deleteFn: ordersApi.remove,
  messages: {
    created: '订单已创建',
    updated: '订单状态已更新',
    deleted: '订单已删除',
  },
})

const columnHelper = createColumnHelper<AdminTableFeatures, OrderListItem>()

const columns = [
  columnHelper.accessor('orderNo', {
    header: '订单号',
    cell: ({ row }) =>
      h(
        RouterLink,
        {
          to: `/orders/${row.original.id}`,
          class: 'font-mono font-medium hover:underline',
        },
        () => row.original.orderNo,
      ),
  }),
  columnHelper.accessor('customerName', {
    header: '客户',
    enableSorting: false,
    cell: ({ row }) =>
      h('div', { class: 'flex flex-col gap-0.5' }, [
        h('span', { class: 'font-medium' }, row.original.customerName),
        h('span', { class: 'text-xs text-muted-foreground' }, row.original.customerEmail),
      ]),
  }),
  columnHelper.accessor('itemCount', {
    header: '件数',
    enableSorting: false,
    cell: ({ row }) => h('span', { class: 'tabular-nums' }, `${row.original.itemCount} 件`),
  }),
  columnHelper.accessor('totalCents', {
    header: '订单金额',
    cell: ({ row }) =>
      h(
        'span',
        { class: 'font-medium tabular-nums' },
        formatCurrencyCents(row.original.totalCents),
      ),
  }),
  columnHelper.accessor('status', {
    header: '状态',
    enableSorting: false,
    cell: ({ row }) => {
      const meta = ORDER_STATUS_META[row.original.status]
      return h(Badge, { variant: meta.variant }, () => meta.label)
    },
  }),
  columnHelper.accessor('createdAt', {
    header: '下单时间',
    cell: ({ row }) =>
      h('span', { class: 'text-muted-foreground' }, formatUtcDateTime(row.original.createdAt)),
  }),
  columnHelper.display({
    id: 'actions',
    header: '操作',
    enableHiding: false,
    cell: ({ row }) =>
      h('div', { class: 'flex items-center gap-1' }, [
        h(
          Button,
          {
            variant: 'ghost',
            size: 'icon-sm',
            'aria-label': '快速预览',
            onClick: () => {
              previewOrderId.value = row.original.id
            },
          },
          () => h(Eye),
        ),
        h(
          Button,
          {
            variant: 'ghost',
            size: 'icon-sm',
            'aria-label': '删除订单',
            onClick: () => {
              deleteTarget.value = row.original
            },
          },
          () => h(Trash2),
        ),
      ]),
  }),
]

const {
  table,
  query,
  total,
  page,
  pageSize,
  search,
  filters,
  setSearch,
  setFilter,
  resetFilters,
  setPage,
  setPageSize,
} = useResourceList({
  resource: 'orders',
  columns,
  fetcher: ordersApi.list,
  initialSort: [{ id: 'createdAt', desc: true }],
})

function buildDateWindowFilter(daysAgo: number): string {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return `>=${date.toISOString()}`
}

const facets: FacetFilterConfig[] = [
  {
    key: 'status',
    label: '订单状态',
    options: [
      { label: '待支付', value: 'pending' },
      { label: '已支付', value: 'paid' },
      { label: '已发货', value: 'shipped' },
      { label: '已完成', value: 'completed' },
      { label: '已取消', value: 'cancelled' },
    ],
  },
  {
    key: 'createdAt',
    label: '下单时间',
    options: [
      { label: '近 7 天', value: buildDateWindowFilter(7) },
      { label: '近 30 天', value: buildDateWindowFilter(30) },
      { label: '近 90 天', value: buildDateWindowFilter(90) },
    ],
  },
]

async function handleCreateOrder(payload: CreateOrderPayload) {
  await createMutation.mutateAsync(payload)
}

async function handleTransition(id: string, status: OrderStatus) {
  await patchMutation.mutateAsync({ id, data: { status } })
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  try {
    await deleteMutation.mutateAsync(deleteTarget.value.id)
    deleteTarget.value = null
  } catch {
    deleteTarget.value = null
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="订单管理"
      description="支持雪花字符串 ID 传输、快速侧边预览与独立深链详情页状态流转"
    >
      <template #actions>
        <Button @click="createOpen = true">
          <Plus data-icon="inline-start" />
          创建订单
        </Button>
      </template>
    </PageHeader>

    <DataTableToolbar
      :table="table"
      :search="search"
      search-placeholder="搜索订单号、客户姓名、地址..."
      :facets="facets"
      :filters="filters"
      @update:search="setSearch"
      @update:filter="setFilter"
      @reset="resetFilters"
    />

    <DataTable
      :table="table"
      :loading="query.isPending.value"
      :fetching="query.isFetching.value"
      :total="total"
      :page="page"
      :page-size="pageSize"
      @update:page="setPage"
      @update:page-size="setPageSize"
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

    <ConfirmDeleteDialog
      v-model:open="deleteDialogOpen"
      title="删除订单"
      :description="`确定删除订单「${deleteTarget?.orderNo ?? ''}」吗？仅待支付或已取消订单支持删除 (409 冲突保护)。`"
      :pending="deleteMutation.isPending.value"
      @confirm="confirmDelete"
    />
  </div>
</template>
