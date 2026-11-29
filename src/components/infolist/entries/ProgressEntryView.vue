<script setup lang="ts">
import { computed } from 'vue'
import { clamp } from 'es-toolkit/math'
import { resolveLabel } from '@/lib/layout-grid'
import { Progress } from '@/components/ui/progress'
import { cn } from 'cn'
import type { ProgressEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: ProgressEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const labelText = computed(() => resolveLabel(config.label))
const hintText = computed(() => resolveLabel(config.hint))
const placeholderText = computed(() => resolveLabel(config.placeholder) || '—')
const descriptionText = computed(() =>
  typeof config.description === 'function' ? config.description(record) : config.description,
)

const numericVal = computed(() => {
  const n = typeof value === 'number' ? value : Number(value)
  return value !== null && value !== undefined && Number.isFinite(n) ? n : null
})

const maxVal = computed(() => {
  const m = typeof config.max === 'function' ? config.max(record) : (config.max ?? 100)
  return m > 0 ? m : 100
})

const percent = computed(() =>
  numericVal.value === null
    ? 0
    : clamp(Math.round((numericVal.value / maxVal.value) * 100), 0, 100),
)

const isLow = computed(
  () =>
    numericVal.value !== null &&
    config.lowThreshold !== undefined &&
    numericVal.value <= config.lowThreshold,
)

const labelDisplay = computed(() => {
  if (numericVal.value === null) return ''
  if (config.formatLabel) return config.formatLabel(numericVal.value, maxVal.value, record)
  if (config.showPercent) return `${percent.value}%`
  return `${numericVal.value} / ${maxVal.value}`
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
    <span v-if="numericVal === null" class="text-muted-foreground">{{ placeholderText }}</span>
    <div v-else class="flex min-w-36 items-center gap-2.5">
      <Progress
        :model-value="percent"
        :class="cn('flex-1', isLow && '**:data-[slot=progress-indicator]:bg-destructive')"
      />
      <span
        :class="
          cn(
            'text-xs font-medium tabular-nums',
            isLow ? 'text-destructive' : 'text-muted-foreground',
          )
        "
      >
        {{ labelDisplay }}
      </span>
    </div>
  </InfolistEntryShell>
</template>
