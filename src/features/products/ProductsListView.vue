<script setup lang="ts">
import { computed, h } from 'vue'
import { Archive, CheckCircle2, Pencil, Plus, Trash2 } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { ActionModalHost, createBulkDeleteAction, defineAction } from '@/components/action'
import { FormOverlay } from '@/components/form'
import { resolveOverlayOptions } from '@/components/overlay'
import { PageHeader } from '@/components/layout'
import {
  DataTableRoot,
  defineColumns,
  numberConstraint,
  queryBuilderFilter,
  selectFilter,
  tabsFromCatalog,
  textConstraint,
  type TableGridConfig,
  type TableServerExportConfig,
  type TableServerImportConfig,
} from '@/components/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useCrudResource } from '@/composables/useCrudResource'
import { categoriesKeys, categoriesQueries } from '@/features/categories/api'
import { overviewKeys } from '@/features/overview/api'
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
import ProductForm from './ProductForm.vue'
import { toProductFormValues, toProductPayload, type ProductFormValues } from './schemas'
import { PRODUCT_STATUS_CATALOG } from './status'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'

const categoriesQuery = useQuery(categoriesQueries.select())
const categoryOptions = computed(() => categoriesQuery.data.value ?? [])

const {
  can,
  canCreate,
  formOpen,
  editingRecord,
  openCreate,
  formDefaultValues,
  handleFormSubmit,
  formOverlayProps,
  bulkProps,
  mutations,
  actionRunner,
  list,
  emptyState,
} = useCrudResource<ProductItem, ProductFormValues, ProductPayload, Partial<ProductPayload>>({
  resource: 'products',
  keys: productsKeys,
  fetcher: fetchProducts,
  createButtonLabel: () => m.products_create_btn(),
  mutations: {
    createFn: createProduct,
    updateFn: updateProduct,
    deleteFn: deleteProduct,
    extraInvalidateKeys: [categoriesKeys.all, overviewKeys.all],
    messages: () => ({
      created: m.products_messages_created(),
      updated: m.products_messages_updated(),
      deleted: m.products_messages_deleted(),
    }),
  },
  delete: {
    confirmTitle: () => m.products_delete_title(),
    confirmDescription: (item) => m.products_delete_desc({ name: item.name, sku: item.sku }),
  },
  bulkActions: ({ runBatch }) => [
    defineAction<readonly string[]>({
      key: 'publish',
      label: () => m.products_bulk_publish(),
      icon: CheckCircle2,
      handler: async (ids) => {
        await runBatch('publish', ids, (id) => updateProduct(id, { status: 'active' }))
      },
    }),
    defineAction<readonly string[]>({
      key: 'archive',
      label: () => m.products_bulk_archive(),
      icon: Archive,
      handler: async (ids) => {
        await runBatch('archive', ids, (id) => updateProduct(id, { status: 'archived' }))
      },
    }),
    createBulkDeleteAction({
      label: () => m.products_bulk_delete(),
      onDeleteIds: (ids) => runBatch('delete', ids, deleteProduct),
    }),
  ],
  table: {
    initialSort: [{ id: 'createdAt', desc: true }],
    defaultColumnOrder: ['name', 'categoryName', 'priceCents', 'stockLevel', 'stock', 'status', 'createdAt'],
    columns: ({ can: canDo, openEdit, triggerDelete, optimisticPatch, hasBulkActions }) =>
      defineColumns<ProductItem>((col) => [
        ...(hasBulkActions ? [col.selection()] : []),
        col.text('name', {
          label: () => m.products_columns_name(),
          sortable: true,
          minSize: 220,
          limit: 36,
          leading: {
            circular: false,
            fallback: (val) =>
              String(val ?? '')
                .slice(0, 2)
                .toUpperCase(),
          },
          copyable: { format: (row) => row.sku, mode: 'hover' },
          description: (row) => row.sku,
        }),
        col.text('categoryName', {
          label: () => m.products_columns_category_name(),
          badge: { variant: 'outline' },
        }),
        col.money('priceCents', {
          label: () => m.products_columns_price_cents(),
          headerTooltip: () => m.products_price_tooltip(),
          sortable: true,
          summary: ['average', 'range'],
        }),
        col.progress('stockLevel', {
          accessor: (row) => row.stock,
          label: () => m.products_columns_stock_level(),
          max: 200,
          lowThreshold: 14,
          exportable: false,
        }),
        col.textInput('stock', {
          label: () => m.products_columns_stock(),
          sortable: true,
          inputType: 'number',
          min: 0,
          disabled: (row) => !canDo('edit', 'products', row),
          displayFormat: (val) => (Number(val) < 15 ? m.products_low_stock({ stock: Number(val) }) : String(val)),
          validate: (val) => (/^\d+$/.test(val) ? null : m.table_editable_must_be_non_negative_int()),
          summarizers: [
            {
              id: 'stockSum',
              type: 'sum',
              accessor: (row) => row.stock,
            },
          ],
          onUpdate: async (item, next) => {
            await optimisticPatch({
              id: item.id,
              data: { stock: Number(next) },
              successMessage: m.products_messages_updated(),
              suppressErrorToast: true,
            })
          },
        }),
        col.select<ProductStatus>('status', {
          label: () => m.products_columns_status(),
          statusDot: (val) => PRODUCT_STATUS_CATALOG.getDot(val) ?? 'neutral',
          badgeVariant: (val) => PRODUCT_STATUS_CATALOG.getVariant(val),
          disabled: (row) => !canDo('edit', 'products', row),
          options: PRODUCT_STATUS_CATALOG.toLazyFilterOptions(),
          onUpdate: async (item, next) => {
            const nextStatus = next as ProductStatus
            await optimisticPatch({
              id: item.id,
              data: { status: nextStatus },
              successMessage: m.products_messages_updated(),
              suppressErrorToast: true,
              ...(nextStatus !== 'active' && item.status !== nextStatus ? { undoData: { status: item.status } } : {}),
            })
          },
        }),
        col.dateTime('createdAt', {
          label: () => m.products_columns_created_at(),
          sortable: true,
          since: true,
        }),
        col.actions({
          label: () => m.products_columns_actions(),
          actions: [
            defineAction<ProductItem>({
              key: 'edit',
              label: () => m.actions_edit(),
              icon: Pencil,
              visible: (row) => canDo('edit', 'products', row),
              handler: openEdit,
            }),
            defineAction<ProductItem>({
              key: 'delete',
              label: () => m.actions_delete(),
              icon: Trash2,
              grouped: true,
              variant: 'destructive',
              visible: (row) => canDo('delete', 'products', row),
              handler: triggerDelete,
            }),
          ],
        }),
      ]),
  },
  form: {
    toValues: (editing) => toProductFormValues(editing, categoryOptions.value),
    toPayload: toProductPayload,
    createTitle: () => m.products_form_create_title(),
    editTitle: (item) => m.products_form_edit_title({ sku: item.sku }),
    createSubmitLabel: () => m.products_form_create_submit(),
    editSubmitLabel: () => m.products_form_update_submit(),
  },
})

