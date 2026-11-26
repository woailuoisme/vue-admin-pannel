<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { ColumnDef } from '@tanstack/vue-table'
import { Ban, Pencil, Plus, ShieldAlert, ShieldCheck, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, defineAction, useActionRunner } from '@/components/action'
import PageHeader from '@/components/PageHeader.vue'
import {
  actionsColumn,
  checkboxColumn,
  DataTableRoot,
  dateTimeColumn,
  selectionColumn,
  textColumn,
  useBulkActions,
  useResourceTable,
  type AdminTableFeatures,
  type TableBulkAction,
  type TableFilterConfig,
  type TableTabConfig,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { useResourceMutations } from '@/composables/useResourceMutations'
import UserFormDialog from '@/features/users/UserFormDialog.vue'
import { usersApi, type UserItem, type UserPayload } from '@/features/users/api'

const { t } = useI18n()

const formOpen = shallowRef(false)
const editingUser = shallowRef<UserItem | null>(null)

const { createMutation, patchMutation, deleteMutation } = useResourceMutations<
  UserItem,
  UserPayload,
  Partial<UserPayload>
>({
  resource: 'users',
  extraInvalidateKeys: [['overview']],
  createFn: usersApi.create,
  patchFn: usersApi.patch,
  deleteFn: usersApi.remove,
  messages: () => ({
    created: t('users.messages.created'),
    updated: t('users.messages.updated'),
    deleted: t('users.messages.deleted'),
  }),
})

// eslint-disable-next-line typescript/no-explicit-any
const columns = computed<ColumnDef<AdminTableFeatures, UserItem, any>[]>(() => [
  selectionColumn<UserItem>(
    () => t('table.selectAll'),
    () => t('table.selectRow'),
  ),
  textColumn<UserItem, string>({
    accessorKey: 'name',
    header: () => t('users.columns.name'),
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
  textColumn<UserItem, UserItem['role']>({
    accessorKey: 'role',
    header: () => t('users.columns.role'),
    badge: {
      variant: (val) => (val === 'admin' ? 'default' : 'secondary'),
      label: (val) => t(`users.role.${val}`),
    },
  }),
  textColumn<UserItem, UserItem['status']>({
    accessorKey: 'status',
    header: () => t('users.columns.status'),
    statusDot: (val) => (val === 'active' ? 'success' : 'danger'),
    badge: {
      variant: (val) => (val === 'active' ? 'outline' : 'destructive'),
      label: (val) => t(`users.status.${val}`),
    },
  }),
  checkboxColumn<UserItem, boolean>({
    accessorKey: 'emailVerified',
    header: () => t('users.columns.emailVerified'),
    ariaLabel: (row) => `${row.name} - ${t('users.columns.emailVerified')}`,
    tooltip: (row) => (row.emailVerified ? t('users.verified.true') : t('users.verified.false')),
    onUpdate: async (item, next) => {
      await patchMutation.mutateAsync({
        id: item.id,
        data: { emailVerified: next },
      })
    },
  }),
  dateTimeColumn<UserItem, string | null>({
    accessorKey: 'lastLoginAt',
    header: () => t('users.columns.lastLoginAt'),
    sortable: true,
    since: true,
    placeholder: t('table.ternary.blank'),
  }),
  actionsColumn<UserItem>({
    header: () => t('users.columns.actions'),
    actions: [
      {
        key: 'edit',
        label: () => t('actions.edit'),
        icon: Pencil,
        onClick: (item) => openEdit(item),
      },
      {
        key: 'toggleBan',
        label: (item) => (item.status === 'active' ? t('users.banAction') : t('users.unbanAction')),
        icon: Ban,
        grouped: true,
        onClick: (item) => {
          patchMutation.mutate({
            id: item.id,
            data: {
              status: item.status === 'active' ? 'banned' : 'active',
            },
          })
        },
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
  resource: 'users',
  columns,
  fetcher: usersApi.list,
  initialSort: [{ id: 'createdAt', desc: true }],
  defaultStriped: true,
  defaultColumnOrder: ['name', 'role', 'status', 'emailVerified', 'lastLoginAt'],
})

const actionRunner = useActionRunner<UserItem>()

const deleteAction = defineAction<UserItem>({
  key: 'delete',
  label: () => t('actions.delete'),
  icon: Trash2,
  variant: 'destructive',
  requiresConfirmation: true,
  confirmTitle: () => t('users.deleteTitle'),
  confirmDescription: (item) => t('users.deleteDesc', { name: item.name }),
  handler: async (item) => {
    await deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulk = useBulkActions({
  resource: 'users',
  extraInvalidateKeys: [['overview']],
  onCompleted: () => list.clearSelection(),
})

const tabs = computed<TableTabConfig[]>(() => [
  { key: 'all', label: t('users.tabs.all') },
  { key: 'admin', label: t('users.tabs.admin'), filterKey: 'role', value: 'admin' },
  { key: 'viewer', label: t('users.tabs.viewer'), filterKey: 'role', value: 'viewer' },
  { key: 'banned', label: t('users.tabs.banned'), filterKey: 'status', value: 'banned' },
])

const filters = computed<TableFilterConfig[]>(() => [
  {
    kind: 'select',
    key: 'role',
    label: t('users.facets.role'),
    options: [
      { label: t('users.role.admin'), value: 'admin' },
      { label: t('users.role.viewer'), value: 'viewer' },
    ],
  },
  {
    kind: 'select',
    key: 'status',
    label: t('users.facets.status'),
    options: [
      { label: t('users.status.active'), value: 'active' },
      { label: t('users.status.banned'), value: 'banned' },
    ],
  },
  {
    kind: 'ternary',
    key: 'emailVerified',
    label: t('users.facets.emailVerified'),
    mode: 'boolean',
    trueLabel: t('users.verified.true'),
    falseLabel: t('users.verified.false'),
  },
  {
    kind: 'ternary',
    key: 'lastLoginAt',
    label: t('users.columns.lastLoginAt'),
    mode: 'nullable',
  },
])

const bulkActions = computed<TableBulkAction[]>(() => [
  {
    key: 'activate',
    label: t('users.bulk.activate'),
    icon: ShieldCheck,
    handler: async (ids) => {
      await bulk.runBatch('activate', ids, (id) =>
        usersApi.patch({ id, data: { status: 'active' } }),
      )
    },
  },
  {
    key: 'ban',
    label: t('users.bulk.ban'),
    icon: ShieldAlert,
    requireConfirm: true,
    handler: async (ids) => {
      await bulk.runBatch('ban', ids, (id) => usersApi.patch({ id, data: { status: 'banned' } }))
    },
  },
  {
    key: 'delete',
    label: t('users.bulk.delete'),
    icon: Trash2,
    variant: 'destructive',
    requireConfirm: true,
    handler: async (ids) => {
      await bulk.runBatch('delete', ids, (id) => usersApi.remove(id))
    },
  },
])

function openCreate() {
  editingUser.value = null
  formOpen.value = true
}

function openEdit(item: UserItem) {
  editingUser.value = item
  formOpen.value = true
}

async function handleSubmit(payload: UserPayload, editingId?: string) {
  if (editingId) {
    await patchMutation.mutateAsync({ id: editingId, data: payload })
  } else {
    await createMutation.mutateAsync(payload)
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader :title="t('users.title')" :description="t('users.description')">
      <template #actions>
        <Button @click="openCreate">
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
      :search-placeholder="t('users.searchPlaceholder')"
    />

    <UserFormDialog
      v-model:open="formOpen"
      :editing="editingUser"
      :on-submit-payload="handleSubmit"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
