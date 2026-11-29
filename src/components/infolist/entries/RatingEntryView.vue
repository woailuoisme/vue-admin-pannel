<script setup lang="ts">
import { computed } from 'vue'
import { Star } from '@lucide/vue'
import { clamp } from 'es-toolkit/math'
import { resolveLabel } from '@/lib/layout-grid'
import { cn } from 'cn'
import type { RatingEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: RatingEntryConfig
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

const maxStars = computed(() => Math.max(1, config.max ?? 5))
const numericVal = computed(() => {
  const n = typeof value === 'number' ? value : Number(value)
  return value !== null && value !== undefined && Number.isFinite(n)
    ? clamp(n, 0, maxStars.value)
    : null
})
const filledCount = computed(() => (numericVal.value === null ? 0 : Math.round(numericVal.value)))
const reviewCount = computed(() => config.reviewCount?.(record))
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
    <span v-else class="inline-flex items-center gap-1.5">
      <span class="inline-flex items-center gap-0.5">
        <Star
          v-for="idx in maxStars"
          :key="idx"
          :class="
            cn(
              'size-3.5 shrink-0',
              idx <= filledCount ? 'fill-primary text-primary' : 'text-muted-foreground/30',
            )
          "
          aria-hidden="true"
        />
      </span>
      <span v-if="config.showValue !== false" class="text-xs font-medium tabular-nums">
        {{ numericVal.toFixed(1) }}
      </span>
      <span
        v-if="typeof reviewCount === 'number'"
        class="text-xs text-muted-foreground tabular-nums"
      >
        ({{ reviewCount }})
      </span>
    </span>
  </InfolistEntryShell>
</template>
