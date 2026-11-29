<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, XCircle } from '@lucide/vue'
import { resolveLabel } from '@/lib/layout-grid'
import { cn } from 'cn'
import type { IconEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: IconEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const truthy = computed(() => Boolean(value))
const labelText = computed(() => resolveLabel(config.label))
const hintText = computed(() => resolveLabel(config.hint))
const placeholderText = computed(() => resolveLabel(config.placeholder) || '—')
const descriptionText = computed(() =>
  typeof config.description === 'function' ? config.description(record) : config.description,
)

const iconComp = computed(
  () =>
    config.resolveIcon?.(value, record) ??
    config.icon ??
    (config.boolean ? (truthy.value ? CheckCircle2 : XCircle) : undefined),
)

const colorClass = computed(() => {
  if (typeof config.color === 'function') {
    return config.color(value, record)
  }
  if (config.color) return config.color
  if (config.boolean) {
    return truthy.value ? 'text-chart-2' : 'text-muted-foreground'
  }
  return 'text-foreground'
})

const valueLabel = computed(() => config.valueLabel?.(value, record))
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
    <span v-if="iconComp" class="inline-flex items-center gap-1.5">
      <component :is="iconComp" :class="cn('size-4 shrink-0', colorClass)" />
      <span v-if="valueLabel" class="text-sm">{{ valueLabel }}</span>
    </span>
    <span v-else class="text-muted-foreground">
      {{ placeholderText }}
    </span>
  </InfolistEntryShell>
</template>
