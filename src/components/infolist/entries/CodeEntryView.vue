<script setup lang="ts">
import { computed } from 'vue'
import { resolveLabel } from '@/lib/layout-grid'
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from '@/components/ui/code-block'
import type { CodeEntryConfig } from '../types'
import InfolistEntryShell from './InfolistEntryShell.vue'

const {
  config,
  value,
  record,
  hideLabel = false,
} = defineProps<{
  config: CodeEntryConfig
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

const codeText = computed(() => {
  if (value == null) return ''
  if (typeof value === 'object') {
    return JSON.stringify(value, null, 2)
  }
  return String(value)
})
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
    <span v-if="!codeText" class="text-sm text-muted-foreground">
      {{ placeholderText }}
    </span>
    <CodeBlock v-else size="sm" class="w-full">
      <CodeBlockHeader>
        <CodeBlockTitle>{{ config.language || 'text' }}</CodeBlockTitle>
        <CodeBlockCopyButton :value="codeText" />
      </CodeBlockHeader>
      <CodeBlockContent :line-numbers="config.lineNumbers" wrap>
        {{ codeText }}
      </CodeBlockContent>
    </CodeBlock>
  </InfolistEntryShell>
</template>
