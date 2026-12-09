<script setup lang="ts">
import { computed } from 'vue'
import { clamp } from 'es-toolkit/math'
import { Textarea } from '@/components/ui/textarea'

const {
  id = undefined,
  placeholder = undefined,
  rows = 3,
  maxRows = 10,
  autosize = false,
  maxLength = undefined,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  placeholder?: string
  rows?: number
  maxRows?: number
  autosize?: boolean
  maxLength?: number
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const stringValue = computed(() => (modelValue.value == null ? '' : String(modelValue.value)))

const computedRows = computed(() => {
  if (!autosize) return rows
  const lineCount = stringValue.value.split('\n').length
  return clamp(lineCount, rows, maxRows)
})
</script>

<template>
  <div class="flex flex-col gap-1">
    <Textarea
      :id="id"
      :rows="computedRows"
      :maxlength="maxLength"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      :model-value="stringValue"
      @blur="emit('blur')"
      @update:model-value="(val) => (modelValue = String(val))"
    />
    <span v-if="maxLength" class="self-end text-xs text-muted-foreground tabular-nums">
      {{ stringValue.length }} / {{ maxLength }}
    </span>
  </div>
</template>
