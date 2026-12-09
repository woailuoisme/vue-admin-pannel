<script setup lang="ts">
import { computed } from 'vue'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'

const {
  id = undefined,
  labelId = undefined,
  min = 0,
  max = 100,
  step = 1,
  range = false,
  unit = undefined,
  showInput = false,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  labelId?: string
  min?: number
  max?: number
  step?: number
  range?: boolean
  unit?: string
  showInput?: boolean
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const sliderValue = computed<number[]>(() => {
  const val = modelValue.value
  if (range) {
    if (Array.isArray(val) && val.length >= 2) {
      return [Number(val[0]) || min, Number(val[1]) || max]
    }
    return [min, max]
  }
  const num = typeof val === 'number' && Number.isFinite(val) ? val : min
  return [num]
})

function onSliderUpdate(next: number[] | undefined) {
  if (!next || next.length === 0) return
  modelValue.value = range ? [next[0] ?? min, next[1] ?? max] : (next[0] ?? min)
  emit('blur')
}

function onNumericInput(raw: string | number) {
  const num = Number(raw)
  if (Number.isFinite(num)) {
    modelValue.value = Math.min(max, Math.max(min, num))
  }
}

const displayValue = computed(() => {
  if (range) {
    return `${sliderValue.value[0]} - ${sliderValue.value[1]}${unit ? ` ${unit}` : ''}`
  }
  return `${sliderValue.value[0]}${unit ? ` ${unit}` : ''}`
})
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-3">
      <Slider
        :id="id"
        :min="min"
        :max="max"
        :step="step"
        :disabled="disabled"
        :aria-labelledby="labelId"
        :aria-invalid="invalid ? true : undefined"
        :model-value="sliderValue"
        class="flex-1"
        @update:model-value="onSliderUpdate"
      />

      <Input
        v-if="showInput && !range"
        type="number"
        :min="min"
        :max="max"
        :step="step"
        :disabled="disabled"
        :aria-invalid="invalid ? true : undefined"
        :model-value="sliderValue[0]"
        class="h-8 w-20 text-right tabular-nums"
        @update:model-value="onNumericInput"
        @blur="emit('blur')"
      />

      <span class="min-w-14 shrink-0 text-right text-xs font-medium text-muted-foreground tabular-nums">
        {{ displayValue }}
      </span>
    </div>
  </div>
</template>
