<script setup lang="ts" generic="TData extends object">
import { computed } from 'vue'
import { FlexRender } from '@tanstack/vue-table'
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from '@lucide/vue'
import type { AdminTableFeatures } from '@/composables/useResourceList'
import type { VueTable } from '@tanstack/vue-table'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const props = defineProps<{
  table: VueTable<AdminTableFeatures, TData>
  loading?: boolean
  fetching?: boolean
  total: number
  page: number
  pageSize: number
  emptyTitle?: string
  emptyDescription?: string
}>()

const emit = defineEmits<{
  'update:page': [page: number]
  'update:pageSize': [pageSize: number]
}>()

const rows = computed(() => props.table.getRowModel().rows)
const headerGroups = computed(() => props.table.getHeaderGroups())
const visibleColCount = computed(() => Math.max(props.table.getVisibleLeafColumns().length, 1))
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="relative overflow-hidden rounded-lg border bg-card">
      <Skeleton v-if="fetching && !loading" class="h-0.5 w-full rounded-none" />
      <Table>
        <TableHeader>
          <TableRow v-for="headerGroup in headerGroups" :key="headerGroup.id">
            <TableHead v-for="header in headerGroup.headers" :key="header.id">
              <template v-if="!header.isPlaceholder">
                <Button
                  v-if="header.column.getCanSort()"
                  variant="ghost"
                  size="sm"
                  class="-ml-3 h-8 font-medium"
                  @click="header.column.toggleSorting(header.column.getIsSorted() === 'asc')"
                >
                  <FlexRender
                    :render="header.column.columnDef.header"
                    :props="header.getContext()"
                  />
                  <ArrowUp v-if="header.column.getIsSorted() === 'asc'" data-icon="inline-end" />
                  <ArrowDown
                    v-else-if="header.column.getIsSorted() === 'desc'"
                    data-icon="inline-end"
                  />
                  <ArrowUpDown v-else data-icon="inline-end" class="opacity-40" />
                </Button>
                <FlexRender
                  v-else
                  :render="header.column.columnDef.header"
                  :props="header.getContext()"
                />
              </template>
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          <template v-if="loading">
            <TableRow v-for="n in 5" :key="n">
              <TableCell v-for="c in visibleColCount" :key="c">
                <Skeleton class="h-5 w-full max-w-44" />
              </TableCell>
            </TableRow>
          </template>

          <template v-else-if="rows.length > 0">
            <TableRow v-for="row in rows" :key="row.id">
              <TableCell v-for="cell in row.getVisibleCells()" :key="cell.id">
                <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
              </TableCell>
            </TableRow>
          </template>

          <TableRow v-else>
            <TableCell :colspan="visibleColCount" class="py-10">
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Inbox />
                  </EmptyMedia>
                  <EmptyTitle>{{ emptyTitle || '暂无匹配数据' }}</EmptyTitle>
                  <EmptyDescription>
                    {{ emptyDescription || '尝试调整筛选条件或新建一条记录。' }}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <div class="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <div class="flex items-center gap-3 text-sm text-muted-foreground">
        <span>共 {{ total }} 条记录</span>
        <div class="flex items-center gap-2">
          <span>每页</span>
          <Select
            :model-value="String(pageSize)"
            @update:model-value="(val) => emit('update:pageSize', Number(val))"
          >
            <SelectTrigger class="h-8 w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Pagination
        v-if="total > 0"
        :items-per-page="pageSize"
        :total="total"
        :page="page"
        class="mx-0 w-auto justify-end"
        @update:page="(nextPage) => emit('update:page', nextPage)"
      >
        <PaginationContent v-slot="{ items }">
          <PaginationPrevious />
          <template v-for="(item, index) in items" :key="index">
            <PaginationItem
              v-if="item.type === 'page'"
              :value="item.value"
              :is-active="item.value === page"
            >
              {{ item.value }}
            </PaginationItem>
            <PaginationEllipsis v-else :index="index" />
          </template>
          <PaginationNext />
        </PaginationContent>
      </Pagination>
    </div>
  </div>
</template>
