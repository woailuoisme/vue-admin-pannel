<script setup lang="ts">
import { computed } from 'vue'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from 'cn'
import { useSelectOptions } from '../composables/useSelectOptions'
import type { AsyncOptionsFetcher, FormValues, ReactiveOpt, SelectOption } from '../types'
import { tryUseAppFormContext } from '../useAppForm'

const COLS_CLASS: Record<1 | 2 | 3 | 4, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
}

const {
  id = undefined,
  labelId = undefined,
  options = undefined,
  asyncOptions = undefined,
  inline = false,
  columns = undefined,
  cards = false,
  boolean: isBoolean = false,
  trueLabel = undefined,
  falseLabel = undefined,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  labelId?: string
  options?: ReactiveOpt<readonly SelectOption[], FormValues>
  asyncOptions?: AsyncOptionsFetcher<FormValues>
  inline?: boolean
  columns?: 1 | 2 | 3 | 4
  cards?: boolean
  boolean?: boolean
  trueLabel?: string
  falseLabel?: string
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
})

const normalizedModel = computed(() => {
  const val = modelValue.value
  if (val === undefined || val === null || val === '') return ''
  return String(val)
})

const layoutClass = computed(() => {
  if (inline) return 'flex flex-wrap items-center gap-4'
  if (columns) return cn('grid gap-3', COLS_CLASS[columns])
  return 'grid gap-2.5'
})

function onUpdate(val: unknown) {
  const str = String(val ?? '')
  modelValue.value = isBoolean ? str === 'true' : str
  emit('blur')
}
</script>

<template>
  <RadioGroup
    :id="id"
    :model-value="normalizedModel"
    :disabled="disabled"
    :aria-labelledby="labelId"
    :aria-invalid="invalid ? true : undefined"
    :class="layoutClass"
    @update:model-value="onUpdate"
  >
    <Label
      v-for="opt in resolvedOptions"
      :key="opt.value"
      :class="
        cn(
          'flex cursor-pointer items-start gap-2.5 font-normal',
          cards &&
            'rounded-lg border p-3 transition-colors hover:bg-muted/40 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5',
          (disabled || opt.disabled) && 'cursor-not-allowed opacity-60',
        )
      "
    >
      <RadioGroupItem :value="opt.value" :disabled="disabled || opt.disabled" class="mt-0.5" />
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="flex items-center gap-1.5 text-sm font-medium leading-none">
          <component :is="opt.icon" v-if="opt.icon" class="size-4 text-muted-foreground" />
          {{ opt.label }}
        </span>
        <span v-if="opt.description" class="text-xs text-muted-foreground">{{ opt.description }}</span>
      </span>
    </Label>
  </RadioGroup>
</template>
