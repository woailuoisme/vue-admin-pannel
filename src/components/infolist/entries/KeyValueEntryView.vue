<script setup lang="ts">
import { computed } from 'vue'
import { EmptyState } from '@/components/feedback'
import { resolveLabel } from '@/lib/reactive'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { KeyValueEntryConfig } from '../types'
import { resolveEntryShellProps } from '../utils'
import InfolistEntryShell from './InfolistEntryShell.vue'
import { m } from '@/paraglide/messages'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: KeyValueEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const entries = computed<Array<{ key: string; value: string }>>(() => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return []
  }
  return Object.entries(value as Record<string, unknown>).map(([k, v]) => ({
    key: k,
    value: v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v),
  }))
})

const placeholderText = computed(() => resolveLabel(config.placeholder) || m.table_empty_title())
const keyHeader = computed(() => resolveLabel(config.keyLabel) || m.infolist_key_header())
const valueHeader = computed(() => resolveLabel(config.valueLabel) || m.infolist_value_header())
const shellProps = computed(() => resolveEntryShellProps(config, record, value, hideLabel))
</script>

<template>
  <InfolistEntryShell v-bind="shellProps">
    <div class="w-full overflow-hidden rounded-lg border bg-card">
      <EmptyState v-if="entries.length === 0" :description="placeholderText" class="border-0 py-6" />
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead class="w-1/3">{{ keyHeader }}</TableHead>
            <TableHead>{{ valueHeader }}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="item in entries" :key="item.key">
            <TableCell class="font-mono text-xs text-muted-foreground">{{ item.key }}</TableCell>
            <TableCell class="text-sm">{{ item.value }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  </InfolistEntryShell>
</template>
