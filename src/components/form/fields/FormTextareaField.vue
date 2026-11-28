<script setup lang="ts">
import { computed } from 'vue'
import { clamp } from 'es-toolkit/math'
import { Textarea } from '@/components/ui/textarea'
import { resolveLabel } from '../factories'
import type { TextareaFieldConfig } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  config: TextareaFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: []
}>()

const stringValue = computed(() => (props.modelValue == null ? '' : String(props.modelValue)))
const placeholderText = computed(() => resolveLabel(props.config.placeholder))

const computedRows = computed(() => {
  const minRows = props.config.rows ?? 3
  if (!props.config.autosize) return minRows
  const lineCount = stringValue.value.split('\n').length
  const maxRows = props.config.maxRows ?? 10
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
      @update:model-value="(val) => emit('update:modelValue', String(val))"
    />
    <span v-if="config.maxLength" class="self-end text-[11px] text-muted-foreground tabular-nums">
      {{ stringValue.length }} / {{ config.maxLength }}
    </span>
  </div>
</template>
