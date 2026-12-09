<script setup lang="ts">
import { Ban, Pencil, Plus, ShieldAlert, ShieldCheck, Trash2 } from '@lucide/vue'
import { ActionModalHost, createBulkDeleteAction, defineAction } from '@/components/action'
import { FormOverlay } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DataTableRoot, defineColumns, selectFilter, tableTab, ternaryFilter } from '@/components/table'
import { Button } from '@/components/ui/button'
import { useCrudResource } from '@/composables/useCrudResource'
import { overviewKeys } from '@/features/overview/api'
import { createUser, deleteUser, fetchUsers, updateUser, usersKeys, type UserItem, type UserPayload } from './api'
import UserForm from './UserForm.vue'
import { toUserFormValues, toUserPayload, type UserFormValues } from './schemas'
import { USER_ROLE_CATALOG, USER_STATUS_CATALOG } from './status'
import { m } from '@/paraglide/messages'

const {
  canCreate,
  formOpen,
  openCreate,
  formDefaultValues,
  handleFormSubmit,
  formOverlayProps,
  bulkProps,
  actionRunner,
  list,
  emptyState,
} = useCrudResource<UserItem, UserFormValues, UserPayload, Partial<UserPayload>>({
  resource: 'users',
  keys: usersKeys,
  fetcher: fetchUsers,
  createButtonLabel: () => m.users_create_btn(),
  mutations: {
    createFn: createUser,
    updateFn: updateUser,
    deleteFn: deleteUser,
    extraInvalidateKeys: [overviewKeys.all],
    messages: () => ({
      created: m.users_messages_created(),
      updated: m.users_messages_updated(),
      deleted: m.users_messages_deleted(),
    }),
  },
  delete: {
    confirmTitle: () => m.users_delete_title(),
    confirmDescription: (item) => m.users_delete_desc({ name: item.name }),
  },
  bulkActions: ({ runBatch }) => [
    defineAction<readonly string[]>({
      key: 'activate',
      label: () => m.users_bulk_activate(),
      icon: ShieldCheck,
      handler: async (ids) => {
        await runBatch('activate', ids, (id) => updateUser(id, { status: 'active' }))
      },
    }),
    defineAction<readonly string[]>({
      key: 'ban',
      label: () => m.users_bulk_ban(),
      icon: ShieldAlert,
      requiresConfirmation: true,
      handler: async (ids) => {
        await runBatch('ban', ids, (id) => updateUser(id, { status: 'banned' }))
      },
    }),
    createBulkDeleteAction({
      label: () => m.users_bulk_delete(),
      onDeleteIds: (ids) => runBatch('delete', ids, deleteUser),
    }),
  ],
  table: {
    initialSort: [{ id: 'createdAt', desc: true }],
    defaultStriped: true,
    defaultColumnOrder: ['name', 'role', 'status', 'emailVerified', 'lastLoginAt'],
    columns: ({ can, openEdit, triggerDelete, optimisticPatch, hasBulkActions }) =>
      defineColumns<UserItem>((col) => [
        ...(hasBulkActions ? [col.selection()] : []),
        col.text('name', {
          label: () => m.users_columns_name(),
          minSize: 200,
          leading: {
            circular: true,
            fallback: (val) =>
              String(val ?? '')
                .slice(0, 1)
                .toUpperCase(),
          },
          copyable: { format: (row) => row.email, mode: 'hover' },
          description: (row) => row.email,
        }),
        col.status('role', {
          label: () => m.users_columns_role(),
          options: USER_ROLE_CATALOG.toColumnOptions(),
        }),
        col.status('status', {
          label: () => m.users_columns_status(),
          options: USER_STATUS_CATALOG.toColumnOptions(),
        }),
        col.checkbox('emailVerified', {
          label: () => m.users_columns_email_verified(),
          disabled: (row) => !can('edit', 'users', row),
          ariaLabel: (row) => `${row.name} - ${m.users_columns_email_verified()}`,
          tooltip: (row) => (row.emailVerified ? m.users_verified_true() : m.users_verified_false()),
          onUpdate: async (item, next) => {
            await optimisticPatch({
              id: item.id,
              data: { emailVerified: next },
              suppressErrorToast: true,
            })
          },
        }),
        col.dateTime('lastLoginAt', {
          label: () => m.users_columns_last_login_at(),
          sortable: true,
          since: true,
          placeholder: () => m.table_ternary_blank(),
        }),
        col.actions({
          label: () => m.users_columns_actions(),
          actions: [
            defineAction<UserItem>({
              key: 'edit',
              label: () => m.actions_edit(),
              icon: Pencil,
              visible: (row) => can('edit', 'users', row),
              handler: openEdit,
            }),
            defineAction<UserItem>({
              key: 'toggleBan',
              label: (item) => (item.status === 'active' ? m.users_ban_action() : m.users_unban_action()),
              icon: Ban,
              grouped: true,
              visible: (row) => can('edit', 'users', row),
              handler: async (item) => {
                const prevStatus = item.status
                const nextStatus = prevStatus === 'active' ? 'banned' : 'active'
                try {
                  await optimisticPatch({
                    id: item.id,
                    data: { status: nextStatus },
                    successMessage: m.users_messages_updated(),
                    undoData: { status: prevStatus },
                  })
                } catch {
                  // 错误提示与快照回滚已在 useCrudMutations 内处理
                }
              },
            }),
            defineAction<UserItem>({
              key: 'delete',
              label: () => m.actions_delete(),
              icon: Trash2,
              grouped: true,
              variant: 'destructive',
              visible: (row) => can('delete', 'users', row),
              handler: triggerDelete,
            }),
          ],
        }),
      ]),
  },
  form: {
    toValues: toUserFormValues,
    toPayload: toUserPayload,
    createTitle: () => m.users_form_create_title(),
    editTitle: (item) => m.users_form_edit_title({ name: item.name }),
    createSubmitLabel: () => m.users_form_create_submit(),
    editSubmitLabel: () => m.users_form_update_submit(),
  },
})

