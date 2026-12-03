<script setup lang="ts">
import { computed, onScopeDispose, useTemplateRef, watch } from 'vue'
import { Ban, ExternalLink, Eye, Plus, Trash2 } from '@lucide/vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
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
import PageHeader from '@/components/PageHeader.vue'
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

const { t, locale } = useI18n()
const { can } = usePermissions()
const queryClient = useQueryClient()

const formOverlayRef = useTemplateRef('formOverlayRef')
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
    created: t('orders.messages.created'),
    updated: t('orders.messages.updated'),
    deleted: t('orders.messages.deleted'),
  }),
})

const { updating: transitioningStatus, transition: handlePreviewTransition } = useOrderTransition(
  mutations.optimisticPatch,
)

const actionRunner = provideActionRunner(useActionRunner<Pick<OrderListItem, 'id' | 'orderNo'>>())

const deleteAction = createDeleteAction<Pick<OrderListItem, 'id' | 'orderNo'>>({
  label: () => t('actions.delete'),
  confirmTitle: () => t('orders.deleteTitle'),
  confirmDescription: (item) => t('orders.deleteDesc', { orderNo: item.orderNo }),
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
      .label(() => t('orders.bulk.cancel'))
      .icon(Ban)
      .requiresConfirmation()
      .handler(async (ids) => {
        await bulk.runBatch('cancel', ids, (id) => patchOrder(id, { status: 'cancelled' }))
      }),
    createBulkDeleteAction({
      label: () => t('orders.bulk.delete'),
      onDeleteIds: (ids) => bulk.runBatch('delete', ids, deleteOrder),
    }),
  ]
})

