<script setup lang="ts">
import { computed } from 'vue'
import { resolveGridColumnsClass } from '@/lib/layout-grid'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from 'cn'
import type { FormValues, RadioFieldConfig } from '../types'
import { useSelectOptions } from '../composables/useSelectOptions'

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
  config: RadioFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { options: resolvedOptions } = useSelectOptions({
  options: () => config.options,
  asyncOptions: () => config.asyncOptions,
  values: () => values,
  boolean: () => config.boolean,
  trueLabel: () => config.trueLabel,
  falseLabel: () => config.falseLabel,
})

const currentStringValue = computed(() => {
  if (modelValue.value === null || modelValue.value === undefined) return ''
  return String(modelValue.value)
})

const containerClass = computed(() => {
  if (config.inline) return 'flex flex-wrap items-center gap-4'
  return resolveGridColumnsClass(config.columns ?? (config.cards ? 2 : 1))
})

function onUpdate(val: unknown) {
  const nextStr = val == null ? '' : String(val)
  modelValue.value = config.boolean ? nextStr === 'true' : nextStr
  emit('blur')
}
</script>

<template>
  <div class="@container">
    <RadioGroup
      :id="id"
      :model-value="currentStringValue"
      :disabled="disabled"
      :aria-labelledby="labelId"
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
            config.cards && currentStringValue === opt.value && 'border-primary bg-primary/5 ring-1 ring-primary/30',
            (disabled || opt.disabled) && 'cursor-not-allowed opacity-60',
          )
        "
      >
        <RadioGroupItem
          :id="`${id}-${opt.value}`"
          :value="opt.value"
          :disabled="disabled || opt.disabled"
          :aria-invalid="invalid ? true : undefined"
          class="mt-0.5"
        />
        <span class="flex min-w-0 flex-col gap-0.5">
          <span class="flex items-center gap-1.5">
            <component :is="opt.icon" v-if="opt.icon" class="size-4 text-muted-foreground" />
            <span class="text-sm font-medium leading-tight">{{ opt.label }}</span>
          </span>
          <span v-if="opt.description" class="text-xs text-muted-foreground">
            {{ opt.description }}
          </span>
        </span>
      </label>
    </RadioGroup>
  </div>
</template>