const tabs = [
  tableTab('all', { label: () => m.users_tabs_all() }),
  tableTab('admin', { label: () => m.users_tabs_admin(), filterKey: 'role', value: 'admin' }),
  tableTab('viewer', { label: () => m.users_tabs_viewer(), filterKey: 'role', value: 'viewer' }),
  tableTab('banned', { label: () => m.users_tabs_banned(), filterKey: 'status', value: 'banned' }),
]

const filters = [
  selectFilter('role', {
    label: () => m.users_facets_role(),
    options: USER_ROLE_CATALOG.toLazyFilterOptions(),
  }),
  selectFilter('status', {
    label: () => m.users_facets_status(),
    options: USER_STATUS_CATALOG.toLazyFilterOptions(),
  }),
  ternaryFilter('emailVerified', {
    label: () => m.users_facets_email_verified(),
    trueLabel: () => m.users_verified_true(),
    falseLabel: () => m.users_verified_false(),
  }),
  ternaryFilter('lastLoginAt', {
    label: () => m.users_columns_last_login_at(),
    mode: 'nullable',
  }),
]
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
      v-bind="bulkProps"
      :server-export="{ filename: 'users' }"
      :empty-state="emptyState"
      :search-placeholder="m.users_search_placeholder()"
    />

    <FormOverlay
      v-model:open="formOpen"
      v-bind="formOverlayProps"
      :description="m.users_form_description()"
      :options="{ presentation: 'dialog', size: 'lg', scrollable: 'body', responsive: 'drawer' }"
    >
      <UserForm
        :default-values="formDefaultValues"
        :operation="formOverlayProps.operation"
        :on-submit="handleFormSubmit"
      />
    </FormOverlay>

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
