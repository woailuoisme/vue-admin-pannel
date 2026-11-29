<script setup lang="ts">
import { computed } from 'vue'
import { ColorSwatch } from '@/components/display'
import { resolveLabel } from '@/lib/layout-grid'
import type { ColorEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: ColorEntryConfig
  value: unknown
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const colorStr = computed(() => (value == null ? '' : String(value).trim()))
const labelText = computed(() => resolveLabel(config.label))
const hintText = computed(() => resolveLabel(config.hint))
const placeholderText = computed(() => resolveLabel(config.placeholder) || '—')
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
    :copyable="colorStr ? config.copyable : false"
    :copy-value="colorStr"
    :align="config.align"
    :hide-label="hideLabel"
    :action="config.action"
    :record="record"
  >
    <span v-if="!colorStr" class="text-muted-foreground">
      {{ placeholderText }}
    </span>
    <ColorSwatch v-else :color="colorStr" :show-label="config.showLabel ?? true" />
  </InfolistEntryShell>
</template>
