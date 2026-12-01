<script setup lang="ts">
import { computed, inject, shallowRef, useTemplateRef, watch, type CSSProperties } from 'vue'
import { routerKey } from 'vue-router'
import { FlexRender, type Column, type Row } from '@tanstack/vue-table'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ErrorAlert } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { cn } from 'cn'
import { resolvePathValue } from '@/lib/path'
import type { AdminTableFeatures } from '../features'
import { useDataTableContext } from '../context'
import type { TableColumnMeta } from '../types'
import { handleTableRowActivation } from '../utils/row-click'
import { formatSummaryValue, resolveColumnLabel } from '../utils/summary'
import DataTableColumnHeader from './DataTableColumnHeader.vue'
import DataTableEmptyState from './DataTableEmptyState.vue'
import DataTablePagination from './DataTablePagination.vue'
import DataTableSummaryRow from './DataTableSummaryRow.vue'

const { hidePagination = false } = defineProps<{
  hidePagination?: boolean
}>()

const ctx = useDataTableContext()
const router = inject(routerKey, null)
const { t } = useI18n()

const loading = computed(() => ctx.list.query.isPending.value)
const showLoadingSkeleton = useDelayedLoading(loading, { delayMs: 150, minDurationMs: 250 })
const fetching = computed(() => ctx.list.query.isFetching.value)
const isError = computed(() => ctx.list.query.isError.value)
const errorMessage = computed(() => {
  const err = ctx.list.query.error.value
  return err instanceof Error ? err.message : undefined
})
const striped = computed(() => ctx.list.striped.value)
const groupsOnly = computed(() => ctx.list.groupsOnly.value)
const isGrouped = computed(() => ctx.list.grouping.value.length > 0)
const isClickable = computed(() => Boolean(ctx.onRowClick || ctx.recordUrl))

const rows = computed(() => {
  const all = ctx.list.table.getRowModel().rows
  if (isGrouped.value && groupsOnly.value) {
    return all.filter((row) => row.getIsGrouped())
  }
  return all
})

const headerGroups = computed(() => {
  const table = ctx.list.table
  const startGroups = table.getStartHeaderGroups()
  const centerGroups = table.getCenterHeaderGroups()
  const endGroups = table.getEndHeaderGroups()

  return centerGroups.map((centerGroup, idx) => ({
    id: centerGroup.id,
    headers: [
      ...(startGroups[idx]?.headers ?? []),
      ...centerGroup.headers,
      ...(endGroups[idx]?.headers ?? []),
    ],
  }))
})

function getOrderedCells(row: Row<AdminTableFeatures, Record<string, unknown>>) {
  return [
    ...row.getStartVisibleCells(),
    ...row.getCenterVisibleCells(),
    ...row.getEndVisibleCells(),
  ]
}

const tableWrapperRef = useTemplateRef<HTMLDivElement>('tableWrapper')
const canScrollStart = shallowRef(false)
const canScrollEnd = shallowRef(false)
let activeScrollContainer: HTMLElement | null = null

function updateScrollShadows(container: HTMLElement | null = activeScrollContainer) {
  if (!container) {
    canScrollStart.value = false
    canScrollEnd.value = false
    return
  }
  const { scrollLeft, scrollWidth, clientWidth } = container
  canScrollStart.value = scrollLeft > 1
  canScrollEnd.value = scrollLeft + clientWidth < scrollWidth - 1
}

watch(
  tableWrapperRef,
  (wrapper, _, onCleanup) => {
    const container = wrapper?.querySelector<HTMLElement>('[data-slot="table-container"]') ?? null
    activeScrollContainer = container
    if (!container) {
      updateScrollShadows(null)
      return
    }

    const syncShadows = () => updateScrollShadows(container)
    container.addEventListener('scroll', syncShadows, { passive: true })

    let resizeObserver: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(syncShadows)
      resizeObserver.observe(container)
      const tableEl = container.querySelector('table')
      if (tableEl) resizeObserver.observe(tableEl)
    }

    syncShadows()

    onCleanup(() => {
      container.removeEventListener('scroll', syncShadows)
      resizeObserver?.disconnect()
      if (activeScrollContainer === container) {
        activeScrollContainer = null
      }
    })
  },
  { flush: 'post' },
)

const visibleColumns = computed(() => ctx.list.table.getVisibleLeafColumns())
const visibleColCount = computed(() => Math.max(visibleColumns.value.length, 1))

