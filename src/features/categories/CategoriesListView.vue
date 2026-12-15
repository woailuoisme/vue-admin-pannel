<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, Pencil, Plus, PowerOff, Trash2 } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { ActionModalHost, createBulkDeleteAction, defineAction } from '@/components/action'
import { FormOverlay } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DataTableRoot, defineColumns, tableTab, ternaryFilter } from '@/components/table'
import { Button } from '@/components/ui/button'
import { useCrudResource } from '@/composables/useCrudResource'
import { overviewKeys } from '@/features/overview/api'
import { productsKeys } from '@/features/products/api'
import {
  categoriesKeys,
  categoriesQueries,
  createCategory,
  deleteCategory,
  fetchCategories,
  updateCategory,
  type CategoryItem,
  type CategoryPayload,
} from './api'
import CategoryForm from './CategoryForm.vue'
import { toCategoryFormValues, toCategoryPayload, type CategoryFormValues } from './schemas'
import { m } from '@/paraglide/messages'

const {
  canCreate,
  formOpen,
  editingRecord,
  openCreate,
  formDefaultValues,
  handleFormSubmit,
  formOverlayProps,
  bulkProps,
  actionRunner,
  list,
  emptyState,
} = useCrudResource<CategoryItem, CategoryFormValues, CategoryPayload, Partial<CategoryPayload>>({
  resource: 'categories',
  keys: categoriesKeys,
  fetcher: fetchCategories,
  createButtonLabel: () => m.categories_create_btn(),
  mutations: {
    createFn: createCategory,
    updateFn: updateCategory,
    deleteFn: deleteCategory,
    extraInvalidateKeys: [productsKeys.all, overviewKeys.all],
    messages: () => ({
      created: m.categories_messages_created(),
      updated: m.categories_messages_updated(),
      deleted: m.categories_messages_deleted(),
    }),
  },
  delete: {
    confirmTitle: () => m.categories_delete_title(),
    confirmDescription: (item) => m.categories_delete_desc({ name: item.name }),
  },
  bulkActions: ({ runBatch }) => [
    defineAction<readonly string[]>({
      key: 'enable',
      label: () => m.categories_bulk_enable(),
      icon: CheckCircle2,
      handler: async (ids) => {
        await runBatch('enable', ids, (id) => updateCategory(id, { isActive: true }))
      },
    }),
    defineAction<readonly string[]>({
      key: 'disable',
      label: () => m.categories_bulk_disable(),
      icon: PowerOff,
      handler: async (ids) => {
        await runBatch('disable', ids, (id) => updateCategory(id, { isActive: false }))
      },
    }),
    createBulkDeleteAction({
      label: () => m.categories_bulk_delete(),
      onDeleteIds: (ids) => runBatch('delete', ids, deleteCategory),
    }),
  ],
  table: {
    initialSort: [{ id: 'sortOrder', desc: false }],
    defaultColumnOrder: ['name', 'parentName', 'productCount', 'sortOrder', 'isActive', 'updatedAt'],
    columns: ({ can, openEdit, triggerDelete, optimisticPatch, hasBulkActions }) =>
      defineColumns<CategoryItem>((col) => [
        ...(hasBulkActions ? [col.selection()] : []),
        col.index(),
        col.text('name', {
          label: () => m.categories_columns_name(),
          sortable: true,
          minSize: 180,
          copyable: { format: (row) => row.slug, mode: 'hover' },
          description: (row) => row.slug,
        }),
        col.text('parentName', {
          label: () => m.categories_columns_parent_name(),
          badge: { variant: 'outline' },
          placeholder: () => m.categories_root_level(),
        }),
        col.number('productCount', {
          label: () => m.categories_columns_product_count(),
          sortable: true,
          format: (val) => m.categories_product_unit({ count: val }),
          summary: ['sum'],
        }),
        col.textInput('sortOrder', {
          label: () => m.categories_columns_sort_order(),
          sortable: true,
          inputType: 'number',
          min: 0,
          max: 9999,
          disabled: (row) => !can('edit', 'categories', row),
          validate: (val) => {
            if (!/^\d+$/.test(val)) return m.table_editable_must_be_non_negative_int()
            return Number(val) > 9999 ? m.validation_max_value({ max: 9999 }) : null
          },
          onUpdate: async (item, next) => {
            await optimisticPatch({
              id: item.id,
              data: { sortOrder: Number(next) },
              successMessage: m.categories_messages_updated(),
              suppressErrorToast: true,
            })
          },
        }),
        col.toggle('isActive', {
          label: () => m.categories_columns_is_active(),
          disabled: (row) => !can('edit', 'categories', row),
          onUpdate: async (item, next) => {
            await optimisticPatch({
              id: item.id,
              data: { isActive: next },
              successMessage: m.categories_messages_updated(),
              suppressErrorToast: true,
              undoData: { isActive: item.isActive },
            })
          },
        }),
        col.dateTime('updatedAt', {
          label: () => m.categories_columns_updated_at(),
          sortable: true,
          since: true,
        }),
        col.actions({
          label: () => m.categories_columns_actions(),
          actions: [
            defineAction<CategoryItem>({
              key: 'edit',
              label: () => m.actions_edit(),
              icon: Pencil,
              visible: (row) => can('edit', 'categories', row),
              handler: openEdit,
            }),
            defineAction<CategoryItem>({
              key: 'delete',
              label: () => m.actions_delete(),
              icon: Trash2,
              grouped: true,
              variant: 'destructive',
              visible: (row) => can('delete', 'categories', row),
              handler: triggerDelete,
            }),
          ],
        }),
      ]),
  },
  form: {
    toValues: toCategoryFormValues,
    toPayload: toCategoryPayload,
    createTitle: () => m.categories_form_create_title(),
    editTitle: (item) => m.categories_form_edit_title({ name: item.name }),
  },
})

