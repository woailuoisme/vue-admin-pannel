<script setup lang="ts">
import { computed, h, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { createColumnHelper } from '@tanstack/vue-table'
import { Pencil, Plus, Trash2 } from '@lucide/vue'
import ConfirmDeleteDialog from '@/components/admin/ConfirmDeleteDialog.vue'
import DataTable from '@/components/admin/DataTable.vue'
import DataTableToolbar, { type FacetFilterConfig } from '@/components/admin/DataTableToolbar.vue'
import PageHeader from '@/components/admin/PageHeader.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useResourceList, type AdminTableFeatures } from '@/composables/useResourceList'
import { useResourceMutations } from '@/composables/useResourceMutations'
import CategoryFormDialog from '@/features/categories/CategoryFormDialog.vue'
import { categoriesApi, type CategoryItem, type CategoryPayload } from '@/features/categories/api'
import { formatUtcDateTime } from '@/lib/format'

const formOpen = shallowRef(false)
const editingCategory = shallowRef<CategoryItem | null>(null)
const deleteTarget = shallowRef<CategoryItem | null>(null)
const deleteDialogOpen = computed({
  get: () => Boolean(deleteTarget.value),
  set: (val: boolean) => {
    if (!val) deleteTarget.value = null
  },
})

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
  extraInvalidateKeys: [['products']],
  createFn: categoriesApi.create,
  patchFn: categoriesApi.patch,
  deleteFn: categoriesApi.remove,
  messages: {
    created: '分类已创建',
    updated: '分类已更新',
    deleted: '分类已删除',
  },
})

const columnHelper = createColumnHelper<AdminTableFeatures, CategoryItem>()

const columns = [
  columnHelper.accessor('name', {
    header: '分类名称',
    cell: ({ row }) =>
      h('div', { class: 'flex flex-col gap-0.5' }, [
        h('span', { class: 'font-medium' }, row.original.name),
        h('span', { class: 'text-xs text-muted-foreground' }, row.original.slug),
      ]),
  }),
  columnHelper.accessor('parentName', {
    header: '父级分类',
    enableSorting: false,
    cell: ({ row }) =>
      row.original.parentName
        ? h(Badge, { variant: 'outline' }, () => row.original.parentName)
        : h('span', { class: 'text-muted-foreground' }, '顶级'),
  }),
  columnHelper.accessor('productCount', {
    header: '关联产品',
    cell: ({ row }) => h('span', { class: 'tabular-nums' }, `${row.original.productCount} 件`),
  }),
  columnHelper.accessor('sortOrder', {
    header: '排序',
    cell: ({ row }) =>
      h('span', { class: 'tabular-nums text-muted-foreground' }, String(row.original.sortOrder)),
  }),
  columnHelper.accessor('isActive', {
    header: '状态',
    enableSorting: false,
    cell: ({ row }) =>
      h(Switch, {
        modelValue: row.original.isActive,
        'onUpdate:modelValue': (next: boolean) => {
          patchMutation.mutate({
            id: row.original.id,
            data: { isActive: next },
          })
        },
      }),
  }),
  columnHelper.accessor('updatedAt', {
    header: '更新时间',
    cell: ({ row }) =>
      h('span', { class: 'text-muted-foreground' }, formatUtcDateTime(row.original.updatedAt)),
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
  resource: 'categories',
  columns,
  fetcher: categoriesApi.list,
  initialSort: [{ id: 'sortOrder', desc: false }],
})

const facets: FacetFilterConfig[] = [
  {
    key: 'isActive',
    label: '状态',
    options: [
      { label: '启用中', value: 'true' },
      { label: '已停用', value: 'false' },
    ],
  },
]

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
    <PageHeader
      title="产品分类"
      description="管理多级商品类目与启用状态，支持 Slug 唯一校验与关联删除保护"
    >
      <template #actions>
        <Button @click="openCreate">
          <Plus data-icon="inline-start" />
          新建分类
        </Button>
      </template>
    </PageHeader>

    <DataTableToolbar
      :table="table"
      :search="search"
      search-placeholder="搜索分类名称、Slug..."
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

    <CategoryFormDialog
      v-model:open="formOpen"
      :editing="editingCategory"
      :parent-options="parentOptionsQuery.data.value?.items ?? []"
      :on-submit-payload="handleSubmit"
    />

    <ConfirmDeleteDialog
      v-model:open="deleteDialogOpen"
      title="删除产品分类"
      :description="`确定删除分类「${deleteTarget?.name ?? ''}」吗？若该分类下仍有产品将被服务端拦截 (409)。`"
      :pending="deleteMutation.isPending.value"
      @confirm="confirmDelete"
    />
  </div>
</template>
