<script setup lang="ts">
import { computed } from 'vue'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import { useSelectOptions } from '../composables/useSelectOptions'
import type { AsyncOptionsFetcher, FormValues, ReactiveOpt, SelectOption, ToggleButtonColor } from '../types'
import { tryUseAppFormContext } from '../useAppForm'

const TOGGLE_ACTIVE_CLASSES: Record<ToggleButtonColor, string> = {
  primary: 'data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground',
  success: 'data-[state=on]:border-chart-2 data-[state=on]:bg-chart-2 data-[state=on]:text-primary-foreground',
  warning: 'data-[state=on]:border-chart-1 data-[state=on]:bg-chart-1 data-[state=on]:text-foreground',
  danger:
    'data-[state=on]:border-destructive data-[state=on]:bg-destructive data-[state=on]:text-destructive-foreground',
  neutral:
    'data-[state=on]:border-foreground/40 data-[state=on]:bg-secondary data-[state=on]:text-secondary-foreground',
}

const {
  id = undefined,
  labelId = undefined,
  options = undefined,
  asyncOptions = undefined,
  multiple = false,
  boolean: isBoolean = false,
  trueLabel = undefined,
  falseLabel = undefined,
  booleanIcons = false,
  colors = undefined,
  hiddenButtonLabels = false,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  labelId?: string
  options?: ReactiveOpt<readonly SelectOption[], FormValues>
  asyncOptions?: AsyncOptionsFetcher<FormValues>
  multiple?: boolean
  boolean?: boolean
  trueLabel?: string
  falseLabel?: string
  booleanIcons?: boolean
  colors?: Record<string, ToggleButtonColor>
  hiddenButtonLabels?: boolean
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const formCtx = tryUseAppFormContext()
const { options: resolvedOptions } = useSelectOptions({
  options: () => options,
  asyncOptions: () => asyncOptions,
  values: () => formCtx?.values.value ?? {},
  boolean: () => isBoolean,
  trueLabel: () => trueLabel,
  falseLabel: () => falseLabel,
  booleanIcons,
})

function getActiveClass(val: string): string {
  const color = colors?.[val]
  return color ? TOGGLE_ACTIVE_CLASSES[color] : ''
}

const normalizedModel = computed<string | string[]>(() => {
  const val = modelValue.value
  if (multiple) {
    return Array.isArray(val) ? val.map(String) : []
  }
  if (val === undefined || val === null || val === '') return ''
  return String(val)
})

function onUpdate(next: unknown) {
  if (multiple) {
    modelValue.value = Array.isArray(next) ? next.map(String) : []
  } else if (isBoolean) {
    modelValue.value = next === 'true' ? true : next === 'false' ? false : undefined
  } else {
    modelValue.value = next === undefined || next === '' ? undefined : String(next)
  }
  emit('blur')
}
</script>

<template>
  <ToggleGroup
    :id="id"
    :type="multiple ? 'multiple' : 'single'"
    variant="outline"
    :spacing="2"
    :disabled="disabled"
    :aria-labelledby="labelId"
    :aria-invalid="invalid ? true : undefined"
    :model-value="normalizedModel"
    class="flex-wrap justify-start"
    @update:model-value="onUpdate"
  >
    <ToggleGroupItem
      v-for="opt in resolvedOptions"
      :key="opt.value"
      :value="opt.value"
      :disabled="disabled || opt.disabled"
      :aria-label="opt.label"
      :class="cn('px-3 text-xs font-medium', getActiveClass(opt.value))"
    >
      <component :is="opt.icon" v-if="opt.icon" :data-icon="!hiddenButtonLabels ? 'inline-start' : undefined" />
      <span v-if="!hiddenButtonLabels">{{ opt.label }}</span>
    </ToggleGroupItem>
  </ToggleGroup>
</template>
