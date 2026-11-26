<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import type { ColumnDef } from '@tanstack/vue-table'
import { CheckCircle2, Pencil, Plus, PowerOff, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, defineAction, useActionRunner } from '@/components/action'
import PageHeader from '@/components/PageHeader.vue'
import {
  actionsColumn,
  DataTableRoot,
  dateTimeColumn,
  indexColumn,
  selectionColumn,
  textColumn,
  textInputColumn,
  toggleColumn,
  useBulkActions,
  useResourceTable,
  type AdminTableFeatures,
  type TableBulkAction,
  type TableEmptyStateConfig,
  type TableFilterConfig,
  type TableTabConfig,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { useResourceMutations } from '@/composables/useResourceMutations'
import CategoryFormDialog from '@/features/categories/CategoryFormDialog.vue'
import { categoriesApi, type CategoryItem, type CategoryPayload } from '@/features/categories/api'

const { t } = useI18n()

const formOpen = shallowRef(false)
const editingCategory = shallowRef<CategoryItem | null>(null)

const parentOptionsQuery = useQuery({
  queryKey: ['categories', 'options'] as const,
  queryFn: ({ signal }) => categoriesApi.list({ page: 1, pageSize: 100 }, signal),
})

const { createMutation, patchMutation, deleteMutation } = useResourceMutations<
  CategoryItem,
  CategoryPayload,
  Partial<CategoryPayload>
>({
  resource: 'categories',
  extraInvalidateKeys: [['products'], ['overview']],
  createFn: categoriesApi.create,
  patchFn: categoriesApi.patch,
  deleteFn: categoriesApi.remove,
  messages: () => ({
    created: t('categories.messages.created'),
    updated: t('categories.messages.updated'),
    deleted: t('categories.messages.deleted'),
  }),
})

// eslint-disable-next-line typescript/no-explicit-any
const columns = computed<ColumnDef<AdminTableFeatures, CategoryItem, any>[]>(() => [
  selectionColumn<CategoryItem>(
    () => t('table.selectAll'),
    () => t('table.selectRow'),
  ),
  indexColumn<CategoryItem>(),
  textColumn<CategoryItem, string>({
    accessorKey: 'name',
    header: () => t('categories.columns.name'),
    sortable: true,
    minSize: 180,
    copyable: { format: (row) => row.slug, mode: 'hover' },
    description: (row) => row.slug,
  }),
  textColumn<CategoryItem, string | null>({
    accessorKey: 'parentName',
    header: () => t('categories.columns.parentName'),
    badge: { variant: 'outline' },
    placeholder: t('categories.rootLevel'),
  }),
  textColumn<CategoryItem, number>({
    accessorKey: 'productCount',
    header: () => t('categories.columns.productCount'),
    sortable: true,
    numeric: true,
    align: 'end',
    format: (val) => t('categories.productUnit', { count: Number(val ?? 0) }),
    summarizers: [
      {
        id: 'totalProducts',
        type: 'sum',
        accessor: (row) => row.productCount,
      },
    ],
  }),
  textInputColumn<CategoryItem, number>({
    accessorKey: 'sortOrder',
    header: () => t('categories.columns.sortOrder'),
    sortable: true,
    type: 'number',
    min: 0,
    max: 9999,
    validate: (val) => (/^\d+$/.test(val) ? null : t('table.editable.mustBeNonNegativeInt')),
    onUpdate: async (item, next) => {
      await patchMutation.mutateAsync({
        id: item.id,
        data: { sortOrder: Number(next) },
      })
    },
  }),
  toggleColumn<CategoryItem, boolean>({
    accessorKey: 'isActive',
    header: () => t('categories.columns.isActive'),
    onUpdate: async (item, next) => {
      await patchMutation.mutateAsync({
        id: item.id,
        data: { isActive: next },
      })
    },
  }),
  dateTimeColumn<CategoryItem, string>({
    accessorKey: 'updatedAt',
    header: () => t('categories.columns.updatedAt'),
    sortable: true,
    since: true,
  }),
  actionsColumn<CategoryItem>({
    header: () => t('categories.columns.actions'),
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
  resource: 'categories',
  columns,
  fetcher: categoriesApi.list,
  initialSort: [{ id: 'sortOrder', desc: false }],
  defaultColumnOrder: ['name', 'parentName', 'productCount', 'sortOrder', 'isActive', 'updatedAt'],
})

const actionRunner = useActionRunner<CategoryItem>()

const deleteAction = defineAction<CategoryItem>({
  key: 'delete',
  label: () => t('actions.delete'),
  icon: Trash2,
  variant: 'destructive',
  requiresConfirmation: true,
  confirmTitle: () => t('categories.deleteTitle'),
  confirmDescription: (item) => t('categories.deleteDesc', { name: item.name }),
  handler: async (item) => {
    await deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulk = useBulkActions({
  resource: 'categories',
  extraInvalidateKeys: [['products'], ['overview']],
  onCompleted: () => list.clearSelection(),
})

const tabs = computed<TableTabConfig[]>(() => [
  { key: 'all', label: t('categories.tabs.all') },
  { key: 'active', label: t('categories.tabs.active'), filterKey: 'isActive', value: 'true' },
  { key: 'inactive', label: t('categories.tabs.inactive'), filterKey: 'isActive', value: 'false' },
])

const filters = computed<TableFilterConfig[]>(() => [
  {
    kind: 'ternary',
    key: 'isActive',
    label: t('categories.facets.isActive'),
    mode: 'boolean',
    trueLabel: t('categories.facets.active'),
    falseLabel: t('categories.facets.inactive'),
  },
  {
    kind: 'ternary',
    key: 'parentId',
    label: t('categories.facets.parentId'),
    mode: 'nullable',
    trueLabel: t('categories.facets.childOnly'),
    falseLabel: t('categories.facets.rootOnly'),
  },
])

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: [
    {
      key: 'create',
      label: t('categories.createBtn'),
      icon: Plus,
      onClick: openCreate,
    },
  ],
}))

const bulkActions = computed<TableBulkAction[]>(() => [
  {
    key: 'enable',
    label: t('categories.bulk.enable'),
    icon: CheckCircle2,
    handler: async (ids) => {
      await bulk.runBatch('enable', ids, (id) =>
        categoriesApi.patch({ id, data: { isActive: true } }),
      )
    },
  },
  {
    key: 'disable',
    label: t('categories.bulk.disable'),
    icon: PowerOff,
    handler: async (ids) => {
      await bulk.runBatch('disable', ids, (id) =>
        categoriesApi.patch({ id, data: { isActive: false } }),
      )
    },
  },
  {
    key: 'delete',
    label: t('categories.bulk.delete'),
    icon: Trash2,
    variant: 'destructive',
    requireConfirm: true,
    handler: async (ids) => {
      await bulk.runBatch('delete', ids, (id) => categoriesApi.remove(id))
    },
  },
])

function openCreate() {
  editingCategory.value = null
  formOpen.value = true
}

function openEdit(item: CategoryItem) {
  editingCategory.value = item
  formOpen.value = true
}

async function handleSubmit(payload: CategoryPayload, editingId?: string) {
  if (editingId) {
    await patchMutation.mutateAsync({ id: editingId, data: payload })
  } else {
    await createMutation.mutateAsync(payload)
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="t('categories.title')" :description="t('categories.description')">
      <template #actions>
        <Button @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ t('categories.createBtn') }}
        </Button>
      </template>
    </PageHeader>

    <DataTableRoot
      :list="list"
      :tabs="tabs"
      :filters="filters"
      filters-layout="above-content-collapsible"
      :bulk-actions="bulkActions"
      :bulk-pending="bulk.isRunning.value"
      :empty-state="emptyState"
      :search-placeholder="t('categories.searchPlaceholder')"
    />

    <CategoryFormDialog
      v-model:open="formOpen"
      :editing="editingCategory"
      :parent-options="parentOptionsQuery.data.value?.items ?? []"
      :on-submit-payload="handleSubmit"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
