<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight, MoreHorizontal } from '@lucide/vue'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useDataTableContext } from '../context'
import { m } from '@/paraglide/messages'

const ctx = useDataTableContext()

const PAGE_SIZE_PRESETS = [10, 20, 50, 100] as const

const total = computed(() => ctx.list.total.value)
const page = computed(() => ctx.list.page.value)
const pageSize = computed(() => ctx.list.pageSize.value)
const pageSizeOptions = computed(() =>
  PAGE_SIZE_PRESETS.includes(pageSize.value as (typeof PAGE_SIZE_PRESETS)[number])
    ? [...PAGE_SIZE_PRESETS]
    : [...PAGE_SIZE_PRESETS, pageSize.value].toSorted((a, b) => a - b),
)

function handlePageSizeChange(val: unknown) {
  if (val == null) return
  const n = Number(val)
  if (Number.isFinite(n) && n > 0) {
    ctx.list.setPageSize(n)
  }
}
</script>

<template>
  <div class="flex flex-col items-center justify-between gap-3 sm:flex-row">
    <div class="flex items-center gap-3 text-sm text-muted-foreground">
      <span class="tabular-nums">{{ m.table_total_records({ total }) }}</span>
      <div class="flex items-center gap-2">
        <span>{{ m.table_per_page() }}</span>
        <Select :model-value="String(pageSize)" @update:model-value="handlePageSizeChange">
          <SelectTrigger class="h-8 w-20" :aria-label="m.table_pagination_page_size_aria()">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem v-for="size in pageSizeOptions" :key="size" :value="String(size)">
                {{ size }}
              </SelectItem>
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
      :aria-label="m.table_pagination_nav_label()"
      class="mx-0 w-auto justify-end"
      @update:page="(nextPage) => ctx.list.setPage(nextPage)"
    >
      <PaginationContent v-slot="{ items }">
        <PaginationPrevious
          :aria-label="m.table_pagination_previous_aria()"
          @mouseenter="ctx.list.prefetchPage(page - 1)"
          @focus="ctx.list.prefetchPage(page - 1)"
        >
          <ChevronLeft data-icon="inline-start" class="cn-rtl-flip" />
          <span class="hidden sm:block">{{ m.table_pagination_previous() }}</span>
        </PaginationPrevious>
        <template v-for="(item, index) in items" :key="index">
          <PaginationItem
            v-if="item.type === 'page'"
            :value="item.value"
            :is-active="item.value === page"
            :aria-label="m.table_pagination_page_aria({ page: item.value })"
            @mouseenter="ctx.list.prefetchPage(item.value)"
            @focus="ctx.list.prefetchPage(item.value)"
          >
            {{ item.value }}
          </PaginationItem>
          <PaginationEllipsis v-else :index="index">
            <MoreHorizontal />
            <span class="sr-only">{{ m.table_pagination_more_pages() }}</span>
          </PaginationEllipsis>
        </template>
        <PaginationNext
          :aria-label="m.table_pagination_next_aria()"
          @mouseenter="ctx.list.prefetchPage(page + 1)"
          @focus="ctx.list.prefetchPage(page + 1)"
        >
          <span class="hidden sm:block">{{ m.table_pagination_next() }}</span>
          <ChevronRight data-icon="inline-end" class="cn-rtl-flip" />
        </PaginationNext>
      </PaginationContent>
    </Pagination>
  </div>
</template>