const tabs = tabsFromCatalog(PRODUCT_STATUS_CATALOG, 'status', () => m.products_tabs_all())

const filters = computed(() => [
  selectFilter('categoryId', {
    label: () => m.products_facets_category_id(),
    searchable: true,
    options: categoryOptions.value.map((c) => ({ label: c.name, value: c.id })),
  }),
  selectFilter('status', {
    label: () => m.products_facets_status(),
    options: PRODUCT_STATUS_CATALOG.toLazyFilterOptions(),
  }),
  queryBuilderFilter('advanced', {
    label: () => m.table_query_builder_label(),
    constraints: [
      textConstraint('name', () => m.products_columns_name()),
      numberConstraint('priceCents', () => m.products_columns_price_cents()),
      numberConstraint('stock', () => m.products_columns_stock()),
    ],
  }),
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

const serverExport: TableServerExportConfig = {
  filename: 'products',
  canExport: () => can('list', 'products'),
}

const serverImport: TableServerImportConfig = {
  canImport: () => canCreate.value,
  upsertKeyLabel: () => 'SKU',
  modes: ['upsert', 'create'],
  fields: [
    { key: 'sku', label: () => m.products_form_sku_label(), required: true },
    { key: 'name', label: () => m.products_form_name_label(), required: true },
    {
      key: 'category',
      label: () => m.products_form_category_label(),
      required: true,
      hint: () => m.products_import_category_hint(),
    },
    { key: 'priceYuan', label: () => m.products_form_price_label(), required: true },
    { key: 'stock', label: () => m.products_form_stock_label(), required: true },
    { key: 'status', label: () => m.products_form_status_label() },
    { key: 'description', label: () => m.products_form_desc_label() },
  ],
  onCompleted: () => mutations.invalidateAll(),
}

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
      v-bind="bulkProps"
      :server-export="serverExport"
      :server-import="serverImport"
      :empty-state="emptyState"
      :search-placeholder="m.products_search_placeholder()"
    />

    <FormOverlay
      v-model:open="formOpen"
      v-bind="formOverlayProps"
      :description="m.products_form_description()"
      :options="formOverlayOptions"
    >
      <ProductForm
        :default-values="formDefaultValues"
        :operation="formOverlayProps.operation"
        :is-editing="Boolean(editingRecord)"
        :categories="categoryOptions"
        :on-submit="handleFormSubmit"
      />
    </FormOverlay>

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
