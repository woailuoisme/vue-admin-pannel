<script setup lang="ts">
import { computed } from 'vue'
import { Ban, Pencil, Plus, ShieldAlert, ShieldCheck, Trash2 } from '@lucide/vue'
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
import { m } from '@/paraglide/messages'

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
    created: m.users_messages_created(),
    updated: m.users_messages_updated(),
    deleted: m.users_messages_deleted(),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<UserItem>())

const deleteAction = createDeleteAction<UserItem>({
  label: () => m.actions_delete(),
  confirmTitle: () => m.users_delete_title(),
  confirmDescription: (item) => m.users_delete_desc({ name: item.name }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulkActions = computed<BulkAction[]>(() => {
  if (!can('bulk', 'users')) return []
  return [
    Action.make<readonly string[]>('activate')
      .label(() => m.users_bulk_activate())
      .icon(ShieldCheck)
      .handler(async (ids) => {
        await bulk.runBatch('activate', ids, (id) => updateUser(id, { status: 'active' }))
      }),
    Action.make<readonly string[]>('ban')
      .label(() => m.users_bulk_ban())
      .icon(ShieldAlert)
      .requiresConfirmation()
      .handler(async (ids) => {
        await bulk.runBatch('ban', ids, (id) => updateUser(id, { status: 'banned' }))
      }),
    createBulkDeleteAction({
      label: () => m.users_bulk_delete(),
      onDeleteIds: (ids) => bulk.runBatch('delete', ids, deleteUser),
    }),
  ]
})

const columns = computed<readonly TableColumnInput<UserItem>[]>(() => [
  ...(bulkActions.value.length > 0 ? [SelectionColumn.make<UserItem>()] : []),
  TextColumn.make<UserItem, string>('name')
    .label(() => m.users_columns_name())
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
    .label(() => m.users_columns_role())
    .options(USER_ROLE_CATALOG.toColumnOptions()),
  StatusColumn.make<UserItem, UserItem['status']>('status')
    .label(() => m.users_columns_status())
    .options(USER_STATUS_CATALOG.toColumnOptions()),
  CheckboxColumn.make<UserItem>('emailVerified')
    .label(() => m.users_columns_email_verified())
    .disabled((row) => !can('edit', 'users', row))
    .ariaLabel((row) => `${row.name} - ${m.users_columns_email_verified()}`)
    .tooltip((row) => (row.emailVerified ? m.users_verified_true() : m.users_verified_false()))
    .onUpdate(async (item, next) => {
      await mutations.optimisticPatch({
        id: item.id,
        data: { emailVerified: next },
        suppressErrorToast: true,
      })
    }),
  DateTimeColumn.make<UserItem>('lastLoginAt')
    .label(() => m.users_columns_last_login_at())
    .sortable()
    .since()
    .placeholder(() => m.table_ternary_blank()),
  ActionsColumn.make<UserItem>(() => m.users_columns_actions()).actions([
    Action.make<UserItem>('edit')
      .label(() => m.actions_edit())
      .icon(Pencil)
      .visible((row) => can('edit', 'users', row))
      .handler(openEdit),
    Action.make<UserItem>('toggleBan')
      .label((item) => (item.status === 'active' ? m.users_ban_action() : m.users_unban_action()))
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
            successMessage: m.users_messages_updated(),
            undoData: { status: prevStatus },
          })
        } catch {
          // 错误提示与快照回滚已在 useCrudMutations 内处理
        }
      }),
    Action.make<UserItem>('delete')
      .label(() => m.actions_delete())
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

const tabs = [
  TableTab.make('all').label(() => m.users_tabs_all()),
  TableTab.make('admin')
    .label(() => m.users_tabs_admin())
    .filter('role', 'admin'),
  TableTab.make('viewer')
    .label(() => m.users_tabs_viewer())
    .filter('role', 'viewer'),
  TableTab.make('banned')
    .label(() => m.users_tabs_banned())
    .filter('status', 'banned'),
]

const filters = [
  SelectFilter.make('role')
    .label(() => m.users_facets_role())
    .options(USER_ROLE_CATALOG.toLazyFilterOptions()),
  SelectFilter.make('status')
    .label(() => m.users_facets_status())
    .options(USER_STATUS_CATALOG.toLazyFilterOptions()),
  TernaryFilter.make('emailVerified')
    .label(() => m.users_facets_email_verified())
    .trueLabel(() => m.users_verified_true())
    .falseLabel(() => m.users_verified_false()),
  TernaryFilter.make('lastLoginAt')
    .label(() => m.users_columns_last_login_at())
    .nullable(),
]

const emptyState = computed<TableEmptyStateConfig>(() => ({
  actions: canCreate.value
    ? [
        {
          key: 'create',
          label: m.users_create_btn(),
          icon: Plus,
          onClick: openCreate,
        },
      ]
    : [],
}))

const formSchema = buildUserFormSchema()
const formDefaultValues = computed(() => toUserFormValues(editingRecord.value))
const formTitle = computed(() =>
  editingRecord.value ? m.users_form_edit_title({ name: editingRecord.value.name }) : m.users_form_create_title(),
)
const formSubmitLabel = computed(() =>
  editingRecord.value ? m.users_form_update_submit() : m.users_form_create_submit(),
)

async function handleFormSubmit(values: FormValues) {
  const payload = toUserPayload(values as UserFormValues)
  await mutations.submitRecord(payload, editingRecord.value?.id)
  closeForm()
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader :title="m.users_title()" :description="m.users_description()">
      <template #actions>
        <Button v-if="canCreate" type="button" @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ m.users_create_btn() }}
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
      :search-placeholder="m.users_search_placeholder()"
    />

    <FormOverlay
      v-model:open="formOpen"
      :form-key="editingRecord?.id ?? 'create'"
      :operation="editingRecord ? 'edit' : 'create'"
      :title="formTitle"
      :description="m.users_form_description()"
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
