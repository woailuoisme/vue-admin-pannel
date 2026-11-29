<script setup lang="ts">
import { computed } from 'vue'
import { clamp } from 'es-toolkit/math'
import { resolveLabel } from '@/lib/layout-grid'
import { Textarea } from '@/components/ui/textarea'
import type { TextareaFieldConfig } from '../types'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: TextareaFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const stringValue = computed(() => (modelValue.value == null ? '' : String(modelValue.value)))
const placeholderText = computed(() => resolveLabel(config.placeholder))

const computedRows = computed(() => {
  const minRows = config.rows ?? 3
  if (!config.autosize) return minRows
  const lineCount = stringValue.value.split('\n').length
  const maxRows = config.maxRows ?? 10
  return clamp(lineCount, minRows, maxRows)
})
</script>

<template>
  <div class="flex flex-col gap-1">
    <Textarea
      :id="id"
      :rows="computedRows"
      :maxlength="config.maxLength"
      :placeholder="placeholderText"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      :model-value="stringValue"
      @blur="emit('blur')"
      @update:model-value="(val) => (modelValue = String(val))"
    />
    <span v-if="config.maxLength" class="self-end text-xs text-muted-foreground tabular-nums">
      {{ stringValue.length }} / {{ config.maxLength }}
    </span>
  </div>
</template>
