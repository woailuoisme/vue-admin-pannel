<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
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
import { resolveInfoGridClass, resolveInfoText } from '../factories'
import type { InfolistEntryConfig, RepeatableEntryConfig, RepeatableTableColumn } from '../types'

const props = defineProps<{
  config: RepeatableEntryConfig
  value: unknown
  hideLabel?: boolean
}>()

const { t } = useI18n()

const items = computed<Record<string, unknown>[]>(() =>
  Array.isArray(props.value) ? (props.value as Record<string, unknown>[]) : [],
)

const labelText = computed(() => resolveInfoText(props.config.label))

const tableEntries = computed<InfolistEntryConfig[]>(() =>
  props.config.schema.filter(
    (node): node is InfolistEntryConfig =>
      node.kind !== 'grid' && node.kind !== 'section' && node.kind !== 'tabs',
  ),
)

const headers = computed<RepeatableTableColumn[]>(() => {
  if (props.config.tableColumns?.length) {
    return [...props.config.tableColumns]
  }
  return tableEntries.value.map((entry) => ({
    key: entry.name,
    label: entry.label,
    align: entry.align,
  }))
})

function alignClass(align?: 'start' | 'center' | 'end'): string {
  if (align === 'end') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2">
    <div v-if="!hideLabel && labelText" class="flex items-center justify-between gap-2">
      <dt class="text-xs font-medium text-muted-foreground">{{ labelText }}</dt>
      <span v-if="config.hint" class="text-xs text-muted-foreground tabular-nums">
        {{ resolveInfoText(config.hint) }}
      </span>
    </div>

    <dd class="min-w-0">
      <Empty v-if="items.length === 0" class="py-6">
        <EmptyHeader>
          <EmptyTitle class="text-xs font-normal text-muted-foreground">
            {{ resolveInfoText(config.emptyText) || t('table.emptyTitle') }}
          </EmptyTitle>
        </EmptyHeader>
      </Empty>

      <div v-else-if="config.layout === 'table'" class="overflow-hidden rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead v-for="col in headers" :key="col.key" :class="alignClass(col.align)">
                {{ resolveInfoText(col.label) }}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="(item, rowIdx) in items" :key="String(item.id ?? rowIdx)">
              <TableCell
                v-for="colEntry in tableEntries"
                :key="colEntry.name"
                :class="alignClass(colEntry.align)"
              >
                <InfolistNodeRenderer :node="colEntry" :record="item" hide-label />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div v-else :class="cn('grid gap-3', resolveInfoGridClass(config.columns ?? 2))">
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
    </dd>
  </div>
</template>