const tabs = [
  tableTab('all', { label: () => m.categories_tabs_all() }),
  tableTab('active', {
    label: () => m.categories_tabs_active(),
    filterKey: 'isActive',
    value: 'true',
  }),
  tableTab('inactive', {
    label: () => m.categories_tabs_inactive(),
    filterKey: 'isActive',
    value: 'false',
  }),
]

const filters = [
  ternaryFilter('isActive', {
    label: () => m.categories_facets_is_active(),
    trueLabel: () => m.categories_facets_active(),
    falseLabel: () => m.categories_facets_inactive(),
  }),
  ternaryFilter('parentId', {
    label: () => m.categories_facets_parent_id(),
    mode: 'nullable',
    trueLabel: () => m.categories_facets_child_only(),
    falseLabel: () => m.categories_facets_root_only(),
  }),
]

const parentOptionsQuery = useQuery(categoriesQueries.select({ enabled: formOpen }))
const availableParents = computed(() =>
  (parentOptionsQuery.data.value ?? []).filter((cat) => cat.id !== editingRecord.value?.id),
)
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader :title="m.categories_title()" :description="m.categories_description()">
      <template #actions>
        <Button v-if="canCreate" type="button" @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ m.categories_create_btn() }}
        </Button>
      </template>
    </PageHeader>

    <DataTableRoot
      :list="list"
      :tabs="tabs"
      :filters="filters"
      filters-layout="above-content"
      v-bind="bulkProps"
      :server-export="{ filename: 'categories' }"
      :empty-state="emptyState"
      :search-placeholder="m.categories_search_placeholder()"
    />

    <FormOverlay
      v-model:open="formOpen"
      v-bind="formOverlayProps"
      :description="m.categories_form_description()"
      :options="{ presentation: 'dialog', size: 'lg', scrollable: 'body', responsive: 'drawer' }"
    >
      <CategoryForm
        :default-values="formDefaultValues"
        :operation="formOverlayProps.operation"
        :available-parents="availableParents"
        :on-submit="handleFormSubmit"
      />
    </FormOverlay>

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
