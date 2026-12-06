<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, Pencil, Plus, PowerOff, Trash2 } from '@lucide/vue'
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
import { PageHeader } from '@/components/layout'
import {
  ActionsColumn,
  DataTableRoot,
  DateTimeColumn,
  IndexColumn,
  NumberColumn,
  SelectionColumn,
  TableTab,
  TernaryFilter,
  TextColumn,
  TextInputColumn,
  ToggleColumn,
  useBulkActions,
  useResourceTable,
  type BulkAction,
  type TableColumnInput,
  type TableEmptyStateConfig,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { useCrudMutations } from '@/composables/useCrudMutations'
import { useFormOverlayState } from '@/composables/useFormOverlayState'
import { usePermissions } from '@/composables/usePermissions'
import { overviewKeys } from '@/features/overview/keys'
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
import {
  buildCategoryFormSchema,
  categoryFormSchema,
  toCategoryFormValues,
  toCategoryPayload,
  type CategoryFormValues,
} from './schemas'
import { m } from '@/paraglide/messages'

const { can } = usePermissions()

const canCreate = computed(() => can('create', 'categories'))
const {
  open: formOpen,
  editing: editingRecord,
  openCreate,
  openEdit,
  close: closeForm,
} = useFormOverlayState<CategoryItem>({
  canCreate: () => canCreate.value,
  canEdit: (item) => can('edit', 'categories', item),
})

const mutations = useCrudMutations<CategoryItem, CategoryPayload, Partial<CategoryPayload>>({
  keys: categoriesKeys,
  createFn: createCategory,
  updateFn: updateCategory,
  deleteFn: deleteCategory,
  extraInvalidateKeys: [productsKeys.all, overviewKeys.all],
  messages: () => ({
    created: m.categories_messages_created(),
    updated: m.categories_messages_updated(),
    deleted: m.categories_messages_deleted(),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<CategoryItem>())

const deleteAction = createDeleteAction<CategoryItem>({
  label: () => m.actions_delete(),
  confirmTitle: () => m.categories_delete_title(),
  confirmDescription: (item) => m.categories_delete_desc({ name: item.name }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulkActions = computed<BulkAction[]>(() => {
  if (!can('bulk', 'categories')) return []
  return [
    Action.make<readonly string[]>('enable')
      .label(() => m.categories_bulk_enable())
      .icon(CheckCircle2)
      .handler(async (ids) => {
        await bulk.runBatch('enable', ids, (id) => updateCategory(id, { isActive: true }))
      }),
    Action.make<readonly string[]>('disable')
      .label(() => m.categories_bulk_disable())
      .icon(PowerOff)
      .handler(async (ids) => {
        await bulk.runBatch('disable', ids, (id) => updateCategory(id, { isActive: false }))
      }),
    createBulkDeleteAction({
      label: () => m.categories_bulk_delete(),
      onDeleteIds: (ids) => bulk.runBatch('delete', ids, deleteCategory),
    }),
  ]
})

const columns = computed<readonly TableColumnInput<CategoryItem>[]>(() => [
  ...(bulkActions.value.length > 0 ? [SelectionColumn.make<CategoryItem>()] : []),
  IndexColumn.make<CategoryItem>(),
  TextColumn.make<CategoryItem, string>('name')
    .label(() => m.categories_columns_name())
    .sortable()
    .minSize(180)
    .copyable({ format: (row) => row.slug, mode: 'hover' })
    .description((row) => row.slug),
  TextColumn.make<CategoryItem, string | null>('parentName')
    .label(() => m.categories_columns_parent_name())
    .badge({ variant: 'outline' })
    .placeholder(() => m.categories_root_level()),
  NumberColumn.make<CategoryItem>('productCount')
    .label(() => m.categories_columns_product_count())
    .sortable()
    .format((val) => m.categories_product_unit({ count: val }))
    .summary(['sum']),
  TextInputColumn.make<CategoryItem, number>('sortOrder')
    .label(() => m.categories_columns_sort_order())
    .sortable()
    .inputType('number')
    .min(0)
    .max(9999)
    .disabled((row) => !can('edit', 'categories', row))
    .validate((val) => {
      if (!/^\d+$/.test(val)) return m.table_editable_must_be_non_negative_int()
      return Number(val) > 9999 ? m.validation_sort_max9999() : null
    })
    .onUpdate(async (item, next) => {
      await mutations.optimisticPatch({
        id: item.id,
        data: { sortOrder: Number(next) },
        successMessage: m.categories_messages_updated(),
        suppressErrorToast: true,
      })
    }),
  ToggleColumn.make<CategoryItem>('isActive')
    .label(() => m.categories_columns_is_active())
    .disabled((row) => !can('edit', 'categories', row))
    .onUpdate(async (item, next) => {
      await mutations.optimisticPatch({
        id: item.id,
        data: { isActive: next },
        successMessage: m.categories_messages_updated(),
        suppressErrorToast: true,
        undoData: { isActive: item.isActive },
      })
    }),
  DateTimeColumn.make<CategoryItem>('updatedAt')
    .label(() => m.categories_columns_updated_at())
    .sortable()
    .since(),
  ActionsColumn.make<CategoryItem>(() => m.categories_columns_actions()).actions([
    Action.make<CategoryItem>('edit')
      .label(() => m.actions_edit())
      .icon(Pencil)
      .visible((row) => can('edit', 'categories', row))
      .handler(openEdit),
    Action.make<CategoryItem>('delete')
      .label(() => m.actions_delete())
      .icon(Trash2)
      .grouped()
      .variant('destructive')
      .visible((row) => can('delete', 'categories', row))
      .handler((item) => actionRunner.trigger(deleteAction, item)),
  ]),
])

const list = useResourceTable<CategoryItem>({
  resource: 'categories',
  columns,
  buildListQueryKey: categoriesKeys.list,
  fetcher: fetchCategories,
  initialSort: [{ id: 'sortOrder', desc: false }],
  defaultColumnOrder: ['name', 'parentName', 'productCount', 'sortOrder', 'isActive', 'updatedAt'],
})

const bulk = useBulkActions({
  resource: 'categories',
  invalidate: mutations.invalidateAll,
  onCompleted: (summary) => {
    if (summary.succeededIds.length > 0) {
      list.pruneSelection(summary.succeededIds)
    }
  },
})

const tabs = [
  TableTab.make('all').label(() => m.categories_tabs_all()),
  TableTab.make('active')
    .label(() => m.categories_tabs_active())
    .filter('isActive', 'true'),
  TableTab.make('inactive')
    .label(() => m.categories_tabs_inactive())
    .filter('isActive', 'false'),
]

const filters = [
  TernaryFilter.make('isActive')
    .label(() => m.categories_facets_is_active())
    .trueLabel(() => m.categories_facets_active())
    .falseLabel(() => m.categories_facets_inactive()),
  TernaryFilter.make('parentId')
    .label(() => m.categories_facets_parent_id())
    .nullable()
    .trueLabel(() => m.categories_facets_child_only())
    .falseLabel(() => m.categories_facets_root_only()),
]

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: canCreate.value
    ? [
        {
          key: 'create',
          label: m.categories_create_btn(),
          icon: Plus,
          onClick: openCreate,
        },
      ]
    : [],
}))

const parentOptionsQuery = useQuery(categoriesQueries.select({ enabled: formOpen }))
const availableParents = computed(() =>
  (parentOptionsQuery.data.value ?? []).filter((cat) => cat.id !== editingRecord.value?.id),
)

const formSchema = buildCategoryFormSchema(availableParents)
const formDefaultValues = computed(() => toCategoryFormValues(editingRecord.value))
const formTitle = computed(() =>
  editingRecord.value
    ? m.categories_form_edit_title({ name: editingRecord.value.name })
    : m.categories_form_create_title(),
)

async function handleFormSubmit(values: FormValues) {
  const payload = toCategoryPayload(values as CategoryFormValues)
  await mutations.submitRecord(payload, editingRecord.value?.id)
  closeForm()
}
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
      :bulk-actions="bulkActions"
      :bulk-pending="bulk.isRunning.value"
      :bulk-progress="bulk.progress.value"
      :server-export="{ filename: 'categories' }"
      :empty-state="emptyState"
      :search-placeholder="m.categories_search_placeholder()"
    />

    <FormOverlay
      v-model:open="formOpen"
      :form-key="editingRecord?.id ?? 'create'"
      :operation="editingRecord ? 'edit' : 'create'"
      :title="formTitle"
      :description="m.categories_form_description()"
      :options="{ presentation: 'dialog', size: 'lg', scrollable: 'body', responsive: 'drawer' }"
      :schema="formSchema"
      :default-values="formDefaultValues"
      :validation-schema="categoryFormSchema"
      :submit-label="m.actions_save()"
      :on-submit="handleFormSubmit"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
