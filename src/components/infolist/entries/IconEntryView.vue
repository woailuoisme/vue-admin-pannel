<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircle2, XCircle } from '@lucide/vue'
import { cn } from 'cn'
import { resolveInfoText } from '../factories'
import type { IconEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const props = defineProps<{
  config: IconEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const truthy = computed(() => Boolean(props.value))
const iconComp = computed(
  () =>
    props.config.resolveIcon?.(props.value, props.record) ??
    props.config.icon ??
    (props.config.boolean ? (truthy.value ? CheckCircle2 : XCircle) : undefined),
)

const colorClass = computed(() => {
  if (typeof props.config.color === 'function') {
    return props.config.color(props.value, props.record)
  }
  if (props.config.color) return props.config.color
  if (props.config.boolean) {
    return truthy.value ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
  }
  return 'text-foreground'
})

const valueLabel = computed(() => props.config.valueLabel?.(props.value, props.record))
</script>

<template>
  <InfolistEntryShell
    :label="resolveInfoText(config.label)"
    :hint="resolveInfoText(config.hint)"
    :align="config.align"
    :hide-label="hideLabel"
  >
    <span v-if="iconComp" class="inline-flex items-center gap-1.5">
      <component :is="iconComp" :class="cn('size-4 shrink-0', colorClass)" />
      <span v-if="valueLabel" class="text-sm">{{ valueLabel }}</span>
    </span>
    <span v-else class="text-muted-foreground">
      {{ resolveInfoText(config.placeholder) || '—' }}
    </span>
  </InfolistEntryShell>
</template>