watch([visibleColumns, () => ctx.list.columnPinning.value], () => updateScrollShadows(), {
  flush: 'post',
})

const densityCellClass = computed(() => {
  switch (ctx.list.density.value) {
    case 'compact':
      return 'py-1.5 px-2.5 text-xs'
    case 'comfortable':
      return 'py-3.5 px-4'
    default:
      return 'py-2.5 px-3'
  }
})

function getAlignClass(meta: TableColumnMeta | undefined): string {
  if (meta?.align === 'end') return 'text-right'
  if (meta?.align === 'center') return 'text-center'
  return ''
}

function getPinnedClass(
  column: Column<AdminTableFeatures, Record<string, unknown>, unknown>,
  isHeader = false,
): string {
  const pinned = column.getIsPinned()
  if (!pinned) return ''

  const showStartShadow =
    pinned === 'start' && column.getIsLastColumn('start') && canScrollStart.value
  const showEndShadow = pinned === 'end' && column.getIsFirstColumn('end') && canScrollEnd.value

  return cn(
    'sticky bg-card',
    showStartShadow &&
      'shadow-[1px_0_0_var(--border),4px_0_8px_-4px_color-mix(in_oklch,var(--foreground)_12%,transparent)]',
    showEndShadow &&
      'shadow-[-1px_0_0_var(--border),-4px_0_8px_-4px_color-mix(in_oklch,var(--foreground)_12%,transparent)]',
    isHeader ? 'z-20' : 'z-10 group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted',
  )
}

function getColumnStyle(
  column: Column<AdminTableFeatures, Record<string, unknown>, unknown>,
): CSSProperties {
  const style: CSSProperties = {}
  const pinned = column.getIsPinned()
  if (pinned === 'start') {
    style.left = `${column.getStart('start')}px`
  } else if (pinned === 'end') {
    style.right = `${column.getAfter('end')}px`
  }

  const hasCustomWidth =
    ctx.list.columnSizing.value[column.id] !== undefined || column.columnDef.size !== undefined
  if (hasCustomWidth) {
    style.width = `${column.getSize()}px`
  }
  if (column.columnDef.minSize !== undefined) {
    style.minWidth = `${column.columnDef.minSize}px`
  }
  if (column.columnDef.maxSize !== undefined) {
    style.maxWidth = `${column.columnDef.maxSize}px`
  }
  return style
}

const columnStylesById = computed<Record<string, CSSProperties>>(() => {
  const styles: Record<string, CSSProperties> = {}
  for (const col of visibleColumns.value) {
    styles[col.id] = getColumnStyle(col)
  }
  return styles
})

const orderedCellsByRowId = computed(() => {
  const map = new Map<string, ReturnType<typeof getOrderedCells>>()
  for (const row of rows.value) {
    map.set(row.id, getOrderedCells(row))
  }
  return map
})

function getGroupLabel(row: Row<AdminTableFeatures, Record<string, unknown>>): string {
  const colId = row.groupingColumnId ?? ctx.list.grouping.value[0] ?? ''
  const opt = ctx.groupingOptions?.().find((item) => item.columnId === colId)
  return opt?.label ?? colId
}

function getGroupSummaryText(row: Row<AdminTableFeatures, Record<string, unknown>>): string[] {
  const originals = row.subRows.map((sub) => sub.original)
  const badges: string[] = []
  for (const col of visibleColumns.value) {
    const meta = col.columnDef.meta as TableColumnMeta | undefined
    const summarizers = meta?.summarizers
    if (!summarizers?.length) continue
    const first = summarizers[0]!
    const metaAccessor = meta?.accessor ?? col.accessorFn
    const formatted = formatSummaryValue(originals, first, (r) => {
      const raw = metaAccessor ? metaAccessor(r, 0) : resolvePathValue(r, col.id)
      return typeof raw === 'number' ? raw : Number(raw)
    })
    badges.push(`${first.label ?? resolveColumnLabel(col)}: ${formatted}`)
  }
  return badges
}

const groupSummariesByRowId = computed(() => {
  const map = new Map<string, string[]>()
  for (const row of rows.value) {
    if (!row.getIsGrouped()) continue
    map.set(row.id, getGroupSummaryText(row))
  }
  return map
})

