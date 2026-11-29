<script setup lang="ts">
import { computed } from 'vue'
import { Sigma } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { resolvePathValue } from '@/lib/path'
import { useDataTableContext } from '../context'
import type { TableColumnMeta, TableSummarizerConfig } from '../types'
import { formatSummaryValue, resolveColumnLabel } from '../utils/summary'

const ctx = useDataTableContext()
const { t } = useI18n()

const visibleColumns = computed(() => ctx.list.table.getVisibleLeafColumns())
const rows = computed(() => ctx.list.items.value)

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

interface SummaryMetricItem {
  key: string
  columnLabel: string
  metricLabel: string
  value: string
}

const summaryMetrics = computed<readonly SummaryMetricItem[]>(() => {
  if (rows.value.length === 0) return []
  const items: SummaryMetricItem[] = []
  for (const col of visibleColumns.value) {
    const meta = col.columnDef.meta as TableColumnMeta | undefined
    const summarizers = (meta?.summarizers ?? []) as readonly TableSummarizerConfig[]
    if (summarizers.length === 0) continue
    const columnLabel = resolveColumnLabel(col)
    const metaAccessor = meta?.accessor ?? col.accessorFn
    for (const item of summarizers) {
      const value = formatSummaryValue(rows.value, item, (row) => {
        const raw = metaAccessor ? metaAccessor(row, 0) : resolvePathValue(row, col.id)
        return typeof raw === 'number' ? raw : Number(raw)
      })
      items.push({
        key: `${col.id}-${item.id}`,
        columnLabel,
        metricLabel: item.label || defaultLabel(item.type),
        value,
      })
    }
  }
  return items
})
</script>

<template>
  <div
    v-if="summaryMetrics.length > 0 && rows.length > 0"
    data-slot="table-summary-bar"
    class="flex flex-col gap-3 border-t bg-muted/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
  >
    <div class="flex shrink-0 items-center gap-2">
      <div class="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Sigma class="size-3.5" />
      </div>
      <span class="text-xs font-medium text-foreground">
        {{ t('table.summaries.title') }}
      </span>
      <Badge variant="secondary">
        {{ t('table.summaries.pageScope', { count: rows.length }) }}
      </Badge>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <div
        v-for="metric in summaryMetrics"
        :key="metric.key"
        class="inline-flex items-center gap-2 rounded-md border bg-card px-2.5 py-1 text-xs"
      >
        <span class="text-muted-foreground">
          {{ metric.columnLabel }} · {{ metric.metricLabel }}
        </span>
        <span class="font-semibold text-foreground tabular-nums">
          {{ metric.value }}
        </span>
      </div>
    </div>
  </div>
</template>
