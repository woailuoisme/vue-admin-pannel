<script setup lang="ts">
import { computed } from 'vue'
import { SparklineChart } from '@/components/display'
import { resolveLabel } from '@/lib/layout-grid'
import type { SparklineEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: SparklineEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const labelText = computed(() => resolveLabel(config.label))
const hintText = computed(() => resolveLabel(config.hint))
const descriptionText = computed(() =>
  typeof config.description === 'function' ? config.description(record) : config.description,
)

const values = computed<number[]>(() =>
  Array.isArray(value) ? value.map((item) => Number(item)) : [],
)
const formattedLatest = computed(() => {
  const last = values.value.at(-1)
  if (last === undefined || !Number.isFinite(last) || !config.formatValue) return undefined
  return config.formatValue(last, record)
})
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
    <SparklineChart
      :values="values"
      :show-latest="config.showLatest ?? true"
      :show-delta="config.showDelta ?? true"
      :formatted-latest="formattedLatest"
      :tone="config.tone ?? 'auto'"
    />
  </InfolistEntryShell>
</template>
