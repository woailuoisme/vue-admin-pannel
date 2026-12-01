<script setup lang="ts">
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Slider } from '@/components/ui/slider'
import type { SliderFieldConfig } from '../types'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: SliderFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const minVal = computed(() => config.min ?? 0)
const maxVal = computed(() => config.max ?? 100)
const stepVal = computed(() => config.step ?? 1)

const sliderArray = computed<number[]>(() => {
  if (config.range) {
    if (Array.isArray(modelValue.value) && modelValue.value.length >= 2) {
      return [Number(modelValue.value[0]), Number(modelValue.value[1])]
    }
    return [minVal.value, maxVal.value]
  }
  const num = Number(modelValue.value)
  return [Number.isFinite(num) ? num : minVal.value]
})

const valueDisplay = computed(() => {
  const unit = config.unit ?? ''
  if (config.range) {
    const [start, end] = sliderArray.value
    return `${start}${unit} – ${end}${unit}`
  }
  return `${sliderArray.value[0]}${unit}`
})

function onUpdate(val: number[] | undefined) {
  if (!val || val.length === 0) return
  if (config.range) {
    modelValue.value = [val[0] ?? minVal.value, val[1] ?? maxVal.value]
  } else {
    modelValue.value = val[0] ?? minVal.value
  }
  emit('blur')
}
</script>

<template>
  <div class="flex flex-col gap-2 pt-1">
    <div class="flex items-center gap-3">
      <Slider
        :id="id"
        :model-value="sliderArray"
        :min="minVal"
        :max="maxVal"
        :step="stepVal"
        :disabled="disabled"
        :aria-invalid="invalid ? true : undefined"
        class="flex-1"
        @update:model-value="onUpdate"
      />
      <Badge
        v-if="config.showValue !== false"
        variant="outline"
        class="min-w-14 shrink-0 justify-center tabular-nums"
      >
        {{ valueDisplay }}
      </Badge>
    </div>

    <div class="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
      <span>{{ minVal }}{{ config.unit ?? '' }}</span>
      <span>{{ maxVal }}{{ config.unit ?? '' }}</span>
    </div>
  </div>
</template>
