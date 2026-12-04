<script setup lang="ts">
import { computed } from 'vue'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import type { FormValues, ToggleButtonColor, ToggleButtonsFieldConfig } from '../types'
import { useSelectOptions } from '../composables/useSelectOptions'

const COLOR_ACTIVE_CLASSES: Record<ToggleButtonColor, string> = {
  primary: 'data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:border-primary',
  success: 'data-[state=on]:bg-chart-2 data-[state=on]:text-primary-foreground data-[state=on]:border-chart-2',
  warning: 'data-[state=on]:bg-chart-1 data-[state=on]:text-foreground data-[state=on]:border-chart-1',
  danger: 'data-[state=on]:bg-destructive data-[state=on]:text-primary-foreground data-[state=on]:border-destructive',
  neutral: 'data-[state=on]:bg-secondary data-[state=on]:text-secondary-foreground',
}

const {
  id,
  labelId = undefined,
  values,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  labelId?: string
  values: FormValues
  config: ToggleButtonsFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { options: baseOptions } = useSelectOptions({
  options: () => config.options,
  asyncOptions: () => config.asyncOptions,
  values: () => values,
  boolean: () => config.boolean,
  trueLabel: () => config.trueLabel,
  falseLabel: () => config.falseLabel,
  booleanIcons: true,
})

function resolveColorClass(val: string): string {
  const custom = config.colors?.[val]
  if (custom) return COLOR_ACTIVE_CLASSES[custom]
  if (config.boolean) {
    return val === 'true' ? COLOR_ACTIVE_CLASSES.success : COLOR_ACTIVE_CLASSES.danger
  }
  return COLOR_ACTIVE_CLASSES.primary
}

const resolvedItems = computed(() =>
  baseOptions.value.map((opt) => ({
    label: opt.label,
    value: opt.value,
    icon: opt.icon,
    disabled: opt.disabled,
    activeClass: resolveColorClass(opt.value),
  })),
)

const normalizedModel = computed<string | string[]>(() => {
  if (config.multiple) {
    return Array.isArray(modelValue.value) ? modelValue.value.map(String) : []
  }
  if (modelValue.value === null || modelValue.value === undefined) return ''
  return String(modelValue.value)
})

function onUpdate(val: unknown) {
  if (config.multiple) {
    modelValue.value = Array.isArray(val) ? val.map(String) : val ? [String(val)] : []
  } else if (config.boolean) {
    if (val === 'true') modelValue.value = true
    else if (val === 'false') modelValue.value = false
    else modelValue.value = null
  } else if (val === undefined || val === '') {
    if (!config.required) {
      modelValue.value = ''
    }
  } else {
    modelValue.value = String(val)
  }
  emit('blur')
}
</script>

<template>
  <ToggleGroup
    :id="id"
    :type="config.multiple ? 'multiple' : 'single'"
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
      v-for="opt in resolvedItems"
      :key="opt.value"
      :value="opt.value"
      :disabled="disabled || opt.disabled"
      :aria-label="opt.label"
      :class="cn('px-3 text-xs font-medium', opt.activeClass)"
    >
      <component :is="opt.icon" v-if="opt.icon" :data-icon="!config.hiddenButtonLabels ? 'inline-start' : undefined" />
      <span v-if="!config.hiddenButtonLabels">{{ opt.label }}</span>
    </ToggleGroupItem>
  </ToggleGroup>
</template>
