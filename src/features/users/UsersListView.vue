<script setup lang="ts">
import { computed } from 'vue'
import { Ban, Pencil, Plus, ShieldAlert, ShieldCheck, Trash2 } from '@lucide/vue'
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
  CheckboxColumn,
  DataTableRoot,
  DateTimeColumn,
  SelectFilter,
  SelectionColumn,
  StatusColumn,
  TableTab,
  TernaryFilter,
  TextColumn,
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
import { createUser, deleteUser, fetchUsers, updateUser, usersKeys, type UserItem, type UserPayload } from './api'
import { buildUserFormSchema, toUserFormValues, toUserPayload, userFormSchema, type UserFormValues } from './schemas'
import { USER_ROLE_CATALOG, USER_STATUS_CATALOG } from './status'

const { t } = useI18n()
const { can } = usePermissions()

const canCreate = computed(() => can('create', 'users'))
const {
  open: formOpen,
  editing: editingRecord,
  openCreate,
  openEdit,
  close: closeForm,
} = useFormOverlayState<UserItem>({
  canCreate: () => canCreate.value,
  canEdit: (item) => can('edit', 'users', item),
})

const mutations = useCrudMutations<UserItem, UserPayload, Partial<UserPayload>>({
  keys: usersKeys,
  createFn: createUser,
  updateFn: updateUser,
  deleteFn: deleteUser,
  extraInvalidateKeys: [overviewKeys.all],
  messages: () => ({
    created: t('users.messages.created'),
    updated: t('users.messages.updated'),
    deleted: t('users.messages.deleted'),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<UserItem>())

const deleteAction = createDeleteAction<UserItem>({
  label: () => t('actions.delete'),
  confirmTitle: () => t('users.deleteTitle'),
  confirmDescription: (item) => t('users.deleteDesc', { name: item.name }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulkActions = computed<BulkAction[]>(() => {
  if (!can('bulk', 'users')) return []
  return [
    Action.make<readonly string[]>('activate')
      .label(() => t('users.bulk.activate'))
      .icon(ShieldCheck)
      .handler(async (ids) => {
        await bulk.runBatch('activate', ids, (id) => updateUser(id, { status: 'active' }))
      }),
    Action.make<readonly string[]>('ban')
      .label(() => t('users.bulk.ban'))
      .icon(ShieldAlert)
      .requiresConfirmation()
      .handler(async (ids) => {
        await bulk.runBatch('ban', ids, (id) => updateUser(id, { status: 'banned' }))
      }),
    createBulkDeleteAction({
      label: () => t('users.bulk.delete'),
      onDeleteIds: (ids) => bulk.runBatch('delete', ids, deleteUser),
    }),
  ]
})

const columns = computed<readonly TableColumnInput<UserItem>[]>(() => [
  ...(bulkActions.value.length > 0 ? [SelectionColumn.make<UserItem>()] : []),
  TextColumn.make<UserItem, string>('name')
    .label(() => t('users.columns.name'))
    .minSize(200)
    .leading({
      circular: true,
      fallback: (val) =>
        String(val ?? '')
          .slice(0, 1)
          .toUpperCase(),
    })
    .copyable({ format: (row) => row.email, mode: 'hover' })
    .description((row) => row.email),
  StatusColumn.make<UserItem, UserItem['role']>('role')
    .label(() => t('users.columns.role'))
    .options(USER_ROLE_CATALOG.toColumnOptions()),
  StatusColumn.make<UserItem, UserItem['status']>('status')
    .label(() => t('users.columns.status'))
    .options(USER_STATUS_CATALOG.toColumnOptions()),
  CheckboxColumn.make<UserItem>('emailVerified')
    .label(() => t('users.columns.emailVerified'))
    .disabled((row) => !can('edit', 'users', row))
    .ariaLabel((row) => `${row.name} - ${t('users.columns.emailVerified')}`)
    .tooltip((row) => (row.emailVerified ? t('users.verified.true') : t('users.verified.false')))
    .onUpdate(async (item, next) => {
      await mutations.optimisticPatch({
        id: item.id,
        data: { emailVerified: next },
        suppressErrorToast: true,
      })
    }),
  DateTimeColumn.make<UserItem>('lastLoginAt')
    .label(() => t('users.columns.lastLoginAt'))
    .sortable()
    .since()
    .placeholder(() => t('table.ternary.blank')),
  ActionsColumn.make<UserItem>(() => t('users.columns.actions')).actions([
    Action.make<UserItem>('edit')
      .label(() => t('actions.edit'))
      .icon(Pencil)
      .visible((row) => can('edit', 'users', row))
      .handler(openEdit),
    Action.make<UserItem>('toggleBan')
      .label((item) => (item.status === 'active' ? t('users.banAction') : t('users.unbanAction')))
      .icon(Ban)
      .grouped()
      .visible((row) => can('edit', 'users', row))
      .handler(async (item) => {
        const prevStatus = item.status
        const nextStatus = prevStatus === 'active' ? 'banned' : 'active'
        try {
          await mutations.optimisticPatch({
            id: item.id,
            data: { status: nextStatus },
            successMessage: t('users.messages.updated'),
            undoData: { status: prevStatus },
          })
        } catch {
          // 错误提示与快照回滚已在 useCrudMutations 内处理
        }
      }),
    Action.make<UserItem>('delete')
      .label(() => t('actions.delete'))
      .icon(Trash2)
      .grouped()
      .variant('destructive')
      .visible((row) => can('delete', 'users', row))
      .handler((item) => actionRunner.trigger(deleteAction, item)),
  ]),
])

const list = useResourceTable<UserItem>({
  resource: 'users',
  columns,
  buildListQueryKey: usersKeys.list,
  fetcher: fetchUsers,
  initialSort: [{ id: 'createdAt', desc: true }],
  defaultStriped: true,
  defaultColumnOrder: ['name', 'role', 'status', 'emailVerified', 'lastLoginAt'],
})

const bulk = useBulkActions({
  resource: 'users',
  invalidate: mutations.invalidateAll,
  onCompleted: (summary) => {
    if (summary.succeededIds.length > 0) {
      list.pruneSelection(summary.succeededIds)
    }
  },
})

const tabs = computed(() => [
  TableTab.make('all').label(() => t('users.tabs.all')),
  TableTab.make('admin')
    .label(() => t('users.tabs.admin'))
    .filter('role', 'admin'),
  TableTab.make('viewer')
    .label(() => t('users.tabs.viewer'))
    .filter('role', 'viewer'),
  TableTab.make('banned')
    .label(() => t('users.tabs.banned'))
    .filter('status', 'banned'),
])

const filters = computed(() => [
  SelectFilter.make('role')
    .label(() => t('users.facets.role'))
    .options(USER_ROLE_CATALOG.toLazyFilterOptions()),
  SelectFilter.make('status')
    .label(() => t('users.facets.status'))
    .options(USER_STATUS_CATALOG.toLazyFilterOptions()),
  TernaryFilter.make('emailVerified')
    .label(() => t('users.facets.emailVerified'))
    .trueLabel(() => t('users.verified.true'))
    .falseLabel(() => t('users.verified.false')),
  TernaryFilter.make('lastLoginAt')
    .label(() => t('users.columns.lastLoginAt'))
    .nullable(),
])

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: canCreate.value
    ? [
        {
          key: 'create',
          label: t('users.createBtn'),
          icon: Plus,
          onClick: openCreate,
        },
      ]
    : [],
}))

const formSchema = computed(() => buildUserFormSchema(t))
const formDefaultValues = computed(() => toUserFormValues(editingRecord.value))
const formTitle = computed(() =>
  editingRecord.value ? t('users.form.editTitle', { name: editingRecord.value.name }) : t('users.form.createTitle'),
)
const formSubmitLabel = computed(() =>
  editingRecord.value ? t('users.form.updateSubmit') : t('users.form.createSubmit'),
)

async function handleFormSubmit(values: FormValues) {
  const payload = toUserPayload(values as UserFormValues)
  await mutations.submitRecord(payload, editingRecord.value?.id)
  closeForm()
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader :title="t('users.title')" :description="t('users.description')">
      <template #actions>
        <Button v-if="canCreate" type="button" @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ t('users.createBtn') }}
        </Button>
      </template>
    </PageHeader>

    <DataTableRoot
      :list="list"
      :tabs="tabs"
      :filters="filters"
      :bulk-actions="bulkActions"
      :bulk-pending="bulk.isRunning.value"
      :bulk-progress="bulk.progress.value"
      :server-export="{ filename: 'users' }"
      :empty-state="emptyState"
      :search-placeholder="t('users.searchPlaceholder')"
    />

    <FormOverlay
      v-model:open="formOpen"
      :form-key="editingRecord?.id ?? 'create'"
      :operation="editingRecord ? 'edit' : 'create'"
      :title="formTitle"
      :description="t('users.form.description')"
      :options="{ presentation: 'dialog', size: 'lg', scrollable: 'body', responsive: 'drawer' }"
      :schema="formSchema"
      :default-values="formDefaultValues"
      :validation-schema="userFormSchema"
      :submit-label="formSubmitLabel"
      :on-submit="handleFormSubmit"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
