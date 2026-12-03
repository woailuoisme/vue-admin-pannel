<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, Pencil, Plus, PowerOff, Trash2 } from '@lucide/vue'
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
import PageHeader from '@/components/PageHeader.vue'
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

const { t } = useI18n()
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
    created: t('categories.messages.created'),
    updated: t('categories.messages.updated'),
    deleted: t('categories.messages.deleted'),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<CategoryItem>())

const deleteAction = createDeleteAction<CategoryItem>({
  label: () => t('actions.delete'),
  confirmTitle: () => t('categories.deleteTitle'),
  confirmDescription: (item) => t('categories.deleteDesc', { name: item.name }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulkActions = computed<BulkAction[]>(() => {
  if (!can('bulk', 'categories')) return []
  return [
    Action.make<readonly string[]>('enable')
      .label(() => t('categories.bulk.enable'))
      .icon(CheckCircle2)
      .handler(async (ids) => {
        await bulk.runBatch('enable', ids, (id) => updateCategory(id, { isActive: true }))
      }),
    Action.make<readonly string[]>('disable')
      .label(() => t('categories.bulk.disable'))
      .icon(PowerOff)
      .handler(async (ids) => {
        await bulk.runBatch('disable', ids, (id) => updateCategory(id, { isActive: false }))
      }),
    createBulkDeleteAction({
      label: () => t('categories.bulk.delete'),
      onDeleteIds: (ids) => bulk.runBatch('delete', ids, deleteCategory),
    }),
  ]
})

const columns = computed<readonly TableColumnInput<CategoryItem>[]>(() => [
  ...(bulkActions.value.length > 0 ? [SelectionColumn.make<CategoryItem>()] : []),
  IndexColumn.make<CategoryItem>(),
  TextColumn.make<CategoryItem, string>('name')
    .label(() => t('categories.columns.name'))
    .sortable()
    .minSize(180)
    .copyable({ format: (row) => row.slug, mode: 'hover' })
    .description((row) => row.slug),
  TextColumn.make<CategoryItem, string | null>('parentName')
    .label(() => t('categories.columns.parentName'))
    .badge({ variant: 'outline' })
    .placeholder(() => t('categories.rootLevel')),
  NumberColumn.make<CategoryItem>('productCount')
    .label(() => t('categories.columns.productCount'))
    .sortable()
    .format((val) => t('categories.productUnit', { count: val }))
    .summary(['sum']),
  TextInputColumn.make<CategoryItem, number>('sortOrder')
    .label(() => t('categories.columns.sortOrder'))
    .sortable()
    .inputType('number')
    .min(0)
    .max(9999)
    .disabled((row) => !can('edit', 'categories', row))
    .validate((val) => {
      if (!/^\d+$/.test(val)) return t('table.editable.mustBeNonNegativeInt')
      return Number(val) > 9999 ? t('validation.sortMax9999') : null
    })
    .onUpdate(async (item, next) => {
      await mutations.optimisticPatch({
        id: item.id,
        data: { sortOrder: Number(next) },
        successMessage: t('categories.messages.updated'),
        suppressErrorToast: true,
      })
    }),
  ToggleColumn.make<CategoryItem>('isActive')
    .label(() => t('categories.columns.isActive'))
    .disabled((row) => !can('edit', 'categories', row))
    .onUpdate(async (item, next) => {
      await mutations.optimisticPatch({
        id: item.id,
        data: { isActive: next },
        successMessage: t('categories.messages.updated'),
        suppressErrorToast: true,
        undoData: { isActive: item.isActive },
      })
    }),
  DateTimeColumn.make<CategoryItem>('updatedAt')
    .label(() => t('categories.columns.updatedAt'))
    .sortable()
    .since(),
  ActionsColumn.make<CategoryItem>(() => t('categories.columns.actions')).actions([
    Action.make<CategoryItem>('edit')
      .label(() => t('actions.edit'))
      .icon(Pencil)
      .visible((row) => can('edit', 'categories', row))
      .handler(openEdit),
    Action.make<CategoryItem>('delete')
      .label(() => t('actions.delete'))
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

const tabs = computed(() => [
  TableTab.make('all').label(() => t('categories.tabs.all')),
  TableTab.make('active')
    .label(() => t('categories.tabs.active'))
    .filter('isActive', 'true'),
  TableTab.make('inactive')
    .label(() => t('categories.tabs.inactive'))
    .filter('isActive', 'false'),
])

const filters = computed(() => [
  TernaryFilter.make('isActive')
    .label(() => t('categories.facets.isActive'))
    .trueLabel(() => t('categories.facets.active'))
    .falseLabel(() => t('categories.facets.inactive')),
  TernaryFilter.make('parentId')
    .label(() => t('categories.facets.parentId'))
    .nullable()
    .trueLabel(() => t('categories.facets.childOnly'))
    .falseLabel(() => t('categories.facets.rootOnly')),
])

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: canCreate.value
    ? [
        {
          key: 'create',
          label: t('categories.createBtn'),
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

const formSchema = computed(() => buildCategoryFormSchema(t, availableParents))
const formDefaultValues = computed(() => toCategoryFormValues(editingRecord.value))
const formTitle = computed(() =>
  editingRecord.value
    ? t('categories.form.editTitle', { name: editingRecord.value.name })
    : t('categories.form.createTitle'),
)

async function handleFormSubmit(values: FormValues) {
  const payload = toCategoryPayload(values as CategoryFormValues)
  await mutations.submitRecord(payload, editingRecord.value?.id)
  closeForm()
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader :title="t('categories.title')" :description="t('categories.description')">
      <template #actions>
        <Button v-if="canCreate" type="button" @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ t('categories.createBtn') }}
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
      :search-placeholder="t('categories.searchPlaceholder')"
    />

    <FormOverlay
      v-model:open="formOpen"
      :form-key="editingRecord?.id ?? 'create'"
      :operation="editingRecord ? 'edit' : 'create'"
      :title="formTitle"
      :description="t('categories.form.description')"
      :options="{ presentation: 'dialog', size: 'lg', scrollable: 'body', responsive: 'drawer' }"
      :schema="formSchema"
      :default-values="formDefaultValues"
      :validation-schema="categoryFormSchema"
      :submit-label="t('actions.save')"
      :on-submit="handleFormSubmit"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
