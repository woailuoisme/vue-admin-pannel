<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue'
import { Eye, Pencil } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from 'cn'
import { resolveLabel } from '../factories'
import type { RichEditorFieldConfig } from '../types'
import {
  MARKDOWN_TOOLBAR_PRESETS,
  MarkdownDocumentPreview,
  insertSnippetIntoTextarea,
  type TextSnippetSpec,
} from './editor-markdown'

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

async function applyFormat(spec: TextSnippetSpec) {
  if (props.disabled) return
  if (previewing.value) {
    previewing.value = false
    await nextTick()
  }
  await insertSnippetIntoTextarea(hostRef.value, stringValue.value, spec, (next) =>
    emit('update:modelValue', next),
  )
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
          v-for="item in MARKDOWN_TOOLBAR_PRESETS"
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
      <MarkdownDocumentPreview :source="stringValue" :empty-text="t('form.emptyPreview')" />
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
