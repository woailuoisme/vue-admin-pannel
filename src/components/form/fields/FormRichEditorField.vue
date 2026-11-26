<script setup lang="ts">
import {
  computed,
  defineComponent,
  h,
  nextTick,
  shallowRef,
  useTemplateRef,
  type PropType,
} from 'vue'
import {
  Bold,
  Code,
  Eye,
  Heading2,
  Italic,
  Link,
  List,
  ListOrdered,
  Pencil,
  Quote,
} from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from 'cn'
import { resolveLabel } from '../factories'
import type { RichEditorFieldConfig } from '../types'
import { applyTextSnippet, renderMarkdownVNodes, type TextSnippetSpec } from './editor-markdown'

const RichDocumentView = defineComponent({
  props: {
    source: { type: String as PropType<string>, required: true },
    emptyText: { type: String as PropType<string>, required: true },
  },
  setup(p) {
    return () => {
      const vnodes = renderMarkdownVNodes(p.source)
      if (vnodes.length === 0) {
        return h('p', { class: 'text-xs text-muted-foreground italic' }, p.emptyText)
      }
      return h('div', { class: 'flex flex-col gap-2' }, vnodes)
    }
  },
})

const props = defineProps<{
  id: string
  modelValue: unknown
  config: RichEditorFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: []
}>()

const { t } = useI18n()
const previewing = shallowRef(false)
const hostRef = useTemplateRef<HTMLDivElement>('richHostRef')

const stringValue = computed(() => (props.modelValue == null ? '' : String(props.modelValue)))
const placeholderText = computed(() => resolveLabel(props.config.placeholder))

const toolbarButtons: Array<{
  key: string
  icon: typeof Bold
  label: string
  spec: TextSnippetSpec
}> = [
  {
    key: 'heading',
    icon: Heading2,
    label: 'Heading',
    spec: { prefix: '## ', placeholder: 'Heading', linePrefix: true },
  },
  {
    key: 'bold',
    icon: Bold,
    label: 'Bold',
    spec: { prefix: '**', suffix: '**', placeholder: 'bold' },
  },
  {
    key: 'italic',
    icon: Italic,
    label: 'Italic',
    spec: { prefix: '_', suffix: '_', placeholder: 'italic' },
  },
  {
    key: 'quote',
    icon: Quote,
    label: 'Blockquote',
    spec: { prefix: '> ', placeholder: 'quote', linePrefix: true },
  },
  {
    key: 'ul',
    icon: List,
    label: 'Unordered list',
    spec: { prefix: '- ', placeholder: 'item', linePrefix: true },
  },
  {
    key: 'ol',
    icon: ListOrdered,
    label: 'Ordered list',
    spec: { prefix: '1. ', placeholder: 'item', linePrefix: true },
  },
  {
    key: 'code',
    icon: Code,
    label: 'Inline code',
    spec: { prefix: '`', suffix: '`', placeholder: 'code' },
  },
  {
    key: 'link',
    icon: Link,
    label: 'Link',
    spec: { prefix: '[', suffix: '](https://example.com)', placeholder: 'link' },
  },
]

async function applyFormat(spec: TextSnippetSpec) {
  if (props.disabled) return
  if (previewing.value) previewing.value = false
  await nextTick()
  const textareaEl = hostRef.value?.querySelector('textarea') ?? null
  const start = textareaEl?.selectionStart ?? stringValue.value.length
  const end = textareaEl?.selectionEnd ?? stringValue.value.length
  const result = applyTextSnippet(stringValue.value, start, end, spec)
  emit('update:modelValue', result.nextValue)
  await nextTick()
  if (textareaEl) {
    textareaEl.focus()
    textareaEl.setSelectionRange(result.nextCursorStart, result.nextCursorEnd)
  }
}
</script>

<template>
  <div
    ref="richHostRef"
    :class="
      cn('flex flex-col overflow-hidden rounded-lg border bg-card', invalid && 'border-destructive')
    "
  >
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-2.5 py-1.5"
    >
      <div class="flex flex-wrap items-center gap-0.5">
        <Button
          v-for="item in toolbarButtons"
          :key="item.key"
          type="button"
          variant="ghost"
          size="icon-xs"
          :disabled="disabled"
          :aria-label="item.label"
          @click="applyFormat(item.spec)"
        >
          <component :is="item.icon" />
        </Button>
      </div>

      <Button type="button" variant="ghost" size="xs" @click="previewing = !previewing">
        <Pencil v-if="previewing" data-icon="inline-start" />
        <Eye v-else data-icon="inline-start" />
        <span>{{ previewing ? t('form.editorEdit') : t('form.editorPreview') }}</span>
      </Button>
    </div>

    <div v-if="previewing" :class="cn('overflow-y-auto p-3', config.minHeightClass ?? 'min-h-40')">
      <RichDocumentView :source="stringValue" :empty-text="t('form.emptyPreview')" />
    </div>

    <Textarea
      v-else
      :id="id"
      :model-value="stringValue"
      :placeholder="placeholderText"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      :class="
        cn(
          'resize-y rounded-none border-0 text-sm shadow-none focus-visible:ring-0',
          config.minHeightClass ?? 'min-h-40',
        )
      "
      @blur="emit('blur')"
      @update:model-value="(val) => emit('update:modelValue', String(val))"
    />
  </div>
</template>
