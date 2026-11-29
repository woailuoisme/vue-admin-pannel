<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { EmptyState } from '@/components/feedback'
import { resolveGridColumnsClass, resolveLabel } from '@/lib/layout-grid'
import { resolvePathValue } from '@/lib/path'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from 'cn'
import InfolistNodeRenderer from '../InfolistNodeRenderer.vue'
import type { InfolistEntryConfig, RepeatableEntryConfig, RepeatableTableColumn } from '../types'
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

const labelText = computed(() => resolveLabel(config.label))
const hintText = computed(() => resolveLabel(config.hint))
const emptyText = computed(() => resolveLabel(config.emptyText) || t('table.emptyTitle'))
const descriptionText = computed(() =>
  typeof config.description === 'function' ? config.description(record) : config.description,
)
const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? 2))

const tableEntries = computed<InfolistEntryConfig[]>(() =>
  config.schema.filter(
    (node): node is InfolistEntryConfig =>
      node.kind !== 'grid' && node.kind !== 'section' && node.kind !== 'tabs',
  ),
)

const tableEntryMap = computed(
  () => new Map(tableEntries.value.map((entry) => [entry.name, entry] as const)),
)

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
  <InfolistEntryShell
    :label="labelText"
    :hint="hintText"
    :description="descriptionText"
    :tooltip="
      typeof config.tooltip === 'function' ? config.tooltip(value as never, record) : config.tooltip
    "
    :align="config.align"
    :hide-label="hideLabel"
    :action="config.action"
    :record="record"
  >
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
                <InfolistNodeRenderer
                  v-if="itemCol.entry"
                  :node="itemCol.entry"
                  :record="item"
                  hide-label
                />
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
          <div
            v-for="(item, rowIdx) in items"
            :key="String(item.id ?? rowIdx)"
            class="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3"
          >
            <InfolistNodeRenderer
              v-for="(child, idx) in config.schema"
              :key="child.key ?? idx"
              :node="child"
              :record="item"
            />
          </div>
        </div>
      </div>
    </div>
  </InfolistEntryShell>
</template>
