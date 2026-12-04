<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { EmptyState } from '@/components/feedback'
import { Card, CardContent } from '@/components/ui/card'
import { resolveGridColumnsClass } from '@/lib/layout-grid'
import { resolveLabel } from '@/lib/reactive'
import { resolvePathValue } from '@/lib/path'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from 'cn'
import InfolistNodeRenderer from '../InfolistNodeRenderer.vue'
import InfolistRecordScope from './InfolistRecordScope.vue'
import {
  isInfolistEntryNode,
  type InfolistEntryConfig,
  type InfolistNode,
  type RepeatableEntryConfig,
  type RepeatableTableColumn,
} from '../types'
import { resolveEntryShellProps } from '../utils'
import InfolistEntryShell from './InfolistEntryShell.vue'

interface ResolvedTableCol {
  col: RepeatableTableColumn
  label: string
  entry?: InfolistEntryConfig
}

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: RepeatableEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const { t } = useI18n()

const items = computed<Record<string, unknown>[]>(() =>
  Array.isArray(value) ? (value as Record<string, unknown>[]) : [],
)

const emptyText = computed(() => resolveLabel(config.emptyText) || t('table.emptyTitle'))
const shellProps = computed(() => resolveEntryShellProps(config, record, value, hideLabel))
const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? 2))

function flattenInfolistEntries(nodes: readonly InfolistNode[]): InfolistEntryConfig[] {
  const result: InfolistEntryConfig[] = []
  for (const node of nodes) {
    if (isInfolistEntryNode(node)) {
      result.push(node)
      continue
    }
    if ('children' in node && Array.isArray(node.children)) {
      result.push(...flattenInfolistEntries(node.children as readonly InfolistNode[]))
    } else if (node.kind === 'tabs' && 'tabs' in node && Array.isArray(node.tabs)) {
      for (const tab of node.tabs) {
        result.push(...flattenInfolistEntries(tab.children as readonly InfolistNode[]))
      }
    }
  }
  return result
}

const tableEntries = computed<InfolistEntryConfig[]>(() => flattenInfolistEntries(config.schema))

const tableEntryMap = computed(() => new Map(tableEntries.value.map((entry) => [entry.name, entry] as const)))

const resolvedTableCols = computed<ResolvedTableCol[]>(() => {
  if (config.tableColumns?.length) {
    return config.tableColumns.map((col) => ({
      col,
      label: resolveLabel(col.label),
      entry: tableEntryMap.value.get(col.key),
    }))
  }
  return tableEntries.value.map((entry) => ({
    col: {
      key: entry.name,
      label: entry.label,
      align: entry.align,
    },
    label: resolveLabel(entry.label),
    entry,
  }))
})

function alignClass(align?: 'start' | 'center' | 'end'): string {
  if (align === 'end') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

function formatFallbackCell(item: Record<string, unknown>, key: string): string {
  const raw = resolvePathValue(item, key)
  if (raw === null || raw === undefined || raw === '') return '—'
  return typeof raw === 'object' ? JSON.stringify(raw) : String(raw)
}
</script>

<template>
  <InfolistEntryShell v-bind="shellProps">
    <div class="w-full min-w-0">
      <EmptyState v-if="items.length === 0" :description="emptyText" class="border py-6" />

      <div v-else-if="config.layout === 'table'" class="overflow-hidden rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead
                v-for="itemCol in resolvedTableCols"
                :key="itemCol.col.key"
                :class="alignClass(itemCol.col.align)"
              >
                {{ itemCol.label }}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="(item, rowIdx) in items" :key="String(item.id ?? rowIdx)">
              <TableCell
                v-for="itemCol in resolvedTableCols"
                :key="itemCol.col.key"
                :class="alignClass(itemCol.col.align)"
              >
                <InfolistNodeRenderer v-if="itemCol.entry" :node="itemCol.entry" :record="item" hide-label />
                <span v-else class="text-sm text-foreground">
                  {{ formatFallbackCell(item, itemCol.col.key) }}
                </span>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div v-else class="@container">
        <div :class="cn('grid gap-3', gridClass)">
          <Card v-for="(item, rowIdx) in items" :key="String(item.id ?? rowIdx)" size="sm" class="bg-muted/20">
            <CardContent class="flex flex-col gap-3">
              <InfolistRecordScope :record="item">
                <InfolistNodeRenderer
                  v-for="(child, idx) in config.schema"
                  :key="child.key ?? idx"
                  :node="child"
                  :record="item"
                />
              </InfolistRecordScope>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  </InfolistEntryShell>
</template>
