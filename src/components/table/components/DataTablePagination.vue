<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight, MoreHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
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
import { useDataTableContext } from '../context'

const ctx = useDataTableContext()
const { t } = useI18n()

const total = computed(() => ctx.list.total.value)
const page = computed(() => ctx.list.page.value)
const pageSize = computed(() => ctx.list.pageSize.value)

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
      <span class="tabular-nums">{{ t('table.totalRecords', { total }) }}</span>
      <div class="flex items-center gap-2">
        <span>{{ t('table.perPage') }}</span>
        <Select :model-value="String(pageSize)" @update:model-value="handlePageSizeChange">
          <SelectTrigger class="h-8 w-20" :aria-label="t('table.pagination.pageSizeAria')">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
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
      :aria-label="t('table.pagination.navLabel')"
      class="mx-0 w-auto justify-end"
      @update:page="(nextPage) => ctx.list.setPage(nextPage)"
    >
      <PaginationContent v-slot="{ items }">
        <PaginationPrevious
          :aria-label="t('table.pagination.previousAria')"
          @mouseenter="ctx.list.prefetchPage(page - 1)"
          @focus="ctx.list.prefetchPage(page - 1)"
        >
          <ChevronLeft data-icon="inline-start" class="cn-rtl-flip" />
          <span class="hidden sm:block">{{ t('table.pagination.previous') }}</span>
        </PaginationPrevious>
        <template v-for="(item, index) in items" :key="index">
          <PaginationItem
            v-if="item.type === 'page'"
            :value="item.value"
            :is-active="item.value === page"
            :aria-label="t('table.pagination.pageAria', { page: item.value })"
            @mouseenter="ctx.list.prefetchPage(item.value)"
            @focus="ctx.list.prefetchPage(item.value)"
          >
            {{ item.value }}
          </PaginationItem>
          <PaginationEllipsis v-else :index="index">
            <MoreHorizontal />
            <span class="sr-only">{{ t('table.pagination.morePages') }}</span>
          </PaginationEllipsis>
        </template>
        <PaginationNext
          :aria-label="t('table.pagination.nextAria')"
          @mouseenter="ctx.list.prefetchPage(page + 1)"
          @focus="ctx.list.prefetchPage(page + 1)"
        >
          <span class="hidden sm:block">{{ t('table.pagination.next') }}</span>
          <ChevronRight data-icon="inline-end" class="cn-rtl-flip" />
        </PaginationNext>
      </PaginationContent>
    </Pagination>
  </div>
</template>
