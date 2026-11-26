<script setup lang="ts">
import { computed } from 'vue'
import { Slider } from '@/components/ui/slider'
import type { SliderFieldConfig } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  config: SliderFieldConfig
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: number | [number, number]]
  blur: []
}>()

const minVal = computed(() => props.config.min ?? 0)
const maxVal = computed(() => props.config.max ?? 100)
const stepVal = computed(() => props.config.step ?? 1)

const sliderArray = computed<number[]>(() => {
  if (props.config.range) {
    if (Array.isArray(props.modelValue) && props.modelValue.length >= 2) {
      return [Number(props.modelValue[0]), Number(props.modelValue[1])]
    }
    return [minVal.value, maxVal.value]
  }
  const num = Number(props.modelValue)
  return [Number.isFinite(num) ? num : minVal.value]
})

const valueDisplay = computed(() => {
  const unit = props.config.unit ?? ''
  if (props.config.range) {
    const [start, end] = sliderArray.value
    return `${start}${unit} – ${end}${unit}`
  }
  return `${sliderArray.value[0]}${unit}`
})

function onUpdate(val: number[] | undefined) {
  if (!val || val.length === 0) return
  if (props.config.range) {
    emit('update:modelValue', [val[0] ?? minVal.value, val[1] ?? maxVal.value])
  } else {
    emit('update:modelValue', val[0] ?? minVal.value)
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
        class="flex-1"
        @update:model-value="onUpdate"
      />
      <span
        v-if="config.showValue !== false"
        class="min-w-14 shrink-0 rounded-md border bg-muted/40 px-2 py-0.5 text-center text-xs font-medium tabular-nums"
      >
        {{ valueDisplay }}
      </span>
    </div>

    <div class="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
      <span>{{ minVal }}{{ config.unit ?? '' }}</span>
      <span>{{ maxVal }}{{ config.unit ?? '' }}</span>
    </div>
  </div>
</template>
