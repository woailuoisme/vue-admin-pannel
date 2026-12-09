<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Check, Code2, Copy, Eye } from '@lucide/vue'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
  CodeBlockToken,
  useHighlightedCode,
} from '@/components/ui/code-block'
import { Textarea } from '@/components/ui/textarea'
import { cn } from 'cn'
import { m } from '@/paraglide/messages'

const {
  id = undefined,
  language = 'json',
  placeholder = undefined,
  lineNumbers = true,
  minHeightClass = 'min-h-36',
  copyable = true,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  language?: string
  placeholder?: string
  lineNumbers?: boolean
  minHeightClass?: string
  copyable?: boolean
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const previewMode = shallowRef(false)
const { copyText, copied } = useCopyWithToast()

const codeText = computed(() => (modelValue.value == null ? '' : String(modelValue.value)))
const highlightedLines = useHighlightedCode(codeText, () => language)

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Tab' || disabled) return
  const target = event.target as HTMLTextAreaElement | null
  if (!target) return
  event.preventDefault()
  const start = target.selectionStart ?? 0
  const end = target.selectionEnd ?? start
  const next = `${codeText.value.slice(0, start)}  ${codeText.value.slice(end)}`
  modelValue.value = next
}
</script>

<template>
  <CodeBlock :variant="invalid ? 'destructive' : 'default'" class="bg-card">
    <CodeBlockHeader class="border-b px-3 py-1.5">
      <CodeBlockTitle class="flex items-center gap-2 text-xs">
        <Badge variant="secondary" class="font-mono uppercase">{{ language }}</Badge>
      </CodeBlockTitle>
      <CodeBlockActions class="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          :aria-label="previewMode ? m.actions_edit() : m.actions_view()"
          @click="previewMode = !previewMode"
        >
          <Code2 v-if="previewMode" />
          <Eye v-else />
        </Button>
        <Button
          v-if="copyable && codeText.length > 0"
          type="button"
          variant="ghost"
          size="icon-xs"
          :aria-label="m.table_copyable_copy_tooltip()"
          @click="copyText(codeText)"
        >
          <Check v-if="copied" />
          <Copy v-else />
        </Button>
      </CodeBlockActions>
    </CodeBlockHeader>

    <CodeBlockContent v-if="previewMode" :numbered="lineNumbers" :class="cn('p-3 text-xs', minHeightClass)">
      <CodeBlockLine v-for="(line, lineIdx) in highlightedLines" :key="lineIdx">
        <CodeBlockToken v-for="(token, tokIdx) in line" :key="tokIdx" :token="token" />
      </CodeBlockLine>
    </CodeBlockContent>

    <Textarea
      v-else
      :id="id"
      :model-value="codeText"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      spellcheck="false"
      :class="
        cn('rounded-none border-0 bg-transparent font-mono text-xs shadow-none focus-visible:ring-0', minHeightClass)
      "
      @blur="emit('blur')"
      @keydown="handleKeydown"
      @update:model-value="(val) => (modelValue = String(val))"
    />
  </CodeBlock>
</template>
