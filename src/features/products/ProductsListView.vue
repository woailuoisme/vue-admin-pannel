<script setup lang="ts">
import { computed, h } from 'vue'
import { Archive, CheckCircle2, Pencil, Plus, Trash2 } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import {
  Action,
  ActionModalHost,
  createBulkDeleteAction,
  createDeleteAction,
  provideActionRunner,
  useActionRunner,
} from '@/components/action'
import { FormOverlay, type FormValues } from '@/components/form'
import { resolveOverlayOptions } from '@/components/overlay'
import { PageHeader } from '@/components/layout'
import {
  ActionsColumn,
  DataTableRoot,
  DateTimeColumn,
  MoneyColumn,
  NumberConstraint,
  ProgressColumn,
  QueryBuilder,
  SelectColumn,
  SelectFilter,
  SelectionColumn,
  TextColumn,
  TextConstraint,
  TextInputColumn,
  useBulkActions,
  useResourceTable,
  type BulkAction,
  type TableColumnInput,
  type TableEmptyStateConfig,
  type TableGridConfig,
  type TableServerExportConfig,
  type TableServerImportConfig,
} from '@/components/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useCrudMutations } from '@/composables/useCrudMutations'
import { useFormOverlayState } from '@/composables/useFormOverlayState'
import { usePermissions } from '@/composables/usePermissions'
import { categoriesKeys, categoriesQueries } from '@/features/categories/api'
import { overviewKeys } from '@/features/overview/keys'
import { formatCurrencyCents } from '@/lib/format'
import {
  createProduct,
  deleteProduct,
  fetchProducts,
  productsKeys,
  updateProduct,
  type ProductItem,
  type ProductPayload,
  type ProductStatus,
} from './api'
import {
  buildProductFormSchema,
  PRODUCT_STATUS_CATALOG,
  productFormSchema,
  toProductFormValues,
  toProductPayload,
  type ProductFormValues,
} from './schemas'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'

const { can } = usePermissions()

const canCreate = computed(() => can('create', 'products'))
const {
  open: formOpen,
  editing: editingRecord,
  openCreate,
  openEdit,
  close: closeForm,
} = useFormOverlayState<ProductItem>({
  canCreate: () => canCreate.value,
  canEdit: (item) => can('edit', 'products', item),
})

const categoriesQuery = useQuery(categoriesQueries.select())
const categoryOptions = computed(() => categoriesQuery.data.value ?? [])

