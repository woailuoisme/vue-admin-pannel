<script setup lang="ts">
import { computed } from 'vue'
import { Ban, ExternalLink, Eye, Plus, Trash2 } from '@lucide/vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  Action,
  ActionModalHost,
  createBulkDeleteAction,
  createDeleteAction,
  provideActionRunner,
  useActionRunner,
} from '@/components/action'
import { FormOverlay, type FormValues } from '@/components/form'
import { RecordPreviewSheet } from '@/components/overlay'
import { PageHeader } from '@/components/layout'
import {
  ActionsColumn,
  DataTableRoot,
  DateTimeColumn,
  MoneyColumn,
  NumberColumn,
  NumberConstraint,
  QueryBuilder,
  SelectFilter,
  SelectionColumn,
  StatusColumn,
  TextColumn,
  TextConstraint,
  useBulkActions,
  useResourceTable,
  type BulkAction,
  type TableColumnInput,
  type TableEmptyStateConfig,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { useCrudMutations } from '@/composables/useCrudMutations'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { useFormOverlayState } from '@/composables/useFormOverlayState'
import { usePermissions } from '@/composables/usePermissions'
import { useRecordPreview } from '@/composables/useRecordPreview'
import { overviewKeys } from '@/features/overview/keys'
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
import OrderDetailBody from './OrderDetailBody.vue'
import {
  buildOrderCreateFormSchema,
  createOrderSchema,
  toCreateOrderPayload,
  toOrderCreateFormValues,
  type OrderCreateFormValues,
} from './schemas'
import { ORDER_STATUS_CATALOG, type OrderStatus } from './status'
import { useOrderTransition } from './useOrderTransition'
import { m } from '@/paraglide/messages'

const { can } = usePermissions()
const queryClient = useQueryClient()

const canCreate = computed(() => can('create', 'orders'))
const {
  open: formOpen,
  openCreate,
  close: closeForm,
} = useFormOverlayState<OrderListItem>({
  canCreate: () => canCreate.value,
})

const mutations = useCrudMutations<OrderListItem, CreateOrderPayload, PatchOrderPayload, OrderDetail>({
  keys: ordersKeys,
  createFn: createOrder,
  updateFn: patchOrder,
  deleteFn: deleteOrder,
  extraInvalidateKeys: [overviewKeys.all],
  messages: () => ({
    created: m.orders_messages_created(),
    updated: m.orders_messages_updated(),
    deleted: m.orders_messages_deleted(),
  }),
})

const { updating: transitioningStatus, transition: handlePreviewTransition } = useOrderTransition(
  mutations.optimisticPatch,
)

const actionRunner = provideActionRunner(useActionRunner<Pick<OrderListItem, 'id' | 'orderNo'>>())

const deleteAction = createDeleteAction<Pick<OrderListItem, 'id' | 'orderNo'>>({
  label: () => m.actions_delete(),
  confirmTitle: () => m.orders_delete_title(),
  confirmDescription: (item) => m.orders_delete_desc({ orderNo: item.orderNo }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
    if (preview.recordId.value === item.id) {
      preview.closePreview()
    }
  },
})

const bulkActions = computed<BulkAction[]>(() => {
  if (!can('bulk', 'orders')) return []
  return [
    Action.make<readonly string[]>('cancel')
      .label(() => m.orders_bulk_cancel())
      .icon(Ban)
      .requiresConfirmation()
      .handler(async (ids) => {
        await bulk.runBatch('cancel', ids, (id) => patchOrder(id, { status: 'cancelled' }))
      }),
    createBulkDeleteAction({
      label: () => m.orders_bulk_delete(),
      onDeleteIds: (ids) => bulk.runBatch('delete', ids, deleteOrder),
    }),
  ]
})

const columns = computed<readonly TableColumnInput<OrderListItem>[]>(() => [
  ...(bulkActions.value.length > 0 ? [SelectionColumn.make<OrderListItem>()] : []),
  TextColumn.make<OrderListItem, string>('orderNo')
    .label(() => m.orders_columns_order_no())
    .sortable()
    .mono()
    .copyable('hover')
    .to((row) => `/orders/${row.id}`),
  TextColumn.make<OrderListItem, string>('customerName')
    .label(() => m.orders_columns_customer_name())
    .minSize(180)
    .leading({
      circular: true,
      fallback: (val) =>
        String(val ?? '')
          .slice(0, 1)
          .toUpperCase(),
    })
    .description((row) => row.customerEmail),
  NumberColumn.make<OrderListItem>('itemCount')
    .label(() => m.orders_columns_item_count())
    .format((val) => m.orders_item_unit({ count: val }))
    .summary(['sum']),
  MoneyColumn.make<OrderListItem>('totalCents')
    .label(() => m.orders_columns_total_cents())
    .headerTooltip(() => m.orders_total_tooltip())
    .sortable()
    .summary(['sum', 'average']),
  StatusColumn.make<OrderListItem, OrderStatus>('status')
    .label(() => m.orders_columns_status())
    .options(ORDER_STATUS_CATALOG.toColumnOptions()),
  DateTimeColumn.make<OrderListItem>('createdAt')
    .label(() => m.orders_columns_created_at())
    .sortable()
    .since(),
  ActionsColumn.make<OrderListItem>(() => m.orders_columns_actions()).actions([
    Action.make<OrderListItem>('preview')
      .label(() => m.orders_preview_action())
      .icon(Eye)
      .handler((item) => preview.openPreview(item.id)),
    Action.make<OrderListItem>('detail')
      .label(() => m.actions_view())
      .icon(ExternalLink)
      .grouped()
      .to((item) => `/orders/${item.id}`),
    Action.make<OrderListItem>('delete')
      .label(() => m.actions_delete())
      .icon(Trash2)
      .grouped()
      .variant('destructive')
      .visible((row) => can('delete', 'orders', row))
      .handler((item) => actionRunner.trigger(deleteAction, item)),
  ]),
])

const list = useResourceTable<OrderListItem>({
  resource: 'orders',
  columns,
  buildListQueryKey: ordersKeys.list,
  fetcher: fetchOrders,
  initialSort: [{ id: 'createdAt', desc: true }],
  defaultColumnOrder: ['orderNo', 'customerName', 'itemCount', 'totalCents', 'status', 'createdAt'],
})

const bulk = useBulkActions({
  resource: 'orders',
  invalidate: mutations.invalidateAll,
  onCompleted: (summary) => {
    if (summary.succeededIds.length > 0) {
      list.pruneSelection(summary.succeededIds)
    }
  },
})

const hoverPrefetchDebouncer = useDebouncer(
  (id: string) => {
    void queryClient.prefetchQuery(ordersQueries.detail(id, { staleTime: 10_000 }))
  },
  { wait: 80 },
)

const tabs = ORDER_STATUS_CATALOG.toTabs('status', () => m.orders_tabs_all())

const filters = computed(() => [
  SelectFilter.make('status')
    .label(() => m.orders_facets_status())
    .options(ORDER_STATUS_CATALOG.toLazyFilterOptions()),
  SelectFilter.make('createdAt')
    .label(() => m.orders_facets_created_at())
    .single()
    .options([
      { label: () => m.orders_facets_last7d(), value: `>=${startOfUtcDaysAgoIso(7)}` },
      { label: () => m.orders_facets_last30d(), value: `>=${startOfUtcDaysAgoIso(30)}` },
      { label: () => m.orders_facets_last90d(), value: `>=${startOfUtcDaysAgoIso(90)}` },
    ]),
  QueryBuilder.make('advanced')
    .label(() => m.table_query_builder_label())
    .constraints([
      TextConstraint.make('orderNo').label(() => m.orders_columns_order_no()),
      TextConstraint.make('customerName').label(() => m.orders_columns_customer_name()),
      NumberConstraint.make('totalCents').label(() => m.orders_columns_total_cents()),
      NumberConstraint.make('itemCount').label(() => m.orders_columns_item_count()),
    ]),
])

const groupingOptions = computed(() => [
  { columnId: 'status', label: m.orders_columns_status() },
  { columnId: 'customerName', label: m.orders_columns_customer_name() },
])

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: canCreate.value
    ? [
        {
          key: 'create',
          label: m.orders_create_btn(),
          icon: Plus,
          onClick: openCreate,
        },
      ]
    : [],
}))

