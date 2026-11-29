<script setup lang="ts">
import { computed } from 'vue'
import { resolveLabel } from '@/lib/layout-grid'
import { TiptapEditor } from '@/components/editor'
import type { RichEditorFieldConfig } from '../types'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: RichEditorFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const placeholderText = computed(() => resolveLabel(config.placeholder))
</script>

<template>
  <TiptapEditor
    :id="id"
    v-model="modelValue"
    :output-format="config.outputFormat ?? 'markdown'"
    :placeholder="placeholderText"
    :min-height-class="config.minHeightClass ?? 'min-h-44'"
    :max-length="config.maxLength"
    :upload-endpoint="config.uploadEndpoint"
    :enable-tables="config.enableTables ?? true"
    :enable-bubble-menu="config.enableBubbleMenu ?? true"
    :enable-floating-menu="config.enableFloatingMenu ?? true"
    :disabled="disabled"
    :invalid="invalid"
    @blur="emit('blur')"
  />
</template>