function handleRowClick(event: MouseEvent, original: Record<string, unknown>) {
  handleTableRowActivation(event, original, ctx, router)
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <ErrorAlert
      v-if="isError"
      :description="errorMessage"
      :retrying="fetching"
      @retry="ctx.list.refetch()"
    />
    <div
      v-if="!isError || rows.length > 0"
      ref="tableWrapper"
      class="relative min-w-0 overflow-hidden rounded-lg border bg-card"
    >
      <div
        v-if="fetching && !loading"
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 top-0 z-30 h-0.5 overflow-hidden bg-primary/15"
      >
        <div class="h-full w-2/5 animate-[pulse_1.2s_ease-in-out_infinite] bg-primary" />
      </div>
      <Table>
        <TableHeader>
          <TableRow v-for="headerGroup in headerGroups" :key="headerGroup.id">
            <TableHead
              v-for="header in headerGroup.headers"
              :key="header.id"
              :style="columnStylesById[header.column.id]"
              :class="
                cn(
                  'group/head relative',
                  densityCellClass,
                  getAlignClass(header.column.columnDef.meta as TableColumnMeta | undefined),
                  getPinnedClass(header.column, true),
                )
              "
            >
              <DataTableColumnHeader v-if="!header.isPlaceholder" :header="header" />
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody
          :class="cn(fetching && !loading && 'opacity-70 transition-opacity duration-150')"
        >
          <template v-if="showLoadingSkeleton">
            <TableRow v-for="n in 5" :key="n">
              <TableCell v-for="c in visibleColCount" :key="c" :class="densityCellClass">
                <Skeleton class="h-5 w-full max-w-44" />
              </TableCell>
            </TableRow>
          </template>

          <template v-else-if="rows.length > 0">
            <template v-for="row in rows" :key="row.id">
              <TableRow v-if="row.getIsGrouped()" class="bg-muted/50 font-medium hover:bg-muted/70">
                <TableCell :colspan="visibleColCount" :class="densityCellClass">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <Button
                        v-if="!groupsOnly"
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        :aria-label="
                          row.getIsExpanded()
                            ? t('table.grouping.collapseGroup')
                            : t('table.grouping.expandGroup')
                        "
                        @click="row.toggleExpanded()"
                      >
                        <ChevronDown v-if="row.getIsExpanded()" />
                        <ChevronRight v-else />
                      </Button>
                      <span class="text-xs text-muted-foreground">{{ getGroupLabel(row) }}:</span>
                      <span class="text-sm font-semibold text-foreground">
                        {{ row.groupingValue ?? '—' }}
                      </span>
                      <Badge variant="secondary">{{ row.subRows.length }}</Badge>
                    </div>

                    <div
                      v-if="(groupSummariesByRowId.get(row.id)?.length ?? 0) > 0"
                      class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums"
                    >
                      <span
                        v-for="(summaryItem, sIdx) in groupSummariesByRowId.get(row.id)"
                        :key="`${sIdx}-${summaryItem}`"
                      >
                        {{ summaryItem }}
                      </span>
                    </div>
                  </div>
                </TableCell>
              </TableRow>

              <TableRow
                v-else
                :data-state="row.getIsSelected() ? 'selected' : undefined"
                :class="
                  cn(
                    'group/row',
                    striped && 'even:bg-muted/30',
                    isClickable && 'cursor-pointer hover:bg-muted/50',
                  )
                "
                @mouseenter="ctx.onRowHover?.(row.original)"
                @mouseleave="ctx.onRowLeave?.()"
                @focusin="ctx.onRowHover?.(row.original)"
                @focusout="ctx.onRowLeave?.()"
                @click="handleRowClick($event, row.original)"
              >
                <TableCell
                  v-for="cell in orderedCellsByRowId.get(row.id) ?? []"
                  :key="cell.id"
                  :style="columnStylesById[cell.column.id]"
                  :class="
                    cn(
                      densityCellClass,
                      (cell.column.columnDef.meta as TableColumnMeta | undefined)?.truncate &&
                        'max-w-0 truncate',
                      getAlignClass(cell.column.columnDef.meta as TableColumnMeta | undefined),
                      getPinnedClass(cell.column),
                    )
                  "
                >
                  <FlexRender :cell="cell" />
                </TableCell>
              </TableRow>
            </template>
          </template>

          <TableRow v-else>
            <TableCell :colspan="visibleColCount" class="py-10">
              <DataTableEmptyState />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <DataTableSummaryRow />
    </div>

    <DataTablePagination v-if="!hidePagination && (!isError || rows.length > 0)" />
  </div>
</template>