const usersOptionsQuery = useQuery(usersQueries.select({ filter: { status: 'active' }, enabled: formOpen }))
const productsOptionsQuery = useQuery(productsQueries.select({ filter: { status: 'active' }, enabled: formOpen }))
const activeUsers = computed(() => usersOptionsQuery.data.value ?? [])
const activeProducts = computed(() => productsOptionsQuery.data.value ?? [])

const formSchema = buildOrderCreateFormSchema(activeUsers, activeProducts)
const formDefaultValues = computed(() => toOrderCreateFormValues(activeUsers.value, activeProducts.value))

async function handleFormSubmit(values: FormValues) {
  const payload = toCreateOrderPayload(values as OrderCreateFormValues)
  await mutations.submitRecord(payload)
  closeForm()
}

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
  actionRunner.trigger(deleteAction, { id: target.id, orderNo: target.orderNo })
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
      :bulk-actions="bulkActions"
      :bulk-pending="bulk.isRunning.value"
      :bulk-progress="bulk.progress.value"
      :server-export="{ filename: 'orders' }"
      :empty-state="emptyState"
      :record-url="(row) => `/orders/${row.id}`"
      :on-row-hover="(row) => void hoverPrefetchDebouncer.maybeExecute(row.id)"
      :on-row-leave="() => hoverPrefetchDebouncer.cancel()"
      :search-placeholder="m.orders_search_placeholder()"
    />

    <FormOverlay
      v-model:open="formOpen"
      form-key="create"
      operation="create"
      :title="m.orders_form_create_title()"
      :description="m.orders_form_description()"
      :options="{ presentation: 'dialog', size: 'xl', fullscreen: 'toggle', scrollable: 'body', responsive: 'drawer' }"
      :schema="formSchema"
      :default-values="formDefaultValues"
      :validation-schema="createOrderSchema"
      :submit-label="m.orders_form_submit_label()"
      :on-submit="handleFormSubmit"
    />

    <RecordPreviewSheet
      v-model:open="preview.open.value"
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
      :current-index="preview.currentIndex.value"
      :total-count="preview.totalCount.value"
      :can-navigate="preview.canNavigate.value"
      :has-prev="preview.hasPrev.value"
      :has-next="preview.hasNext.value"
      :show-url="previewShowUrl"
      :open-detail-label="m.orders_preview_open_detail()"
      :can-delete="previewCanDelete"
      @retry="previewDetailQuery.refetch()"
      @prev="preview.goPrev()"
      @next="preview.goNext()"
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
