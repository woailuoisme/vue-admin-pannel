<script setup lang="ts">
import { computed } from 'vue'
import { resolveLabel } from '@/lib/layout-grid'
import { TiptapEditor } from '@/components/editor'
import type { MarkdownEditorFieldConfig } from '../types'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: MarkdownEditorFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<string>({ default: '' })

const emit = defineEmits<{
  blur: []
}>()

const placeholderText = computed(() => resolveLabel(config.placeholder))

/** TiptapEditor 的 model 为 unknown，写入前统一收敛为字符串 */
const markdownValue = computed({
  get: () => modelValue.value,
  set: (next) => {
    modelValue.value = typeof next === 'string' ? next : next == null ? '' : String(next)
  },
})
</script>

<template>
  <TiptapEditor
    :id="id"
    v-model="markdownValue"
    output-format="markdown"
    :placeholder="placeholderText"
    :min-height-class="config.minHeightClass ?? 'min-h-44'"
    :max-length="config.maxLength"
    :upload-endpoint="config.uploadEndpoint"
    :default-view-mode="config.defaultViewMode ?? 'wysiwyg'"
    show-view-mode-toggle
    enable-tables
    :disabled="disabled"
    :invalid="invalid"
    @blur="emit('blur')"
  />
</template>
