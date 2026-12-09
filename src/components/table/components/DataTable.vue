<script setup lang="ts">
import { computed, onWatcherCleanup, shallowRef, useTemplateRef, watch, type CSSProperties } from 'vue'
import { FlexRender, type Column, type Row } from '@tanstack/vue-table'
import { ChevronDown, ChevronRight } from '@lucide/vue'
import { ErrorAlert, IndeterminateBar } from '@/components/feedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useVirtualWindow } from '@/composables/useVirtualWindow'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../features'
import { useTableViewState } from '../composables/useTableViewState'
import type { TableColumnMeta, TableVirtualScrollConfig } from '../types'
import { collectColumnSummaries } from '../utils/summary'
import DataTableColumnHeader from './DataTableColumnHeader.vue'
import DataTableEmptyState from './DataTableEmptyState.vue'
import DataTablePagination from './DataTablePagination.vue'
import DataTableSummaryRow from './DataTableSummaryRow.vue'
import { m } from '@/paraglide/messages'

const { hidePagination = false, virtualScroll = undefined } = defineProps<{
  hidePagination?: boolean
  virtualScroll?: boolean | TableVirtualScrollConfig
}>()

const { ctx, loading, showLoadingSkeleton, fetching, isError, errorMessage, isClickable, activateRow } =
  useTableViewState()
const striped = computed(() => ctx.list.striped.value)
const groupsOnly = computed(() => ctx.list.groupsOnly.value)
const isGrouped = computed(() => ctx.list.grouping.value.length > 0)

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
    headers: [...(startGroups[idx]?.headers ?? []), ...centerGroup.headers, ...(endGroups[idx]?.headers ?? [])],
  }))
})

function getOrderedCells(row: Row<AdminTableFeatures, Record<string, unknown>>) {
  return [...row.getStartVisibleCells(), ...row.getCenterVisibleCells(), ...row.getEndVisibleCells()]
}

const tableWrapperRef = useTemplateRef<HTMLDivElement>('tableWrapper')
const scrollContainerRef = shallowRef<HTMLElement | null>(null)
const canScrollStart = shallowRef(false)
const canScrollEnd = shallowRef(false)

