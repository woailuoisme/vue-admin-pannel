<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { resolveInfoText } from '../factories'
import type { KeyValueEntryConfig } from '../types'

const props = defineProps<{
  config: KeyValueEntryConfig
  value: unknown
  hideLabel?: boolean
}>()

const { t } = useI18n()

const entries = computed<Array<{ key: string; value: string }>>(() => {
  if (!props.value || typeof props.value !== 'object' || Array.isArray(props.value)) {
    return []
  }
  return Object.entries(props.value as Record<string, unknown>).map(([k, v]) => ({
    key: k,
    value: v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v),
  }))
})

const labelText = computed(() => resolveInfoText(props.config.label))
</script>

<template>
  <div class="flex min-w-0 flex-col gap-1.5">
    <dt v-if="!hideLabel && labelText" class="text-xs font-medium text-muted-foreground">
      {{ labelText }}
    </dt>
    <dd class="overflow-hidden rounded-lg border bg-card">
      <div v-if="entries.length === 0" class="px-3 py-4 text-center text-xs text-muted-foreground">
        {{ resolveInfoText(config.placeholder) || t('table.emptyTitle') }}
      </div>
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead class="w-1/3">
              {{ resolveInfoText(config.keyLabel) || t('infolist.keyHeader') }}
            </TableHead>
            <TableHead>
              {{ resolveInfoText(config.valueLabel) || t('infolist.valueHeader') }}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="item in entries" :key="item.key">
            <TableCell class="font-mono text-xs text-muted-foreground">{{ item.key }}</TableCell>
            <TableCell class="text-sm">{{ item.value }}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </dd>
  </div>
</template>
