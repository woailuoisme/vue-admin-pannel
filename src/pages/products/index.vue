<script setup lang="ts">
import { computed, h, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import type { ColumnDef } from '@tanstack/vue-table'
import { Archive, CheckCircle2, Pencil, Plus, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, defineAction, useActionRunner } from '@/components/action'
import PageHeader from '@/components/PageHeader.vue'
import {
  actionsColumn,
  DataTableRoot,
  dateTimeColumn,
  moneyColumn,
  progressColumn,
  selectColumn,
  selectionColumn,
  textColumn,
  textInputColumn,
  useBulkActions,
  useResourceTable,
  type AdminTableFeatures,
  type CsvColumnDef,
  type StatusDotTone,
  type TableBulkAction,
  type TableFilterConfig,
  type TableGridConfig,
  type TableTabConfig,
} from '@/components/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useResourceMutations } from '@/composables/useResourceMutations'
import { categoriesApi } from '@/features/categories/api'
import ProductFormSheet from '@/features/products/ProductFormSheet.vue'
import {
  productsApi,
  type ProductItem,
  type ProductPayload,
  type ProductStatus,
} from '@/features/products/api'
import { centsToDecimalString, formatCurrencyCents } from '@/lib/format'

const { t, locale } = useI18n()

const sheetOpen = shallowRef(false)
const editingProduct = shallowRef<ProductItem | null>(null)

const categoriesQuery = useQuery({
  queryKey: ['categories', 'options'] as const,
  queryFn: ({ signal }) => categoriesApi.list({ page: 1, pageSize: 100 }, signal),
})

const categoryOptions = computed(() => categoriesQuery.data.value?.items ?? [])

const { createMutation, patchMutation, deleteMutation } = useResourceMutations<
  ProductItem,
  ProductPayload,
  Partial<ProductPayload>
>({
  resource: 'products',
  extraInvalidateKeys: [['categories'], ['overview']],
  createFn: productsApi.create,
  patchFn: productsApi.patch,
  deleteFn: productsApi.remove,
  messages: () => ({
    created: t('products.messages.created'),
    updated: t('products.messages.updated'),
    deleted: t('products.messages.deleted'),
  }),
})

const STATUS_VARIANT: Record<ProductStatus, 'default' | 'secondary' | 'outline'> = {
  active: 'default',
  draft: 'outline',
  archived: 'secondary',
}

const STATUS_DOT: Record<ProductStatus, StatusDotTone> = {
  active: 'success',
  draft: 'warning',
  archived: 'neutral',
}

// eslint-disable-next-line typescript/no-explicit-any
const columns = computed<ColumnDef<AdminTableFeatures, ProductItem, any>[]>(() => [
  selectionColumn<ProductItem>(
    () => t('table.selectAll'),
    () => t('table.selectRow'),
  ),
  textColumn<ProductItem, string>({
    accessorKey: 'name',
    header: () => t('products.columns.name'),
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
  textColumn<ProductItem, string>({
    accessorKey: 'categoryName',
    header: () => t('products.columns.categoryName'),
    badge: { variant: 'outline' },
  }),
  moneyColumn<ProductItem, number>({
    accessorKey: 'priceCents',
    header: () => t('products.columns.priceCents'),
    headerTooltip: () => t('products.priceTooltip'),
    sortable: true,
    summary: ['average', 'range'],
  }),
  progressColumn<ProductItem, number>({
    id: 'stockLevel',
    accessorFn: (row) => row.stock,
    header: () => t('products.columns.stockLevel'),
    max: 200,
    lowThreshold: 14,
  }),
  textInputColumn<ProductItem, number>({
    accessorKey: 'stock',
    header: () => t('products.columns.stock'),
    sortable: true,
    type: 'number',
    min: 0,
    displayFormat: (val) => (val < 15 ? t('products.lowStock', { stock: val }) : String(val)),
    validate: (val) => (/^\d+$/.test(val) ? null : t('table.editable.mustBeNonNegativeInt')),
    summarizers: [
      {
        id: 'stockSum',
        type: 'sum',
        accessor: (row) => row.stock,
      },
    ],
    onUpdate: async (item, next) => {
      await patchMutation.mutateAsync({
        id: item.id,
        data: { stock: Number(next) },
      })
    },
  }),
  selectColumn<ProductItem, ProductStatus>({
    accessorKey: 'status',
    header: () => t('products.columns.status'),
    statusDot: (val) => STATUS_DOT[val],
    badgeVariant: (val) => STATUS_VARIANT[val],
    options: [
      { label: t('products.status.active'), value: 'active' },
      { label: t('products.status.draft'), value: 'draft' },
      { label: t('products.status.archived'), value: 'archived' },
    ],
    onUpdate: async (item, next) => {
      await patchMutation.mutateAsync({
        id: item.id,
        data: { status: next as ProductStatus },
      })
    },
  }),
  dateTimeColumn<ProductItem, string>({
    accessorKey: 'createdAt',
    header: () => t('products.columns.createdAt'),
    sortable: true,
    since: true,
  }),
  actionsColumn<ProductItem>({
    header: () => t('products.columns.actions'),
    actions: [
      {
        key: 'edit',
        label: () => t('actions.edit'),
        icon: Pencil,
        onClick: (item) => openEdit(item),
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
  resource: 'products',
  columns,
  fetcher: productsApi.list,
  initialSort: [{ id: 'createdAt', desc: true }],
  defaultColumnOrder: [
    'name',
    'categoryName',
    'priceCents',
    'stockLevel',
    'stock',
    'status',
    'createdAt',
  ],
})

const actionRunner = useActionRunner<ProductItem>()

const deleteAction = defineAction<ProductItem>({
  key: 'delete',
  label: () => t('actions.delete'),
  icon: Trash2,
  variant: 'destructive',
  requiresConfirmation: true,
  confirmTitle: () => t('products.deleteTitle'),
  confirmDescription: (item) => t('products.deleteDesc', { name: item.name, sku: item.sku }),
  handler: async (item) => {
    await deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulk = useBulkActions({
  resource: 'products',
  extraInvalidateKeys: [['categories'], ['overview']],
  onCompleted: () => list.clearSelection(),
})

const tabs = computed<TableTabConfig[]>(() => [
  { key: 'all', label: t('products.tabs.all') },
  { key: 'active', label: t('products.tabs.active'), filterKey: 'status', value: 'active' },
  { key: 'draft', label: t('products.tabs.draft'), filterKey: 'status', value: 'draft' },
  { key: 'archived', label: t('products.tabs.archived'), filterKey: 'status', value: 'archived' },
])

const filters = computed<TableFilterConfig[]>(() => [
  {
    kind: 'select',
    key: 'categoryId',
    label: t('products.facets.categoryId'),
    searchable: true,
    options: categoryOptions.value.map((c) => ({ label: c.name, value: c.id })),
  },
  {
    kind: 'select',
    key: 'status',
    label: t('products.facets.status'),
    options: [
      { label: t('products.status.active'), value: 'active' },
      { label: t('products.status.draft'), value: 'draft' },
      { label: t('products.status.archived'), value: 'archived' },
    ],
  },
  {
    kind: 'query-builder',
    key: 'advanced',
    label: t('table.queryBuilder.label'),
    constraints: [
      { field: 'name', label: t('products.columns.name'), type: 'text' },
      { field: 'priceCents', label: t('products.columns.priceCents'), type: 'number' },
      { field: 'stock', label: t('products.columns.stock'), type: 'number' },
    ],
  },
])

const gridConfig = computed<TableGridConfig<ProductItem>>(() => ({
  columns: { sm: 1, md: 2, xl: 3 },
  title: (row) => row.name,
  subtitle: (row) => row.sku,
  badge: (row) =>
    h(Badge, { variant: STATUS_VARIANT[row.status] }, () => t(`products.status.${row.status}`)),
  stack: [
    { label: t('products.columns.categoryName'), render: (row) => row.categoryName },
    {
      label: t('products.columns.priceCents'),
      render: (row) => formatCurrencyCents(row.priceCents, locale.value),
    },
    { label: t('products.columns.stock'), render: (row) => String(row.stock) },
  ],
}))

const bulkActions = computed<TableBulkAction[]>(() => [
  {
    key: 'publish',
    label: t('products.bulk.publish'),
    icon: CheckCircle2,
    handler: async (ids) => {
      await bulk.runBatch('publish', ids, (id) =>
        productsApi.patch({ id, data: { status: 'active' } }),
      )
    },
  },
  {
    key: 'archive',
    label: t('products.bulk.archive'),
    icon: Archive,
    handler: async (ids) => {
      await bulk.runBatch('archive', ids, (id) =>
        productsApi.patch({ id, data: { status: 'archived' } }),
      )
    },
  },
  {
    key: 'delete',
    label: t('products.bulk.delete'),
    icon: Trash2,
    variant: 'destructive',
    requireConfirm: true,
    handler: async (ids) => {
      await bulk.runBatch('delete', ids, (id) => productsApi.remove(id))
    },
  },
])

const exportColumns = computed<CsvColumnDef<ProductItem>[]>(() => [
  { key: 'sku', header: 'SKU', accessor: (row) => row.sku },
  { key: 'name', header: t('products.columns.name'), accessor: (row) => row.name },
  {
    key: 'categoryName',
    header: t('products.columns.categoryName'),
    accessor: (row) => row.categoryName,
  },
  {
    key: 'priceYuan',
    header: t('products.columns.priceCents'),
    accessor: (row) => centsToDecimalString(row.priceCents),
  },
  { key: 'stock', header: t('products.columns.stock'), accessor: (row) => row.stock },
  {
    key: 'status',
    header: t('products.columns.status'),
    accessor: (row) => t(`products.status.${row.status}`),
  },
])

function openCreate() {
  editingProduct.value = null
  sheetOpen.value = true
}

function openEdit(item: ProductItem) {
  editingProduct.value = item
  sheetOpen.value = true
}

async function handleSubmit(payload: ProductPayload, editingId?: string) {
  if (editingId) {
    await patchMutation.mutateAsync({ id: editingId, data: payload })
  } else {
    await createMutation.mutateAsync(payload)
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="t('products.title')" :description="t('products.description')">
      <template #actions>
        <Button @click="openCreate">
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
      :export-columns="exportColumns"
      export-filename="products"
      :search-placeholder="t('products.searchPlaceholder')"
    />

    <ProductFormSheet
      v-model:open="sheetOpen"
      :editing="editingProduct"
      :categories="categoryOptions"
      :on-submit-payload="handleSubmit"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
