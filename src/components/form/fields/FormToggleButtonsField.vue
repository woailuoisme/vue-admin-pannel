<script setup lang="ts">
import { computed } from 'vue'
import { Check, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import { resolveLabel, resolveReactiveOpt } from '../factories'
import type {
  FormValues,
  SelectOption,
  ToggleButtonColor,
  ToggleButtonsFieldConfig,
} from '../types'

const COLOR_ACTIVE_CLASSES: Record<ToggleButtonColor, string> = {
  primary:
    'data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:border-primary',
  success:
    'data-[state=on]:bg-(--chart-2) data-[state=on]:text-white data-[state=on]:border-(--chart-2)',
  warning:
    'data-[state=on]:bg-(--chart-4) data-[state=on]:text-foreground data-[state=on]:border-(--chart-4)',
  danger:
    'data-[state=on]:bg-destructive data-[state=on]:text-white data-[state=on]:border-destructive',
  neutral: 'data-[state=on]:bg-secondary data-[state=on]:text-secondary-foreground',
}

const props = defineProps<{
  id: string
  modelValue: unknown
  values: FormValues
  config: ToggleButtonsFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string | string[] | boolean | null]
  blur: []
}>()

const { t } = useI18n()

const resolvedOptions = computed<readonly SelectOption[]>(() => {
  if (props.config.boolean) {
    return [
      {
        label: resolveLabel(props.config.trueLabel) || t('table.ternary.yes'),
        value: 'true',
        icon: Check,
      },
      {
        label: resolveLabel(props.config.falseLabel) || t('table.ternary.no'),
        value: 'false',
        icon: X,
      },
    ]
  }
  return props.config.options ? resolveReactiveOpt(props.config.options, props.values) : []
})

const normalizedModel = computed<string | string[]>(() => {
  if (props.config.multiple) {
    return Array.isArray(props.modelValue) ? props.modelValue.map(String) : []
  }
  if (props.modelValue === null || props.modelValue === undefined) return ''
  return String(props.modelValue)
})

function resolveColorClass(val: string): string {
  const custom = props.config.colors?.[val]
  if (custom) return COLOR_ACTIVE_CLASSES[custom]
  if (props.config.boolean) {
    return val === 'true' ? COLOR_ACTIVE_CLASSES.success : COLOR_ACTIVE_CLASSES.danger
  }
  return COLOR_ACTIVE_CLASSES.primary
}

function onUpdate(val: unknown) {
  if (props.config.multiple) {
    const arr = Array.isArray(val) ? val.map(String) : val ? [String(val)] : []
    emit('update:modelValue', arr)
  } else if (props.config.boolean) {
    if (val === 'true') emit('update:modelValue', true)
    else if (val === 'false') emit('update:modelValue', false)
    else emit('update:modelValue', null)
  } else if (val === undefined || val === '') {
    if (!props.config.required) {
      emit('update:modelValue', '')
    }
  } else {
    emit('update:modelValue', String(val))
  }
  emit('blur')
}
</script>

<template>
  <ToggleGroup
    :id="id"
    :type="config.multiple ? 'multiple' : 'single'"
    variant="outline"
    :disabled="disabled"
    :aria-invalid="invalid ? true : undefined"
    :model-value="normalizedModel"
    class="flex flex-wrap justify-start gap-1.5"
    @update:model-value="onUpdate"
  >
    <ToggleGroupItem
      v-for="opt in resolvedOptions"
      :key="opt.value"
      :value="opt.value"
      :disabled="disabled || opt.disabled"
      :aria-label="opt.label"
      :class="cn('rounded-md border px-3 text-xs font-medium', resolveColorClass(opt.value))"
    >
      <component :is="opt.icon" v-if="opt.icon" />
      <span v-if="!config.hiddenButtonLabels">{{ opt.label }}</span>
    </ToggleGroupItem>
  </ToggleGroup>
</template>
