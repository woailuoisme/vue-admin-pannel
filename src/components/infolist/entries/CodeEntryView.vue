<script setup lang="ts">
import { computed } from 'vue'
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from '@/components/ui/code-block'
import { resolveInfoText } from '../factories'
import type { CodeEntryConfig } from '../types'

const props = defineProps<{
  config: CodeEntryConfig
  value: unknown
  hideLabel?: boolean
}>()

const labelText = computed(() => resolveInfoText(props.config.label))
const codeText = computed(() => {
  if (props.value == null) return ''
  if (typeof props.value === 'object') {
    return JSON.stringify(props.value, null, 2)
  }
  return String(props.value)
})
</script>

<template>
  <div class="flex min-w-0 flex-col gap-1.5">
    <dt v-if="!hideLabel && labelText" class="text-xs font-medium text-muted-foreground">
      {{ labelText }}
    </dt>
    <dd class="min-w-0">
      <span v-if="!codeText" class="text-sm text-muted-foreground">
        {{ resolveInfoText(config.placeholder) || '—' }}
      </span>
      <CodeBlock v-else size="sm">
        <CodeBlockHeader>
          <CodeBlockTitle>{{ config.language || 'text' }}</CodeBlockTitle>
          <CodeBlockCopyButton :value="codeText" />
        </CodeBlockHeader>
        <CodeBlockContent :line-numbers="config.lineNumbers" wrap>
          {{ codeText }}
        </CodeBlockContent>
      </CodeBlock>
    </dd>
  </div>
</template>
