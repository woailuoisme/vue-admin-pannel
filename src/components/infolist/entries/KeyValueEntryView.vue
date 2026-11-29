<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { EmptyState } from '@/components/feedback'
import { resolveLabel } from '@/lib/layout-grid'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { KeyValueEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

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

const { t } = useI18n()

const entries = computed<Array<{ key: string; value: string }>>(() => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return []
  }
  return Object.entries(value as Record<string, unknown>).map(([k, v]) => ({
    key: k,
    value: v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v),
  }))
})

const labelText = computed(() => resolveLabel(config.label))
const hintText = computed(() => resolveLabel(config.hint))
const placeholderText = computed(() => resolveLabel(config.placeholder) || t('table.emptyTitle'))
const keyHeader = computed(() => resolveLabel(config.keyLabel) || t('infolist.keyHeader'))
const valueHeader = computed(() => resolveLabel(config.valueLabel) || t('infolist.valueHeader'))
const descriptionText = computed(() =>
  typeof config.description === 'function' ? config.description(record) : config.description,
)
</script>

<template>
  <InfolistEntryShell
    :label="labelText"
    :hint="hintText"
    :description="descriptionText"
    :tooltip="typeof config.tooltip === 'function' ? config.tooltip(value, record) : config.tooltip"
    :align="config.align"
    :hide-label="hideLabel"
    :action="config.action"
    :record="record"
  >
    <div class="w-full overflow-hidden rounded-lg border bg-card">
      <EmptyState
        v-if="entries.length === 0"
        :description="placeholderText"
        class="border-0 py-6"
      />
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
