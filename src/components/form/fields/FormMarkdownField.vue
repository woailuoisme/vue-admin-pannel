<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { Columns2, Eye, Pencil } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import { resolveLabel } from '../factories'
import type { MarkdownEditorFieldConfig } from '../types'
import {
  MARKDOWN_TOOLBAR_PRESETS,
  MarkdownDocumentPreview,
  insertSnippetIntoTextarea,
  type TextSnippetSpec,
} from './editor-markdown'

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

async function insertSnippet(spec: TextSnippetSpec) {
  if (props.disabled) return
  await insertSnippetIntoTextarea(containerRef.value, stringValue.value, spec, (next) =>
    emit('update:modelValue', next),
  )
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
          v-for="item in MARKDOWN_TOOLBAR_PRESETS"
          :key="item.key"
          type="button"
          variant="ghost"
          size="icon-xs"
          :disabled="disabled || viewMode === 'preview'"
          :aria-label="item.shortLabel"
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
          <Pencil />
        </ToggleGroupItem>
        <ToggleGroupItem
          value="split"
          :aria-label="t('form.editorSplit')"
          class="hidden sm:inline-flex"
        >
          <Columns2 />
        </ToggleGroupItem>
        <ToggleGroupItem value="preview" :aria-label="t('form.editorPreview')">
          <Eye />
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
        <MarkdownDocumentPreview :source="stringValue" :empty-text="t('form.emptyPreview')" />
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