const columns = computed<readonly TableColumnInput<OrderListItem>[]>(() => [
  ...(bulkActions.value.length > 0 ? [SelectionColumn.make<OrderListItem>()] : []),
  TextColumn.make<OrderListItem, string>('orderNo')
    .label(() => t('orders.columns.orderNo'))
    .sortable()
    .mono()
    .copyable('hover')
    .to((row) => `/orders/${row.id}`),
  TextColumn.make<OrderListItem, string>('customerName')
    .label(() => t('orders.columns.customerName'))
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
    .label(() => t('orders.columns.itemCount'))
    .format((val) => t('orders.itemUnit', { count: val }))
    .summary(['sum']),
  MoneyColumn.make<OrderListItem>('totalCents')
    .label(() => t('orders.columns.totalCents'))
    .headerTooltip(() => t('orders.totalTooltip'))
    .sortable()
    .summary(['sum', 'average']),
  StatusColumn.make<OrderListItem, OrderStatus>('status')
    .label(() => t('orders.columns.status'))
    .options(ORDER_STATUS_CATALOG.toColumnOptions()),
  DateTimeColumn.make<OrderListItem>('createdAt')
    .label(() => t('orders.columns.createdAt'))
    .sortable()
    .since(),
  ActionsColumn.make<OrderListItem>(() => t('orders.columns.actions')).actions([
    Action.make<OrderListItem>('preview')
      .label(() => t('orders.previewAction'))
      .icon(Eye)
      .handler((item) => preview.openPreview(item.id)),
    Action.make<OrderListItem>('detail')
      .label(() => t('actions.view'))
      .icon(ExternalLink)
      .grouped()
      .to((item) => `/orders/${item.id}`),
    Action.make<OrderListItem>('delete')
      .label(() => t('actions.delete'))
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

onScopeDispose(() => {
  hoverPrefetchDebouncer.cancel()
})

const tabs = computed(() => ORDER_STATUS_CATALOG.toTabs('status', () => t('orders.tabs.all')))

const filters = computed(() => [
  SelectFilter.make('status')
    .label(() => t('orders.facets.status'))
    .options(ORDER_STATUS_CATALOG.toLazyFilterOptions()),
  SelectFilter.make('createdAt')
    .label(() => t('orders.facets.createdAt'))
    .single()
    .options([
      { label: () => t('orders.facets.last7d'), value: `>=${startOfUtcDaysAgoIso(7)}` },
      { label: () => t('orders.facets.last30d'), value: `>=${startOfUtcDaysAgoIso(30)}` },
      { label: () => t('orders.facets.last90d'), value: `>=${startOfUtcDaysAgoIso(90)}` },
    ]),
  QueryBuilder.make('advanced')
    .label(() => t('table.queryBuilder.label'))
    .constraints([
      TextConstraint.make('orderNo').label(() => t('orders.columns.orderNo')),
      TextConstraint.make('customerName').label(() => t('orders.columns.customerName')),
      NumberConstraint.make('totalCents').label(() => t('orders.columns.totalCents')),
      NumberConstraint.make('itemCount').label(() => t('orders.columns.itemCount')),
    ]),
])

const groupingOptions = computed(() => [
  { columnId: 'status', label: t('orders.columns.status') },
  { columnId: 'customerName', label: t('orders.columns.customerName') },
])

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: canCreate.value
    ? [
        {
          key: 'create',
          label: t('orders.createBtn'),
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

const formSchema = computed(() => buildOrderCreateFormSchema(t, locale, activeUsers, activeProducts))
const formDefaultValues = computed(() => toOrderCreateFormValues(activeUsers.value, activeProducts.value))

watch(
  [activeUsers, activeProducts, formOpen],
  ([users, products, isOpen]) => {
    if (!isOpen || !formOverlayRef.value) return
    const current = formOverlayRef.value.values as OrderCreateFormValues | undefined
    if (users.length > 0 && !current?.userId) {
      formOverlayRef.value.setFieldValue('userId', users[0]!.id)
    }
    if (
      products.length > 0 &&
      Array.isArray(current?.items) &&
      current.items.length > 0 &&
      !current.items[0]?.productId
    ) {
      formOverlayRef.value.setFieldValue('items[0].productId', products[0]!.id)
    }
  },
  { flush: 'post' },
)

async function handleFormSubmit(values: FormValues) {
  const payload = toCreateOrderPayload(values as OrderCreateFormValues)
  await mutations.submitRecord(payload)
  closeForm()
}

const preview = useRecordPreview({
  recordIds: () => list.items.value.map((row) => row.id),
})

const previewDetailQuery = useQuery(
  computed(() => ordersQueries.detail(preview.recordId.value, { enabled: preview.open.value })),
)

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
    <PageHeader :title="t('orders.title')" :description="t('orders.description')">
      <template #actions>
        <Button v-if="canCreate" type="button" @click="openCreate">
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
      :bulk-progress="bulk.progress.value"
      :server-export="{ filename: 'orders' }"
      :empty-state="emptyState"
      :record-url="(row) => `/orders/${row.id}`"
      :on-row-hover="(row) => void hoverPrefetchDebouncer.maybeExecute(row.id)"
      :on-row-leave="() => hoverPrefetchDebouncer.cancel()"
      :search-placeholder="t('orders.searchPlaceholder')"
    />

    <FormOverlay
      ref="formOverlayRef"
      v-model:open="formOpen"
      form-key="create"
      operation="create"
      :title="t('orders.form.createTitle')"
      :description="t('orders.form.description')"
      :options="{ presentation: 'dialog', size: 'xl', fullscreen: 'toggle', scrollable: 'body', responsive: 'drawer' }"
      :schema="formSchema"
      :default-values="formDefaultValues"
      :validation-schema="createOrderSchema"
      :submit-label="t('orders.form.submitLabel')"
      :on-submit="handleFormSubmit"
    />

    <RecordPreviewSheet
      v-model:open="preview.open.value"
      :title="t('orders.preview.title')"
      :description="t('orders.preview.description')"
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
      :load-failed-title="t('orders.detail.loadFailedTitle')"
      :load-failed-description="previewDetailQuery.error.value?.message || t('orders.detail.loadFailedDesc')"
      skeleton-with-map
      :skeleton-rows="4"
      :has-record="Boolean(previewRecord)"
      :current-index="preview.currentIndex.value"
      :total-count="preview.totalCount.value"
      :can-navigate="preview.canNavigate.value"
      :has-prev="preview.hasPrev.value"
      :has-next="preview.hasNext.value"
      :show-url="previewShowUrl"
      :open-detail-label="t('orders.preview.openDetail')"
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