const mutations = useCrudMutations<ProductItem, ProductPayload, Partial<ProductPayload>>({
  keys: productsKeys,
  createFn: createProduct,
  updateFn: updateProduct,
  deleteFn: deleteProduct,
  extraInvalidateKeys: [categoriesKeys.all, overviewKeys.all],
  messages: () => ({
    created: m.products_messages_created(),
    updated: m.products_messages_updated(),
    deleted: m.products_messages_deleted(),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<ProductItem>())

const deleteAction = createDeleteAction<ProductItem>({
  label: () => m.actions_delete(),
  confirmTitle: () => m.products_delete_title(),
  confirmDescription: (item) => m.products_delete_desc({ name: item.name, sku: item.sku }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulkActions = computed<BulkAction[]>(() => {
  if (!can('bulk', 'products')) return []
  return [
    Action.make<readonly string[]>('publish')
      .label(() => m.products_bulk_publish())
      .icon(CheckCircle2)
      .handler(async (ids) => {
        await bulk.runBatch('publish', ids, (id) => updateProduct(id, { status: 'active' }))
      }),
    Action.make<readonly string[]>('archive')
      .label(() => m.products_bulk_archive())
      .icon(Archive)
      .handler(async (ids) => {
        await bulk.runBatch('archive', ids, (id) => updateProduct(id, { status: 'archived' }))
      }),
    createBulkDeleteAction({
      label: () => m.products_bulk_delete(),
      onDeleteIds: (ids) => bulk.runBatch('delete', ids, deleteProduct),
    }),
  ]
})

const columns = computed<readonly TableColumnInput<ProductItem>[]>(() => [
  ...(bulkActions.value.length > 0 ? [SelectionColumn.make<ProductItem>()] : []),
  TextColumn.make<ProductItem, string>('name')
    .label(() => m.products_columns_name())
    .sortable()
    .minSize(220)
    .limit(36)
    .leading({
      circular: false,
      fallback: (val) =>
        String(val ?? '')
          .slice(0, 2)
          .toUpperCase(),
    })
    .copyable({ format: (row) => row.sku, mode: 'hover' })
    .description((row) => row.sku),
  TextColumn.make<ProductItem, string>('categoryName')
    .label(() => m.products_columns_category_name())
    .badge({ variant: 'outline' }),
  MoneyColumn.make<ProductItem>('priceCents')
    .label(() => m.products_columns_price_cents())
    .headerTooltip(() => m.products_price_tooltip())
    .sortable()
    .summary(['average', 'range']),
  ProgressColumn.make<ProductItem>('stockLevel', (row) => row.stock)
    .label(() => m.products_columns_stock_level())
    .max(200)
    .lowThreshold(14)
    .exportable(false),
  TextInputColumn.make<ProductItem, number>('stock')
    .label(() => m.products_columns_stock())
    .sortable()
    .inputType('number')
    .min(0)
    .disabled((row) => !can('edit', 'products', row))
    .displayFormat((val) => (val < 15 ? m.products_low_stock({ stock: val }) : String(val)))
    .validate((val) => (/^\d+$/.test(val) ? null : m.table_editable_must_be_non_negative_int()))
    .summarizers([
      {
        id: 'stockSum',
        type: 'sum',
        accessor: (row) => row.stock,
      },
    ])
    .onUpdate(async (item, next) => {
      await mutations.optimisticPatch({
        id: item.id,
        data: { stock: Number(next) },
        successMessage: m.products_messages_updated(),
        suppressErrorToast: true,
      })
    }),
  SelectColumn.make<ProductItem, ProductStatus>('status')
    .label(() => m.products_columns_status())
    .statusDot((val) => PRODUCT_STATUS_CATALOG.getDot(val) ?? 'neutral')
    .badgeVariant((val) => PRODUCT_STATUS_CATALOG.getVariant(val))
    .disabled((row) => !can('edit', 'products', row))
    .options(PRODUCT_STATUS_CATALOG.toLazyFilterOptions())
    .onUpdate(async (item, next) => {
      const nextStatus = next as ProductStatus
      await mutations.optimisticPatch({
        id: item.id,
        data: { status: nextStatus },
        successMessage: m.products_messages_updated(),
        suppressErrorToast: true,
        ...(nextStatus !== 'active' && item.status !== nextStatus ? { undoData: { status: item.status } } : {}),
      })
    }),
  DateTimeColumn.make<ProductItem>('createdAt')
    .label(() => m.products_columns_created_at())
    .sortable()
    .since(),
  ActionsColumn.make<ProductItem>(() => m.products_columns_actions()).actions([
    Action.make<ProductItem>('edit')
      .label(() => m.actions_edit())
      .icon(Pencil)
      .visible((row) => can('edit', 'products', row))
      .handler(openEdit),
    Action.make<ProductItem>('delete')
      .label(() => m.actions_delete())
      .icon(Trash2)
      .grouped()
      .variant('destructive')
      .visible((row) => can('delete', 'products', row))
      .handler((item) => actionRunner.trigger(deleteAction, item)),
  ]),
])

const list = useResourceTable<ProductItem>({
  resource: 'products',
  columns,
  buildListQueryKey: productsKeys.list,
  fetcher: fetchProducts,
  initialSort: [{ id: 'createdAt', desc: true }],
  defaultColumnOrder: ['name', 'categoryName', 'priceCents', 'stockLevel', 'stock', 'status', 'createdAt'],
})

const bulk = useBulkActions({
  resource: 'products',
  invalidate: mutations.invalidateAll,
  onCompleted: (summary) => {
    if (summary.succeededIds.length > 0) {
      list.pruneSelection(summary.succeededIds)
    }
  },
})

const tabs = PRODUCT_STATUS_CATALOG.toTabs('status', () => m.products_tabs_all())

const filters = computed(() => [
  SelectFilter.make('categoryId')
    .label(() => m.products_facets_category_id())
    .searchable()
    .options(categoryOptions.value.map((c) => ({ label: c.name, value: c.id }))),
  SelectFilter.make('status')
    .label(() => m.products_facets_status())
    .options(PRODUCT_STATUS_CATALOG.toLazyFilterOptions()),
  QueryBuilder.make('advanced')
    .label(() => m.table_query_builder_label())
    .constraints([
      TextConstraint.make('name').label(() => m.products_columns_name()),
      NumberConstraint.make('priceCents').label(() => m.products_columns_price_cents()),
      NumberConstraint.make('stock').label(() => m.products_columns_stock()),
    ]),
])

const gridConfig = computed<TableGridConfig<ProductItem>>(() => ({
  columns: { sm: 1, md: 2, xl: 3 },
  title: (row) => row.name,
  subtitle: (row) => row.sku,
  badge: (row) =>
    h(Badge, { variant: PRODUCT_STATUS_CATALOG.getVariant(row.status) }, () =>
      PRODUCT_STATUS_CATALOG.getLabel(row.status),
    ),
  stack: [
    { label: m.products_columns_category_name(), render: (row) => row.categoryName },
    {
      label: m.products_columns_price_cents(),
      render: (row) => formatCurrencyCents(row.priceCents, currentLocale.value),
    },
    { label: m.products_columns_stock(), render: (row) => String(row.stock) },
  ],
}))

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: canCreate.value
    ? [
        {
          key: 'create',
          label: m.products_create_btn(),
          icon: Plus,
          onClick: openCreate,
        },
      ]
    : [],
}))

const serverExport: TableServerExportConfig = {
  filename: 'products',
  canExport: () => can('list', 'products'),
}

const serverImport: TableServerImportConfig = {
  canImport: () => canCreate.value,
  upsertKeyLabel: () => 'SKU',
  modes: ['upsert', 'create'],
  fields: [
    {
      key: 'sku',
      label: () => m.products_form_sku_label(),
      required: true,
    },
    {
      key: 'name',
      label: () => m.products_form_name_label(),
      required: true,
    },
    {
      key: 'category',
      label: () => m.products_form_category_label(),
      required: true,
      hint: () => m.products_import_category_hint(),
    },
    {
      key: 'priceYuan',
      label: () => m.products_form_price_label(),
      required: true,
    },
    {
      key: 'stock',
      label: () => m.products_form_stock_label(),
      required: true,
    },
    {
      key: 'status',
      label: () => m.products_form_status_label(),
    },
    {
      key: 'description',
      label: () => m.products_form_desc_label(),
    },
  ],
  onCompleted: () => mutations.invalidateAll(),
}

const formSchema = computed(() => buildProductFormSchema(editingRecord.value, categoryOptions))
const formDefaultValues = computed(() => toProductFormValues(editingRecord.value, categoryOptions.value))
const formTitle = computed(() =>
  editingRecord.value ? m.products_form_edit_title({ sku: editingRecord.value.sku }) : m.products_form_create_title(),
)
const formSubmitLabel = computed(() =>
  editingRecord.value ? m.products_form_update_submit() : m.products_form_create_submit(),
)
const formOverlayOptions = computed(() =>
  resolveOverlayOptions(
    {
      presentation: 'sheet',
      size: 'lg',
      fullscreen: 'toggle',
      scrollable: 'body',
      responsive: 'drawer',
    },
    editingRecord.value ? { size: 'xl' } : undefined,
  ),
)

async function handleFormSubmit(values: FormValues) {
  const payload = toProductPayload(values as ProductFormValues)
  await mutations.submitRecord(payload, editingRecord.value?.id)
  closeForm()
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader :title="m.products_title()" :description="m.products_description()">
      <template #actions>
        <Button v-if="canCreate" type="button" @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ m.products_create_btn() }}
        </Button>
      </template>
    </PageHeader>

    <DataTableRoot
      :list="list"
      :tabs="tabs"
      :filters="filters"
      :grid-config="gridConfig"
      :bulk-actions="bulkActions"
      :bulk-pending="bulk.isRunning.value"
      :bulk-progress="bulk.progress.value"
      :server-export="serverExport"
      :server-import="serverImport"
      :empty-state="emptyState"
      :search-placeholder="m.products_search_placeholder()"
    />

    <FormOverlay
      v-model:open="formOpen"
      :form-key="editingRecord?.id ?? 'create'"
      :operation="editingRecord ? 'edit' : 'create'"
      :title="formTitle"
      :description="m.products_form_description()"
      :options="formOverlayOptions"
      :schema="formSchema"
      :default-values="formDefaultValues"
      :validation-schema="productFormSchema"
      :submit-label="formSubmitLabel"
      :on-submit="handleFormSubmit"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
