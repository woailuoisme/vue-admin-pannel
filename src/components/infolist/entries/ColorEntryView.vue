<script setup lang="ts">
import { computed } from 'vue'
import { resolveInfoText } from '../factories'
import type { ColorEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const props = defineProps<{
  config: ColorEntryConfig
  value: unknown
  hideLabel?: boolean
}>()

const colorStr = computed(() => (props.value == null ? '' : String(props.value).trim()))
</script>

<template>
  <InfolistEntryShell
    :label="resolveInfoText(config.label)"
    :hint="resolveInfoText(config.hint)"
    :copyable="colorStr ? config.copyable : false"
    :copy-value="colorStr"
    :align="config.align"
    :hide-label="hideLabel"
  >
    <span v-if="!colorStr" class="text-muted-foreground">
      {{ resolveInfoText(config.placeholder) || '—' }}
    </span>
    <span v-else class="inline-flex items-center gap-2">
      <span
        class="size-5 shrink-0 rounded-md border border-border shadow-xs"
        :style="{ backgroundColor: colorStr }"
        aria-hidden="true"
      />
      <span v-if="config.showLabel ?? true" class="font-mono text-xs">{{ colorStr }}</span>
    </span>
  </InfolistEntryShell>
</template>
