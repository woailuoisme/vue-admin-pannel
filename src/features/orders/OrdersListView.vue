<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Ban, ExternalLink, Eye, Plus, Trash2 } from '@lucide/vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { ActionModalHost, createBulkDeleteAction, defineAction } from '@/components/action'
import { FormOverlay } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { RecordPreviewSheet, useRecordPreview } from '@/components/overlay'
import {
  DataTableRoot,
  defineColumns,
  numberConstraint,
  queryBuilderFilter,
  selectFilter,
  tabsFromCatalog,
  textConstraint,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { useCrudResource } from '@/composables/useCrudResource'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { overviewKeys } from '@/features/overview/api'
import { productsQueries } from '@/features/products/api'
import { usersQueries } from '@/features/users/api'
import { startOfUtcDaysAgoIso } from '@/lib/date'
import {
  createOrder,
  deleteOrder,
  fetchOrders,
  ordersKeys,
  ordersQueries,
  patchOrder,
  type CreateOrderPayload,
  type OrderDetail,
  type OrderListItem,
  type PatchOrderPayload,
} from './api'
import OrderCreateForm from './OrderCreateForm.vue'
import OrderDetailBody from './OrderDetailBody.vue'
import { toCreateOrderPayload, toOrderCreateFormValues, type OrderCreateFormValues } from './schemas'
import { ORDER_STATUS_CATALOG, type OrderStatus } from './status'
import { useOrderTransition } from './useOrderTransition'
import { m } from '@/paraglide/messages'

const queryClient = useQueryClient()

const createModalActive = shallowRef(false)
const usersOptionsQuery = useQuery(usersQueries.select({ filter: { status: 'active' }, enabled: createModalActive }))
const productsOptionsQuery = useQuery(
  productsQueries.select({ filter: { status: 'active' }, enabled: createModalActive }),
)
const activeUsers = computed(() => usersOptionsQuery.data.value ?? [])
const activeProducts = computed(() => productsOptionsQuery.data.value ?? [])

const {
  can,
  canCreate,
  formOpen,
  openCreate,
  formDefaultValues,
  handleFormSubmit,
  formOverlayProps,
  bulkProps,
  mutations,
  actionRunner,
  triggerDelete,
  list,
  emptyState,
} = useCrudResource<
  OrderListItem,
  OrderCreateFormValues,
  CreateOrderPayload,
  PatchOrderPayload,
  OrderDetail,
  Pick<OrderListItem, 'id' | 'orderNo'>
>({
  resource: 'orders',
  keys: ordersKeys,
  fetcher: fetchOrders,
  createButtonLabel: () => m.orders_create_btn(),
  mutations: {
    createFn: createOrder,
    updateFn: patchOrder,
    deleteFn: deleteOrder,
    extraInvalidateKeys: [overviewKeys.all],
    messages: () => ({
      created: m.orders_messages_created(),
      updated: m.orders_messages_updated(),
      deleted: m.orders_messages_deleted(),
    }),
  },
  delete: {
    confirmTitle: () => m.orders_delete_title(),
    confirmDescription: (item) => m.orders_delete_desc({ orderNo: item.orderNo }),
    onAfterDelete: (item): void => {
      if (preview.recordId.value === item.id) {
        preview.closePreview()
      }
    },
  },
  bulkActions: ({ runBatch }) => [
    defineAction<readonly string[]>({
      key: 'cancel',
      label: () => m.orders_bulk_cancel(),
      icon: Ban,
      requiresConfirmation: true,
      handler: async (ids) => {
        await runBatch('cancel', ids, (id) => patchOrder(id, { status: 'cancelled' }))
      },
    }),
    createBulkDeleteAction({
      label: () => m.orders_bulk_delete(),
      onDeleteIds: (ids) => runBatch('delete', ids, deleteOrder),
    }),
  ],
  table: {
    initialSort: [{ id: 'createdAt', desc: true }],
    defaultColumnOrder: ['orderNo', 'customerName', 'itemCount', 'totalCents', 'status', 'createdAt'],
    columns: ({ can: canDo, triggerDelete: onDelete, hasBulkActions }) =>
      defineColumns<OrderListItem>((col) => [
        ...(hasBulkActions ? [col.selection()] : []),
        col.text('orderNo', {
          label: () => m.orders_columns_order_no(),
          sortable: true,
          mono: true,
          copyable: 'hover',
          to: (row) => `/orders/${row.id}`,
        }),
        col.text('customerName', {
          label: () => m.orders_columns_customer_name(),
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
        col.number('itemCount', {
          label: () => m.orders_columns_item_count(),
          format: (val) => m.orders_item_unit({ count: val }),
          summary: ['sum'],
        }),
        col.money('totalCents', {
          label: () => m.orders_columns_total_cents(),
          headerTooltip: () => m.orders_total_tooltip(),
          sortable: true,
          summary: ['sum', 'average'],
        }),
        col.status('status', {
          label: () => m.orders_columns_status(),
          options: ORDER_STATUS_CATALOG.toColumnOptions(),
        }),
        col.dateTime('createdAt', {
          label: () => m.orders_columns_created_at(),
          sortable: true,
          since: true,
        }),
        col.actions({
          label: () => m.orders_columns_actions(),
          actions: [
            defineAction<OrderListItem>({
              key: 'preview',
              label: () => m.orders_preview_action(),
              icon: Eye,
              handler: (item) => preview.openPreview(item.id),
            }),
            defineAction<OrderListItem>({
              key: 'detail',
              label: () => m.actions_view(),
              icon: ExternalLink,
              grouped: true,
              to: (item) => `/orders/${item.id}`,
            }),
            defineAction<OrderListItem>({
              key: 'delete',
              label: () => m.actions_delete(),
              icon: Trash2,
              grouped: true,
              variant: 'destructive',
              visible: (row) => canDo('delete', 'orders', row),
              handler: onDelete,
            }),
          ],
        }),
      ]),
  },
  form: {
    toValues: (): OrderCreateFormValues => toOrderCreateFormValues(activeUsers.value, activeProducts.value),
    toPayload: toCreateOrderPayload,
    createTitle: () => m.orders_form_create_title(),
    createSubmitLabel: () => m.orders_form_submit_label(),
  },
})

const { updating: transitioningStatus, transition: handlePreviewTransition } = useOrderTransition(
  mutations.optimisticPatch,
)

watch(
  formOpen,
  (isOpen) => {
    createModalActive.value = isOpen
  },
  { flush: 'sync', immediate: true },
)

const hoverPrefetchDebouncer = useDebouncer(
  (id: string) => {
    void queryClient.query(ordersQueries.detail(id, { staleTime: 10_000 })).catch(() => {})
  },
  { wait: 80 },
)

const tabs = tabsFromCatalog(ORDER_STATUS_CATALOG, 'status', () => m.orders_tabs_all())

const filters = computed(() => [
  selectFilter('status', {
    label: () => m.orders_facets_status(),
    options: ORDER_STATUS_CATALOG.toLazyFilterOptions(),
  }),
  selectFilter('createdAt', {
    label: () => m.orders_facets_created_at(),
    multiple: false,
    options: [
      { label: () => m.orders_facets_last7d(), value: `>=${startOfUtcDaysAgoIso(7)}` },
      { label: () => m.orders_facets_last30d(), value: `>=${startOfUtcDaysAgoIso(30)}` },
      { label: () => m.orders_facets_last90d(), value: `>=${startOfUtcDaysAgoIso(90)}` },
    ],
  }),
  queryBuilderFilter('advanced', {
    label: () => m.table_query_builder_label(),
    constraints: [
      textConstraint('orderNo', () => m.orders_columns_order_no()),
      textConstraint('customerName', () => m.orders_columns_customer_name()),
      numberConstraint('totalCents', () => m.orders_columns_total_cents()),
      numberConstraint('itemCount', () => m.orders_columns_item_count()),
    ],
  }),
])

const groupingOptions = computed(() => [
  { columnId: 'status', label: m.orders_columns_status() },
  { columnId: 'customerName', label: m.orders_columns_customer_name() },
])

const preview = useRecordPreview({
  recordIds: () => list.items.value.map((row) => row.id),
})

const previewDetailQuery = useQuery(ordersQueries.detail(preview.recordId, { enabled: preview.open }))

const previewShowSkeleton = useDelayedLoading(
  () => (previewDetailQuery.isPending.value || previewDetailQuery.isFetching.value) && !previewDetailQuery.data.value,
  { delayMs: 150, minDurationMs: 250 },
)

const previewRecord = computed(() => previewDetailQuery.data.value)
const previewCanEdit = computed(() => Boolean(previewRecord.value && can('edit', 'orders', previewRecord.value)))
const previewCanDelete = computed(() => Boolean(previewRecord.value && can('delete', 'orders', previewRecord.value)))
const previewShowUrl = computed(() => (preview.recordId.value ? `/orders/${preview.recordId.value}` : undefined))

function handlePreviewDelete() {
  const target = previewRecord.value
  if (!target) return
  triggerDelete({ id: target.id, orderNo: target.orderNo })
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader :title="m.orders_title()" :description="m.orders_description()">
      <template #actions>
        <Button v-if="canCreate" type="button" @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ m.orders_create_btn() }}
        </Button>
      </template>
    </PageHeader>

    <DataTableRoot
      :list="list"
      :tabs="tabs"
      :filters="filters"
      filters-layout="modal"
      :grouping-options="groupingOptions"
      v-bind="bulkProps"
      :server-export="{ filename: 'orders' }"
      :empty-state="emptyState"
      :record-url="(row) => `/orders/${row.id}`"
      :on-row-hover="(row) => void hoverPrefetchDebouncer.maybeExecute(row.id)"
      :on-row-leave="() => hoverPrefetchDebouncer.cancel()"
      :search-placeholder="m.orders_search_placeholder()"
    />

    <FormOverlay
      v-model:open="formOpen"
      v-bind="formOverlayProps"
      :description="m.orders_form_description()"
      :options="{ presentation: 'dialog', size: 'xl', fullscreen: 'toggle', scrollable: 'body', responsive: 'drawer' }"
    >
      <OrderCreateForm
        :default-values="formDefaultValues"
        :operation="formOverlayProps.operation"
        :users="activeUsers"
        :products="activeProducts"
        :on-submit="handleFormSubmit"
      />
    </FormOverlay>

    <RecordPreviewSheet
      :preview="preview"
      :title="m.orders_preview_title()"
      :description="m.orders_preview_description()"
      :overlay-options="{
        presentation: 'sheet',
        size: '2xl',
        fullscreen: 'toggle',
        scrollable: 'body',
        responsive: 'drawer',
      }"
      :show-skeleton="previewShowSkeleton"
      :busy="transitioningStatus"
      :is-error="previewDetailQuery.isError.value"
      :load-failed-title="m.orders_detail_load_failed_title()"
      :load-failed-description="previewDetailQuery.error.value?.message || m.orders_detail_load_failed_desc()"
      skeleton-with-map
      :skeleton-rows="4"
      :has-record="Boolean(previewRecord)"
      :show-url="previewShowUrl"
      :open-detail-label="m.orders_preview_open_detail()"
      :can-delete="previewCanDelete"
      @retry="previewDetailQuery.refetch()"
      @delete="handlePreviewDelete"
    >
      <OrderDetailBody
        v-if="previewRecord"
        :record="previewRecord"
        :can-edit="previewCanEdit"
        :updating="transitioningStatus"
        :on-transition="handlePreviewTransition"
      />
    </RecordPreviewSheet>

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
