<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from 'cn'
import { resolveGridColumnsClass, resolveLabel, resolveReactiveOpt } from '../factories'
import type { FormValues, RadioFieldConfig, SelectOption } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  values: FormValues
  config: RadioFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string | boolean]
  blur: []
}>()

const { t } = useI18n()

const resolvedOptions = computed<readonly SelectOption[]>(() => {
  if (props.config.boolean) {
    return [
      { label: resolveLabel(props.config.trueLabel) || t('table.ternary.yes'), value: 'true' },
      { label: resolveLabel(props.config.falseLabel) || t('table.ternary.no'), value: 'false' },
    ]
  }
  return resolveReactiveOpt(props.config.options, props.values)
})

const currentStringValue = computed(() => {
  if (props.modelValue === null || props.modelValue === undefined) return ''
  return String(props.modelValue)
})

const containerClass = computed(() => {
  if (props.config.inline) return 'flex flex-wrap items-center gap-4'
  return resolveGridColumnsClass(props.config.columns ?? (props.config.cards ? 2 : 1))
})

function onUpdate(val: unknown) {
  const nextStr = val == null ? '' : String(val)
  if (props.config.boolean) {
    emit('update:modelValue', nextStr === 'true')
  } else {
    emit('update:modelValue', nextStr)
  }
  emit('blur')
}
</script>

<template>
  <RadioGroup
    :model-value="currentStringValue"
    :disabled="disabled"
    :aria-invalid="invalid ? true : undefined"
    :class="containerClass"
    @update:model-value="onUpdate"
  >
    <label
      v-for="opt in resolvedOptions"
      :key="opt.value"
      :for="`${id}-${opt.value}`"
      :class="
        cn(
          'flex cursor-pointer items-start gap-2.5',
          config.cards && 'rounded-lg border p-3 transition-colors hover:bg-muted/40',
          config.cards &&
            currentStringValue === opt.value &&
            'border-primary bg-primary/5 ring-1 ring-primary/30',
          (disabled || opt.disabled) && 'cursor-not-allowed opacity-60',
        )
      "
    >
      <RadioGroupItem
        :id="`${id}-${opt.value}`"
        :value="opt.value"
        :disabled="disabled || opt.disabled"
        class="mt-0.5"
      />
      <div class="flex min-w-0 flex-col gap-0.5">
        <div class="flex items-center gap-1.5">
          <component :is="opt.icon" v-if="opt.icon" class="size-4 text-muted-foreground" />
          <span class="text-sm font-medium leading-tight">{{ opt.label }}</span>
        </div>
        <span v-if="opt.description" class="text-xs text-muted-foreground">
          {{ opt.description }}
        </span>
      </div>
    </label>
  </RadioGroup>
</template>
