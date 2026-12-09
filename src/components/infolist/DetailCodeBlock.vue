<script setup lang="ts">
import { computed } from 'vue'
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from '@/components/ui/code-block'
import type { LayoutColumnSpan } from '@/lib/layout-grid'
import DetailItem from './DetailItem.vue'

const {
  label = undefined,
  value = undefined,
  language = 'text',
  lineNumbers = false,
  emptyText = '—',
  span = undefined,
  class: className = undefined,
} = defineProps<{
  label?: string
  value?: unknown
  language?: string
  lineNumbers?: boolean
  emptyText?: string
  span?: LayoutColumnSpan
  class?: string
}>()

const codeText = computed(() => {
  if (value == null) return ''
  if (typeof value === 'object') {
    return JSON.stringify(value, null, 2)
  }
  return String(value)
})
</script>

<template>
  <DetailItem :label="label" :span="span" :class="className">
    <span v-if="!codeText" class="text-sm text-muted-foreground">
      {{ emptyText }}
    </span>
    <CodeBlock v-else size="sm" class="w-full">
      <CodeBlockHeader>
        <CodeBlockTitle>{{ language }}</CodeBlockTitle>
        <CodeBlockCopyButton :value="codeText" />
      </CodeBlockHeader>
      <CodeBlockContent :line-numbers="lineNumbers" wrap>
        {{ codeText }}
      </CodeBlockContent>
    </CodeBlock>
  </DetailItem>
</template>
