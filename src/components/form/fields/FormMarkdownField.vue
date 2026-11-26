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
  Columns2,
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
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import { resolveLabel } from '../factories'
import type { MarkdownEditorFieldConfig } from '../types'
import { applyTextSnippet, renderMarkdownVNodes, type TextSnippetSpec } from './editor-markdown'

const SafeMarkdownPreview = defineComponent({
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
  config: MarkdownEditorFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: []
}>()

const { t } = useI18n()
const viewMode = shallowRef<'edit' | 'split' | 'preview'>('edit')
const containerRef = useTemplateRef<HTMLDivElement>('editorContainerRef')

const stringValue = computed(() => (props.modelValue == null ? '' : String(props.modelValue)))
const placeholderText = computed(() => resolveLabel(props.config.placeholder))

const toolbarItems: Array<{
  key: string
  icon: typeof Bold
  label: string
  spec: TextSnippetSpec
}> = [
  {
    key: 'heading',
    icon: Heading2,
    label: 'H2',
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
    label: 'Quote',
    spec: { prefix: '> ', placeholder: 'quote', linePrefix: true },
  },
  {
    key: 'ul',
    icon: List,
    label: 'Bullet list',
    spec: { prefix: '- ', placeholder: 'item', linePrefix: true },
  },
  {
    key: 'ol',
    icon: ListOrdered,
    label: 'Numbered list',
    spec: { prefix: '1. ', placeholder: 'item', linePrefix: true },
  },
  {
    key: 'code',
    icon: Code,
    label: 'Code',
    spec: { prefix: '`', suffix: '`', placeholder: 'code' },
  },
  {
    key: 'link',
    icon: Link,
    label: 'Link',
    spec: { prefix: '[', suffix: '](https://example.com)', placeholder: 'link' },
  },
]

async function insertSnippet(spec: TextSnippetSpec) {
  if (props.disabled) return
  const textareaEl = containerRef.value?.querySelector('textarea') ?? null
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

function onModeChange(val: unknown) {
  if (val === 'edit' || val === 'split' || val === 'preview') {
    viewMode.value = val
  }
}
</script>

<template>
  <div
    ref="editorContainerRef"
    :class="
      cn('flex flex-col overflow-hidden rounded-lg border bg-card', invalid && 'border-destructive')
    "
  >
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-2.5 py-1.5"
    >
      <div class="flex flex-wrap items-center gap-0.5">
        <Button
          v-for="item in toolbarItems"
          :key="item.key"
          type="button"
          variant="ghost"
          size="icon-xs"
          :disabled="disabled || viewMode === 'preview'"
          :aria-label="item.label"
          @click="insertSnippet(item.spec)"
        >
          <component :is="item.icon" />
        </Button>
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        :model-value="viewMode"
        @update:model-value="onModeChange"
      >
        <ToggleGroupItem value="edit" :aria-label="t('form.editorEdit')">
          <Pencil class="size-3.5" />
        </ToggleGroupItem>
        <ToggleGroupItem
          value="split"
          :aria-label="t('form.editorSplit')"
          class="hidden sm:inline-flex"
        >
          <Columns2 class="size-3.5" />
        </ToggleGroupItem>
        <ToggleGroupItem value="preview" :aria-label="t('form.editorPreview')">
          <Eye class="size-3.5" />
        </ToggleGroupItem>
      </ToggleGroup>
    </div>

    <div
      :class="
        cn(
          'grid grid-cols-1',
          viewMode === 'split' && 'sm:grid-cols-2 sm:divide-x',
          config.minHeightClass ?? 'min-h-40',
        )
      "
    >
      <div v-if="viewMode !== 'preview'" class="flex flex-col">
        <Textarea
          :id="id"
          :model-value="stringValue"
          :maxlength="config.maxLength"
          :placeholder="placeholderText"
          :disabled="disabled"
          :aria-invalid="invalid ? true : undefined"
          class="min-h-40 flex-1 resize-y rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0"
          @blur="emit('blur')"
          @update:model-value="(val) => emit('update:modelValue', String(val))"
        />
      </div>

      <div v-if="viewMode !== 'edit'" class="overflow-y-auto p-3">
        <SafeMarkdownPreview :source="stringValue" :empty-text="t('form.emptyPreview')" />
      </div>
    </div>

    <div
      v-if="config.maxLength"
      class="border-t bg-muted/20 px-3 py-1 text-right text-[11px] text-muted-foreground tabular-nums"
    >
      {{ stringValue.length }} / {{ config.maxLength }}
    </div>
  </div>
</template>
