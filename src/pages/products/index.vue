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
import { useResourceList, type AdminTableFeatures } from '@/composables/useResourceList'
import { useResourceMutations } from '@/composables/useResourceMutations'
import { categoriesApi } from '@/features/categories/api'
import ProductFormSheet from '@/features/products/ProductFormSheet.vue'
import {
  productsApi,
  type ProductItem,
  type ProductPayload,
  type ProductStatus,
} from '@/features/products/api'
import { formatCurrencyCents, formatUtcDateTime } from '@/lib/format'

const sheetOpen = shallowRef(false)
const editingProduct = shallowRef<ProductItem | null>(null)
const deleteTarget = shallowRef<ProductItem | null>(null)
const deleteDialogOpen = computed({
  get: () => Boolean(deleteTarget.value),
  set: (val: boolean) => {
    if (!val) deleteTarget.value = null
  },
})

const categoriesQuery = useQuery({
  queryKey: ['categories', 'options'] as const,
  queryFn: ({ signal }) => categoriesApi.list({ page: 1, pageSize: 100 }, signal),
})

const categoryOptions = computed(() => categoriesQuery.data.value?.items ?? [])

const { createMutation, patchMutation, deleteMutation } = useResourceMutations<
  ProductItem,
  ProductPayload,
  Partial<ProductPayload>
>({
  resource: 'products',
  extraInvalidateKeys: [['categories']],
  createFn: productsApi.create,
  patchFn: productsApi.patch,
  deleteFn: productsApi.remove,
  messages: {
    created: '产品已创建',
    updated: '产品已更新',
    deleted: '产品已删除',
  },
})

const STATUS_BADGE: Record<
  ProductStatus,
  { label: string; variant: 'default' | 'secondary' | 'outline' }
> = {
  active: { label: '在售', variant: 'default' },
  draft: { label: '草稿', variant: 'outline' },
  archived: { label: '已归档', variant: 'secondary' },
}

const columnHelper = createColumnHelper<AdminTableFeatures, ProductItem>()

const columns = [
  columnHelper.accessor('name', {
    header: '产品信息',
    cell: ({ row }) =>
      h('div', { class: 'flex flex-col gap-0.5' }, [
        h('span', { class: 'font-medium' }, row.original.name),
        h('span', { class: 'font-mono text-xs text-muted-foreground' }, row.original.sku),
      ]),
  }),
  columnHelper.accessor('categoryName', {
    header: '分类',
    enableSorting: false,
    cell: ({ row }) => h(Badge, { variant: 'outline' }, () => row.original.categoryName),
  }),
  columnHelper.accessor('priceCents', {
    header: '单价',
    cell: ({ row }) =>
      h(
        'span',
        { class: 'font-medium tabular-nums' },
        formatCurrencyCents(row.original.priceCents),
      ),
  }),
  columnHelper.accessor('stock', {
    header: '库存',
    cell: ({ row }) =>
      h(
        'span',
        {
          class:
            row.original.stock <= 10 ? 'font-medium text-destructive tabular-nums' : 'tabular-nums',
        },
        String(row.original.stock),
      ),
  }),
  columnHelper.accessor('status', {
    header: '状态',
    enableSorting: false,
    cell: ({ row }) => {
      const meta = STATUS_BADGE[row.original.status]
      return h(
        Badge,
        {
          variant: meta.variant,
          class: 'cursor-pointer',
          title: '点击切换在售/草稿状态',
          onClick: () => {
            const nextStatus: ProductStatus = row.original.status === 'active' ? 'draft' : 'active'
            patchMutation.mutate({
              id: row.original.id,
              data: { status: nextStatus },
            })
          },
        },
        () => meta.label,
      )
    },
  }),
  columnHelper.accessor('createdAt', {
    header: '创建时间',
    cell: ({ row }) =>
      h('span', { class: 'text-muted-foreground' }, formatUtcDateTime(row.original.createdAt)),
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
  resource: 'products',
  columns,
  fetcher: productsApi.list,
  initialSort: [{ id: 'createdAt', desc: true }],
})

const facets = computed<FacetFilterConfig[]>(() => [
  {
    key: 'categoryId',
    label: '分类',
    options: categoryOptions.value.map((c) => ({ label: c.name, value: c.id })),
  },
  {
    key: 'status',
    label: '状态',
    options: [
      { label: '在售', value: 'active' },
      { label: '草稿', value: 'draft' },
      { label: '已归档', value: 'archived' },
    ],
  },
])

function openCreate() {
  editingProduct.value = null
  sheetOpen.value = true
}

function openEdit(item: ProductItem) {
  editingProduct.value = item
  sheetOpen.value = true
}

async function handleSubmit(payload: ProductPayload, editingId?: string) {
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
      title="产品管理"
      description="支持按分类与上架状态多维过滤、服务端排序，右侧抽屉快速编辑 SKU 与定价"
    >
      <template #actions>
        <Button @click="openCreate">
          <Plus data-icon="inline-start" />
          新建产品
        </Button>
      </template>
    </PageHeader>

    <DataTableToolbar
      :table="table"
      :search="search"
      search-placeholder="搜索产品名称、SKU..."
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

    <ProductFormSheet
      v-model:open="sheetOpen"
      :editing="editingProduct"
      :categories="categoryOptions"
      :on-submit-payload="handleSubmit"
    />

    <ConfirmDeleteDialog
      v-model:open="deleteDialogOpen"
      title="删除产品"
      :description="`确定删除产品「${deleteTarget?.name ?? ''}」(${deleteTarget?.sku ?? ''}) 吗？`"
      :pending="deleteMutation.isPending.value"
      @confirm="confirmDelete"
    />
  </div>
</template>
