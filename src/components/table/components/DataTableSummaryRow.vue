<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TableCell, TableFooter, TableRow } from '@/components/ui/table'
import { cn } from 'cn'
import { useDataTableContext } from '../context'
import type { TableColumnMeta, TableSummarizerConfig } from '../types'
import { formatSummaryValue } from '../utils/summary'

const props = defineProps<{
  cellClass?: string
}>()

const ctx = useDataTableContext()
const { t } = useI18n()

const visibleColumns = computed(() => ctx.list.table.getVisibleLeafColumns())
const rows = computed(() => ctx.list.items.value)

function getSummarizers(
  col: (typeof visibleColumns.value)[number],
): readonly TableSummarizerConfig[] {
  return ((col.columnDef.meta as TableColumnMeta | undefined)?.summarizers ??
    []) as readonly TableSummarizerConfig[]
}

const hasSummarizers = computed(() =>
  visibleColumns.value.some((col) => getSummarizers(col).length > 0),
)

function defaultLabel(type: TableSummarizerConfig['type']): string {
  switch (type) {
    case 'sum':
      return t('table.summaries.sum')
    case 'average':
      return t('table.summaries.average')
    case 'count':
      return t('table.summaries.count')
    case 'range':
      return t('table.summaries.range')
  }
}

function getAlignClass(col: (typeof visibleColumns.value)[number]): string {
  const align = (col.columnDef.meta as TableColumnMeta | undefined)?.align
  if (align === 'end') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

function resolveDisplayValue(colId: string, summarizer: TableSummarizerConfig): string {
  return formatSummaryValue(rows.value, summarizer, (row) => {
    const raw = row[colId]
    return typeof raw === 'number' ? raw : Number(raw)
  })
}
</script>

<template>
  <TableFooter v-if="hasSummarizers && rows.length > 0">
    <TableRow class="bg-muted/40 hover:bg-muted/40">
      <TableCell
        v-for="(col, colIdx) in visibleColumns"
        :key="col.id"
        :class="cn('align-top text-xs', props.cellClass, getAlignClass(col))"
      >
        <template v-if="getSummarizers(col).length > 0">
          <div
            class="flex flex-col gap-0.5"
            :class="
              (col.columnDef.meta as TableColumnMeta | undefined)?.align === 'end'
                ? 'items-end'
                : 'items-start'
            "
          >
            <div
              v-for="item in getSummarizers(col)"
              :key="item.id"
              class="flex items-baseline gap-1.5 whitespace-nowrap"
            >
              <span class="text-muted-foreground"
                >{{ item.label || defaultLabel(item.type) }}:</span
              >
              <span class="font-medium text-foreground tabular-nums">
                {{ resolveDisplayValue(col.id, item) }}
              </span>
            </div>
          </div>
        </template>
        <span
          v-else-if="colIdx === 0 || (colIdx === 1 && visibleColumns[0]?.id === 'select')"
          class="font-medium text-muted-foreground"
        >
          {{ t('table.summaries.title') }}
        </span>
      </TableCell>
    </TableRow>
  </TableFooter>
</template>
