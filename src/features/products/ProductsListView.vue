<script setup lang="ts">
import { computed, h } from 'vue'
import { Archive, CheckCircle2, Pencil, Plus, Trash2 } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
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
import { resolveOverlayOptions } from '@/components/overlay'
import PageHeader from '@/components/PageHeader.vue'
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

const { t, locale } = useI18n()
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
    created: t('products.messages.created'),
    updated: t('products.messages.updated'),
    deleted: t('products.messages.deleted'),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<ProductItem>())

const deleteAction = createDeleteAction<ProductItem>({
  label: () => t('actions.delete'),
  confirmTitle: () => t('products.deleteTitle'),
  confirmDescription: (item) => t('products.deleteDesc', { name: item.name, sku: item.sku }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulkActions = computed<BulkAction[]>(() => {
  if (!can('bulk', 'products')) return []
  return [
    Action.make<readonly string[]>('publish')
      .label(() => t('products.bulk.publish'))
      .icon(CheckCircle2)
      .handler(async (ids) => {
        await bulk.runBatch('publish', ids, (id) => updateProduct(id, { status: 'active' }))
      }),
    Action.make<readonly string[]>('archive')
      .label(() => t('products.bulk.archive'))
      .icon(Archive)
      .handler(async (ids) => {
        await bulk.runBatch('archive', ids, (id) => updateProduct(id, { status: 'archived' }))
      }),
    createBulkDeleteAction({
      label: () => t('products.bulk.delete'),
      onDeleteIds: (ids) => bulk.runBatch('delete', ids, deleteProduct),
    }),
  ]
})

const columns = computed<readonly TableColumnInput<ProductItem>[]>(() => [
  ...(bulkActions.value.length > 0 ? [SelectionColumn.make<ProductItem>()] : []),
  TextColumn.make<ProductItem, string>('name')
    .label(() => t('products.columns.name'))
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
    .label(() => t('products.columns.categoryName'))
    .badge({ variant: 'outline' }),
  MoneyColumn.make<ProductItem>('priceCents')
    .label(() => t('products.columns.priceCents'))
    .headerTooltip(() => t('products.priceTooltip'))
    .sortable()
    .summary(['average', 'range']),
  ProgressColumn.make<ProductItem>('stockLevel', (row) => row.stock)
    .label(() => t('products.columns.stockLevel'))
    .max(200)
    .lowThreshold(14)
    .exportable(false),
  TextInputColumn.make<ProductItem, number>('stock')
    .label(() => t('products.columns.stock'))
    .sortable()
    .inputType('number')
    .min(0)
    .disabled((row) => !can('edit', 'products', row))
    .displayFormat((val) => (val < 15 ? t('products.lowStock', { stock: val }) : String(val)))
    .validate((val) => (/^\d+$/.test(val) ? null : t('table.editable.mustBeNonNegativeInt')))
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
        successMessage: t('products.messages.updated'),
        suppressErrorToast: true,
      })
    }),
  SelectColumn.make<ProductItem, ProductStatus>('status')
    .label(() => t('products.columns.status'))
    .statusDot((val) => PRODUCT_STATUS_CATALOG.getDot(val) ?? 'neutral')
    .badgeVariant((val) => PRODUCT_STATUS_CATALOG.getVariant(val))
    .disabled((row) => !can('edit', 'products', row))
    .options(PRODUCT_STATUS_CATALOG.toLazyFilterOptions())
    .onUpdate(async (item, next) => {
      const nextStatus = next as ProductStatus
      await mutations.optimisticPatch({
        id: item.id,
        data: { status: nextStatus },
        successMessage: t('products.messages.updated'),
        suppressErrorToast: true,
        ...(nextStatus !== 'active' && item.status !== nextStatus ? { undoData: { status: item.status } } : {}),
      })
    }),
  DateTimeColumn.make<ProductItem>('createdAt')
    .label(() => t('products.columns.createdAt'))
    .sortable()
    .since(),
  ActionsColumn.make<ProductItem>(() => t('products.columns.actions')).actions([
    Action.make<ProductItem>('edit')
      .label(() => t('actions.edit'))
      .icon(Pencil)
      .visible((row) => can('edit', 'products', row))
      .handler(openEdit),
    Action.make<ProductItem>('delete')
      .label(() => t('actions.delete'))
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

const tabs = computed(() => PRODUCT_STATUS_CATALOG.toTabs('status', () => t('products.tabs.all')))

const filters = computed(() => [
  SelectFilter.make('categoryId')
    .label(() => t('products.facets.categoryId'))
    .searchable()
    .options(categoryOptions.value.map((c) => ({ label: c.name, value: c.id }))),
  SelectFilter.make('status')
    .label(() => t('products.facets.status'))
    .options(PRODUCT_STATUS_CATALOG.toLazyFilterOptions()),
  QueryBuilder.make('advanced')
    .label(() => t('table.queryBuilder.label'))
    .constraints([
      TextConstraint.make('name').label(() => t('products.columns.name')),
      NumberConstraint.make('priceCents').label(() => t('products.columns.priceCents')),
      NumberConstraint.make('stock').label(() => t('products.columns.stock')),
    ]),
])

const gridConfig = computed<TableGridConfig<ProductItem>>(() => ({
  columns: { sm: 1, md: 2, xl: 3 },
  title: (row) => row.name,
  subtitle: (row) => row.sku,
  badge: (row) =>
    h(Badge, { variant: PRODUCT_STATUS_CATALOG.getVariant(row.status) }, () => t(`products.status.${row.status}`)),
  stack: [
    { label: t('products.columns.categoryName'), render: (row) => row.categoryName },
    {
      label: t('products.columns.priceCents'),
      render: (row) => formatCurrencyCents(row.priceCents, locale.value),
    },
    { label: t('products.columns.stock'), render: (row) => String(row.stock) },
  ],
}))

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: canCreate.value
    ? [
        {
          key: 'create',
          label: t('products.createBtn'),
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
      label: () => t('products.form.skuLabel'),
      required: true,
    },
    {
      key: 'name',
      label: () => t('products.form.nameLabel'),
      required: true,
    },
    {
      key: 'category',
      label: () => t('products.form.categoryLabel'),
      required: true,
      hint: () => t('products.import.categoryHint'),
    },
    {
      key: 'priceYuan',
      label: () => t('products.form.priceLabel'),
      required: true,
    },
    {
      key: 'stock',
      label: () => t('products.form.stockLabel'),
      required: true,
    },
    {
      key: 'status',
      label: () => t('products.form.statusLabel'),
    },
    {
      key: 'description',
      label: () => t('products.form.descLabel'),
    },
  ],
  onCompleted: () => mutations.invalidateAll(),
}

const formSchema = computed(() => buildProductFormSchema(editingRecord.value, t, categoryOptions))
const formDefaultValues = computed(() => toProductFormValues(editingRecord.value, categoryOptions.value))
const formTitle = computed(() =>
  editingRecord.value ? t('products.form.editTitle', { sku: editingRecord.value.sku }) : t('products.form.createTitle'),
)
const formSubmitLabel = computed(() =>
  editingRecord.value ? t('products.form.updateSubmit') : t('products.form.createSubmit'),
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
    <PageHeader :title="t('products.title')" :description="t('products.description')">
      <template #actions>
        <Button v-if="canCreate" type="button" @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ t('products.createBtn') }}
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
      :search-placeholder="t('products.searchPlaceholder')"
    />

    <FormOverlay
      v-model:open="formOpen"
      :form-key="editingRecord?.id ?? 'create'"
      :operation="editingRecord ? 'edit' : 'create'"
      :title="formTitle"
      :description="t('products.form.description')"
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