function updateScrollShadows(container: HTMLElement | null = scrollContainerRef.value) {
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
  (wrapper) => {
    const container = wrapper?.querySelector<HTMLElement>('[data-slot="table-container"]') ?? null
    scrollContainerRef.value = container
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

    onWatcherCleanup(() => {
      container.removeEventListener('scroll', syncShadows)
      resizeObserver?.disconnect()
      if (scrollContainerRef.value === container) {
        scrollContainerRef.value = null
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
  isStriped = false,
): string {
  const pinned = column.getIsPinned()
  if (!pinned) return ''

  const showStartShadow = pinned === 'start' && column.getIsLastColumn('start') && canScrollStart.value
  const showEndShadow = pinned === 'end' && column.getIsFirstColumn('end') && canScrollEnd.value

  return cn(
    'sticky',
    showStartShadow &&
      'shadow-[1px_0_0_var(--border),4px_0_8px_-4px_color-mix(in_oklch,var(--foreground)_12%,transparent)]',
    showEndShadow &&
      'shadow-[-1px_0_0_var(--border),-4px_0_8px_-4px_color-mix(in_oklch,var(--foreground)_12%,transparent)]',
    isHeader
      ? 'z-30 bg-card'
      : cn(
          'z-10 group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted',
          isStriped ? 'bg-[color-mix(in_oklch,var(--muted)_30%,var(--card))]' : 'bg-card',
        ),
  )
}

function getColumnStyle(column: Column<AdminTableFeatures, Record<string, unknown>, unknown>): CSSProperties {
  const style: CSSProperties = {}
  const pinned = column.getIsPinned()
  if (pinned === 'start') {
    style.left = `${column.getStart('start')}px`
  } else if (pinned === 'end') {
    style.right = `${column.getAfter('end')}px`
  }

  const hasCustomWidth = ctx.list.columnSizing.value[column.id] !== undefined || column.columnDef.size !== undefined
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

function getGroupLabel(row: Row<AdminTableFeatures, Record<string, unknown>>): string {
  const colId = row.groupingColumnId ?? ctx.list.grouping.value[0] ?? ''
  const opt = ctx.groupingOptions?.().find((item) => item.columnId === colId)
  return opt?.label ?? colId
}

function getGroupSummaryText(row: Row<AdminTableFeatures, Record<string, unknown>>): string[] {
  const originals = row.subRows.map((sub) => sub.original)
  return collectColumnSummaries(originals, visibleColumns.value, { onlyFirst: true }).map(
    (entry) => `${entry.summarizerLabel ?? entry.columnLabel}: ${entry.value}`,
  )
}

const groupSummariesByRowId = computed(() => {
  const map = new Map<string, string[]>()
  for (const row of rows.value) {
    if (!row.getIsGrouped()) continue
    map.set(row.id, getGroupSummaryText(row))
  }
  return map
})

const virtualConfig = computed(() => {
  const input = virtualScroll ?? ctx.virtualScroll?.()
  const disabled = input === false || (typeof input === 'object' && input.enabled === false)
  const opts = typeof input === 'object' ? input : undefined
  const threshold = opts?.threshold ?? (input === true ? 1 : 50)
  return {
    active: !disabled && !showLoadingSkeleton.value && rows.value.length >= threshold,
    estimateSize: opts?.estimateSize ?? 44,
    maxHeight: opts?.maxHeight ?? '36rem',
    overscan: opts?.overscan ?? 8,
  }
})

const virtualWindow = useVirtualWindow({
  enabled: () => virtualConfig.value.active,
  count: () => rows.value.length,
  getScrollElement: () => scrollContainerRef.value,
  estimateSize: () => virtualConfig.value.estimateSize,
  overscan: () => virtualConfig.value.overscan,
  initialHeight: 560,
})

const renderedRows = computed(() => {
  if (!virtualConfig.value.active) {
    return rows.value.map((row, index) => ({ row, virtualIndex: index }))
  }
  return virtualWindow.virtualItems.value
    .map((item) => ({
      row: rows.value[item.index],
      virtualIndex: item.index,
    }))
    .filter((entry): entry is { row: Row<AdminTableFeatures, Record<string, unknown>>; virtualIndex: number } =>
      Boolean(entry.row),
    )
})

const orderedCellsByRowId = computed(() => {
  const map = new Map<string, ReturnType<typeof getOrderedCells>>()
  for (const entry of renderedRows.value) {
    if (!entry.row.getIsGrouped()) {
      map.set(entry.row.id, getOrderedCells(entry.row))
    }
  }
  return map
})
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <ErrorAlert v-if="isError" :description="errorMessage" :retrying="fetching" @retry="ctx.list.refetch()" />
    <div
      v-if="!isError || rows.length > 0"
      ref="tableWrapper"
      :style="virtualConfig.active ? { '--table-virtual-max-h': virtualConfig.maxHeight } : undefined"
      :class="
        cn(
          'relative min-w-0 overflow-hidden rounded-lg border bg-card',
          virtualConfig.active &&
            '[&_[data-slot=table-container]]:max-h-(--table-virtual-max-h) [&_[data-slot=table-container]]:overflow-y-auto',
        )
      "
    >
      <IndeterminateBar v-if="fetching && !loading" class="absolute inset-x-0 top-0 z-40" />
      <Table>
        <TableHeader :class="cn(virtualConfig.active && 'sticky top-0 z-20 bg-card shadow-[0_1px_0_var(--border)]')">
          <TableRow v-for="headerGroup in headerGroups" :key="headerGroup.id">
            <TableHead
              v-for="header in headerGroup.headers"
              :key="header.id"
              :style="columnStylesById[header.column.id]"
              :class="
                cn(
                  'group/head relative',
                  virtualConfig.active && 'bg-card',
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
          :data-virtualized="virtualConfig.active ? 'true' : undefined"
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
            <tr
              v-if="virtualConfig.active && virtualWindow.paddingTop.value > 0"
              aria-hidden="true"
              data-virtual-spacer="top"
            >
              <td
                :colspan="visibleColCount"
                :style="{ height: `${virtualWindow.paddingTop.value}px`, padding: 0, border: 0 }"
              />
            </tr>

            <template v-for="entry in renderedRows" :key="entry.row.id">
              <TableRow
                v-if="entry.row.getIsGrouped()"
                :ref="virtualConfig.active ? virtualWindow.measureElement : undefined"
                :data-index="virtualConfig.active ? entry.virtualIndex : undefined"
                class="bg-muted/50 font-medium hover:bg-muted/70"
              >
                <TableCell :colspan="visibleColCount" :class="densityCellClass">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <Button
                        v-if="!groupsOnly"
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        :aria-label="
                          entry.row.getIsExpanded()
                            ? m.table_grouping_collapse_group()
                            : m.table_grouping_expand_group()
                        "
                        @click="entry.row.toggleExpanded()"
                      >
                        <ChevronDown v-if="entry.row.getIsExpanded()" />
                        <ChevronRight v-else />
                      </Button>
                      <span class="text-xs text-muted-foreground">{{ getGroupLabel(entry.row) }}:</span>
                      <span class="text-sm font-semibold text-foreground">
                        {{ entry.row.groupingValue ?? '—' }}
                      </span>
                      <Badge variant="secondary">{{ entry.row.subRows.length }}</Badge>
                    </div>

                    <div
                      v-if="(groupSummariesByRowId.get(entry.row.id)?.length ?? 0) > 0"
                      class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums"
                    >
                      <span
                        v-for="(summaryItem, sIdx) in groupSummariesByRowId.get(entry.row.id)"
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
                :ref="virtualConfig.active ? virtualWindow.measureElement : undefined"
                :data-index="virtualConfig.active ? entry.virtualIndex : undefined"
                :data-state="entry.row.getIsSelected() ? 'selected' : undefined"
                :class="
                  cn(
                    'group/row',
                    striped && entry.virtualIndex % 2 === 1 && 'bg-muted/30',
                    isClickable && 'cursor-pointer hover:bg-muted/50',
                  )
                "
                @mouseenter="ctx.onRowHover?.(entry.row.original)"
                @mouseleave="ctx.onRowLeave?.()"
                @focusin="ctx.onRowHover?.(entry.row.original)"
                @focusout="ctx.onRowLeave?.()"
                @click="activateRow($event, entry.row.original)"
              >
                <TableCell
                  v-for="cell in orderedCellsByRowId.get(entry.row.id) ?? []"
                  :key="cell.id"
                  :style="columnStylesById[cell.column.id]"
                  :class="
                    cn(
                      densityCellClass,
                      (cell.column.columnDef.meta as TableColumnMeta | undefined)?.truncate && 'max-w-0 truncate',
                      getAlignClass(cell.column.columnDef.meta as TableColumnMeta | undefined),
                      getPinnedClass(cell.column, false, striped && entry.virtualIndex % 2 === 1),
                    )
                  "
                >
                  <FlexRender :cell="cell" />
                </TableCell>
              </TableRow>
            </template>

            <tr
              v-if="virtualConfig.active && virtualWindow.paddingBottom.value > 0"
              aria-hidden="true"
              data-virtual-spacer="bottom"
            >
              <td
                :colspan="visibleColCount"
                :style="{ height: `${virtualWindow.paddingBottom.value}px`, padding: 0, border: 0 }"
              />
            </tr>
          </template>

          <TableRow v-else-if="!loading">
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
