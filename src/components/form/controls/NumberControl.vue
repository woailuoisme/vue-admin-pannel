<script setup lang="ts">
import { computed } from 'vue'
import {
  NumberField,
  NumberFieldContent,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/components/ui/number-field'

const {
  id = undefined,
  min = undefined,
  max = undefined,
  step = undefined,
  unit = undefined,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  min?: number
  max?: number
  step?: number
  unit?: string
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const numericModel = computed<number | undefined>(() => {
  const val = modelValue.value
  if (val === undefined || val === null || val === '') return undefined
  const num = Number(val)
  return Number.isFinite(num) ? num : undefined
})

function onUpdate(next: number | undefined) {
  modelValue.value = next === undefined || Number.isNaN(next) ? undefined : next
  emit('blur')
}
</script>

<template>
  <div class="flex items-center gap-2">
    <NumberField
      class="flex-1"
      :min="min"
      :max="max"
      :step="step"
      :disabled="disabled"
      :model-value="numericModel"
      @update:model-value="onUpdate"
    >
      <NumberFieldContent>
        <NumberFieldDecrement />
        <NumberFieldInput :id="id" :aria-invalid="invalid ? true : undefined" @blur="emit('blur')" />
        <NumberFieldIncrement />
      </NumberFieldContent>
    </NumberField>
    <span v-if="unit" class="shrink-0 text-xs font-medium text-muted-foreground">{{ unit }}</span>
  </div>
</template>
