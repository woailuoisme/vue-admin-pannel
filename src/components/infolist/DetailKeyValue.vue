<script setup lang="ts">
import { computed } from 'vue'
import { EmptyState } from '@/components/feedback'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { LayoutColumnSpan } from '@/lib/layout-grid'
import DetailItem from './DetailItem.vue'
import { m } from '@/paraglide/messages'

const {
  label = undefined,
  record = undefined,
  keyLabel = undefined,
  valueLabel = undefined,
  emptyText = undefined,
  span = undefined,
  class: className = undefined,
} = defineProps<{
  label?: string
  record?: Record<string, unknown> | null
  keyLabel?: string
  valueLabel?: string
  emptyText?: string
  span?: LayoutColumnSpan
  class?: string
}>()

const entries = computed<Array<{ key: string; value: string }>>(() => {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return []
  }
  return Object.entries(record).map(([k, v]) => ({
    key: k,
    value: v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v),
  }))
})

const placeholderText = computed(() => emptyText || m.table_empty_title())
const keyHeader = computed(() => keyLabel || m.infolist_key_header())
const valueHeader = computed(() => valueLabel || m.infolist_value_header())
</script>

<template>
  <DetailItem :label="label" :span="span" :class="className">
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
  </DetailItem>
</template>
