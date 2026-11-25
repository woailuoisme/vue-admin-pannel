<script setup lang="ts">
import { computed, h, shallowRef } from 'vue'
import { createColumnHelper } from '@tanstack/vue-table'
import { Ban, CheckCircle2, Pencil, Plus, ShieldAlert, Trash2 } from '@lucide/vue'
import ConfirmDeleteDialog from '@/components/admin/ConfirmDeleteDialog.vue'
import DataTable from '@/components/admin/DataTable.vue'
import DataTableToolbar, { type FacetFilterConfig } from '@/components/admin/DataTableToolbar.vue'
import PageHeader from '@/components/admin/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useResourceList, type AdminTableFeatures } from '@/composables/useResourceList'
import { useResourceMutations } from '@/composables/useResourceMutations'
import UserFormDialog from '@/features/users/UserFormDialog.vue'
import { usersApi, type UserItem, type UserPayload } from '@/features/users/api'
import { formatUtcDateTime } from '@/lib/format'

const formOpen = shallowRef(false)
const editingUser = shallowRef<UserItem | null>(null)
const deleteTarget = shallowRef<UserItem | null>(null)
const deleteDialogOpen = computed({
  get: () => Boolean(deleteTarget.value),
  set: (val: boolean) => {
    if (!val) deleteTarget.value = null
  },
})

const { createMutation, patchMutation, deleteMutation } = useResourceMutations<
  UserItem,
  UserPayload,
  Partial<UserPayload>
>({
  resource: 'users',
  createFn: usersApi.create,
  patchFn: usersApi.patch,
  deleteFn: usersApi.remove,
  messages: {
    created: '用户已创建',
    updated: '用户信息已更新',
    deleted: '用户已删除',
  },
})

const columnHelper = createColumnHelper<AdminTableFeatures, UserItem>()

const columns = [
  columnHelper.accessor('name', {
    header: '用户',
    cell: ({ row }) =>
      h('div', { class: 'flex flex-col gap-0.5' }, [
        h('span', { class: 'font-medium' }, row.original.name),
        h('span', { class: 'text-xs text-muted-foreground' }, row.original.email),
      ]),
  }),
  columnHelper.accessor('role', {
    header: '角色',
    enableSorting: false,
    cell: ({ row }) =>
      h(Badge, { variant: row.original.role === 'admin' ? 'default' : 'secondary' }, () =>
        row.original.role === 'admin' ? '管理员' : '观察员',
      ),
  }),
  columnHelper.accessor('status', {
    header: '状态',
    enableSorting: false,
    cell: ({ row }) =>
      h(Badge, { variant: row.original.status === 'active' ? 'outline' : 'destructive' }, () =>
        row.original.status === 'active' ? '正常' : '已封禁',
      ),
  }),
  columnHelper.accessor('emailVerified', {
    header: '邮箱验证',
    enableSorting: false,
    cell: ({ row }) =>
      row.original.emailVerified
        ? h('span', { class: 'inline-flex items-center gap-1 text-xs text-foreground' }, [
            h(CheckCircle2, { class: 'size-3.5 text-primary' }),
            '已验证',
          ])
        : h('span', { class: 'inline-flex items-center gap-1 text-xs text-muted-foreground' }, [
            h(ShieldAlert, { class: 'size-3.5' }),
            '未验证',
          ]),
  }),
  columnHelper.accessor('lastLoginAt', {
    header: '最近登录',
    cell: ({ row }) =>
      h('span', { class: 'text-muted-foreground' }, formatUtcDateTime(row.original.lastLoginAt)),
  }),
  columnHelper.display({
    id: 'actions',
    header: '操作',
    enableHiding: false,
    cell: ({ row }) =>
      h('div', { class: 'flex items-center gap-1' }, [
        h(
          Button,
          {
            variant: 'ghost',
            size: 'icon-sm',
            'aria-label': row.original.status === 'active' ? '封禁用户' : '解除封禁',
            title: row.original.status === 'active' ? '封禁' : '解封',
            onClick: () => {
              patchMutation.mutate({
                id: row.original.id,
                data: {
                  status: row.original.status === 'active' ? 'banned' : 'active',
                },
              })
            },
          },
          () => h(Ban),
        ),
        h(
          Button,
          {
            variant: 'ghost',
            size: 'icon-sm',
            'aria-label': '编辑',
            onClick: () => openEdit(row.original),
          },
          () => h(Pencil),
        ),
        h(
          Button,
          {
            variant: 'ghost',
            size: 'icon-sm',
            'aria-label': '删除',
            onClick: () => {
              deleteTarget.value = row.original
            },
          },
          () => h(Trash2),
        ),
      ]),
  }),
]

const {
  table,
  query,
  total,
  page,
  pageSize,
  search,
  filters,
  setSearch,
  setFilter,
  resetFilters,
  setPage,
  setPageSize,
} = useResourceList({
  resource: 'users',
  columns,
  fetcher: usersApi.list,
  initialSort: [{ id: 'createdAt', desc: true }],
})

const facets: FacetFilterConfig[] = [
  {
    key: 'role',
    label: '角色',
    options: [
      { label: '管理员', value: 'admin' },
      { label: '观察员', value: 'viewer' },
    ],
  },
  {
    key: 'status',
    label: '状态',
    options: [
      { label: '正常', value: 'active' },
      { label: '已封禁', value: 'banned' },
    ],
  },
  {
    key: 'emailVerified',
    label: '邮箱验证',
    options: [
      { label: '已验证', value: 'true' },
      { label: '未验证', value: 'false' },
    ],
  },
]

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

async function confirmDelete() {
  if (!deleteTarget.value) return
  try {
    await deleteMutation.mutateAsync(deleteTarget.value.id)
    deleteTarget.value = null
  } catch {
    deleteTarget.value = null
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader title="用户管理" description="支持角色分配、一键封禁/解封与邮箱验证状态筛选">
      <template #actions>
        <Button @click="openCreate">
          <Plus data-icon="inline-start" />
          新建用户
        </Button>
      </template>
    </PageHeader>

    <DataTableToolbar
      :table="table"
      :search="search"
      search-placeholder="搜索姓名或邮箱..."
      :facets="facets"
      :filters="filters"
      @update:search="setSearch"
      @update:filter="setFilter"
      @reset="resetFilters"
    />

    <DataTable
      :table="table"
      :loading="query.isPending.value"
      :fetching="query.isFetching.value"
      :total="total"
      :page="page"
      :page-size="pageSize"
      @update:page="setPage"
      @update:page-size="setPageSize"
    />

    <UserFormDialog
      v-model:open="formOpen"
      :editing="editingUser"
      :on-submit-payload="handleSubmit"
    />

    <ConfirmDeleteDialog
      v-model:open="deleteDialogOpen"
      title="删除用户"
      :description="`确定删除用户「${deleteTarget?.name ?? ''}」吗？存在历史订单的用户将被服务端拦截 (409)。`"
      :pending="deleteMutation.isPending.value"
      @confirm="confirmDelete"
    />
  </div>
</template>
