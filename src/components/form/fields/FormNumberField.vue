<script setup lang="ts">
import { computed } from 'vue'
import { resolveLabel } from '@/lib/layout-grid'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import {
  NumberField,
  NumberFieldContent,
  NumberFieldDecrement,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@/components/ui/number-field'
import type { NumberFieldConfig } from '../types'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: NumberFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const placeholderText = computed(() => resolveLabel(config.placeholder))
const showStepper = computed(() => config.stepper !== false && !config.unit)

const numericValue = computed<number | undefined>(() => {
  if (modelValue.value === null || modelValue.value === undefined || modelValue.value === '') {
    return undefined
  }
  const num = Number(modelValue.value)
  return Number.isFinite(num) ? num : undefined
})

function onUpdate(val: number | string | undefined) {
  if (val === '' || val === null || val === undefined) {
    modelValue.value = undefined
    emit('blur')
    return
  }
  const raw = typeof val === 'number' ? val : Number(val)
  if (Number.isFinite(raw)) {
    modelValue.value = config.integer ? Math.trunc(raw) : raw
  }
  emit('blur')
}
</script>

<template>
  <NumberField
    v-if="showStepper"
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
      <NumberFieldInput
        :placeholder="placeholderText"
        :aria-invalid="invalid ? true : undefined"
        @blur="emit('blur')"
      />
      <NumberFieldIncrement />
    </NumberFieldContent>
  </NumberField>

  <InputGroup v-else-if="config.unit">
    <InputGroupInput
      :id="id"
      type="number"
      :model-value="numericValue === undefined ? '' : String(numericValue)"
      :min="config.min"
      :max="config.max"
      :step="config.step ?? 1"
      :placeholder="placeholderText"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      @update:model-value="onUpdate"
      @blur="emit('blur')"
    />
    <InputGroupAddon align="inline-end">
      <InputGroupText>{{ config.unit }}</InputGroupText>
    </InputGroupAddon>
  </InputGroup>

  <NumberField
    v-else
    :id="id"
    :model-value="numericValue"
    :min="config.min"
    :max="config.max"
    :step="config.step ?? 1"
    :disabled="disabled"
    @update:model-value="onUpdate"
  >
    <NumberFieldContent>
      <NumberFieldInput
        :placeholder="placeholderText"
        :aria-invalid="invalid ? true : undefined"
        @blur="emit('blur')"
      />
    </NumberFieldContent>
  </NumberField>
</template>
