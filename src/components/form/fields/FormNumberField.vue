<script setup lang="ts">
import { computed } from 'vue'
import {
  NumberField,
  NumberFieldContent,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/components/ui/number-field'
import type { NumberFieldConfig } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  config: NumberFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: number]
  blur: []
}>()

const numericValue = computed(() => {
  const num = Number(props.modelValue)
  return Number.isFinite(num) ? num : 0
})

function onUpdate(val: number | undefined) {
  emit('update:modelValue', val !== undefined && Number.isFinite(val) ? val : 0)
  emit('blur')
}
</script>

<template>
  <NumberField
    :id="id"
    :model-value="numericValue"
    :min="config.min"
    :max="config.max"
    :step="config.step ?? 1"
    :disabled="disabled"
    @update:model-value="onUpdate"
  >
    <NumberFieldContent>
      <NumberFieldDecrement />
      <NumberFieldInput :aria-invalid="invalid ? true : undefined" @blur="emit('blur')" />
      <NumberFieldIncrement />
    </NumberFieldContent>
  </NumberField>
</template>
