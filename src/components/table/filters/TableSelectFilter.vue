<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { Search } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { FilterValue } from '@/lib/api-types'
import { resolveLabel } from '@/lib/layout-grid'
import type { SelectFilterConfig } from '../types'

const { filter, modelValue } = defineProps<{
  filter: SelectFilterConfig
  modelValue: FilterValue
}>()

const emit = defineEmits<{
  'update:modelValue': [value: FilterValue]
}>()

const { t } = useI18n()
const baseId = useId()
const query = shallowRef('')

const filterLabel = computed(() => resolveLabel(filter.label))
const resolvedOptions = computed(() =>
  filter.options.map((opt) => ({
    value: opt.value,
    label: resolveLabel(opt.label),
  })),
)

const visibleOptions = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return resolvedOptions.value
  return resolvedOptions.value.filter(
    (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q),
  )
})

const isMulti = computed(() => filter.multiple !== false)

const singleValue = computed(() => {
  if (Array.isArray(modelValue) || modelValue === undefined || modelValue === null) return ''
  return String(modelValue)
})

function isOptionSelected(optValue: string): boolean {
  if (Array.isArray(modelValue)) {
    return modelValue.map(String).includes(optValue)
  }
  return modelValue !== undefined && modelValue !== null && String(modelValue) === optValue
}

function toggleOption(optValue: string) {
  if (!isMulti.value) {
    const next = modelValue !== undefined && String(modelValue) === optValue ? undefined : optValue
    emit('update:modelValue', next)
    return
  }

  const arr = Array.isArray(modelValue)
    ? modelValue.map(String)
    : modelValue !== undefined && modelValue !== null && modelValue !== ''
      ? [String(modelValue)]
      : []

  const next = arr.includes(optValue) ? arr.filter((item) => item !== optValue) : [...arr, optValue]

  emit('update:modelValue', next.length > 0 ? next : undefined)
}

function handleSingleUpdate(nextVal: unknown) {
  if (typeof nextVal !== 'string' || !nextVal) {
    emit('update:modelValue', undefined)
    return
  }
  emit('update:modelValue', nextVal)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <span class="text-xs font-medium text-muted-foreground">{{ filterLabel }}</span>

    <InputGroup v-if="filter.searchable" class="h-8">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput v-model="query" :placeholder="t('table.searchFilterOptions')" class="h-8 text-xs" />
    </InputGroup>

    <div v-if="isMulti" class="flex flex-col gap-1">
      <Field
        v-for="opt in visibleOptions"
        :key="opt.value"
        orientation="horizontal"
        class="gap-2 rounded-md px-1.5 py-1 hover:bg-muted"
      >
        <Checkbox
          :id="`${baseId}-chk-${opt.value}`"
          :model-value="isOptionSelected(opt.value)"
          @update:model-value="() => toggleOption(opt.value)"
        />
        <FieldLabel :for="`${baseId}-chk-${opt.value}`" class="flex-1 cursor-pointer truncate text-sm font-normal">
          {{ opt.label }}
        </FieldLabel>
      </Field>

      <span v-if="visibleOptions.length === 0" class="px-1.5 py-1 text-xs text-muted-foreground">
        {{ t('table.noFilterOptions') }}
      </span>
    </div>

    <RadioGroup
      v-else
      :model-value="singleValue"
      :aria-label="filterLabel"
      class="flex flex-col gap-1"
      @update:model-value="handleSingleUpdate"
    >
      <Field
        v-for="opt in visibleOptions"
        :key="opt.value"
        orientation="horizontal"
        class="gap-2 rounded-md px-1.5 py-1 hover:bg-muted"
        @click="singleValue === opt.value && (emit('update:modelValue', undefined), $event.preventDefault())"
      >
        <RadioGroupItem :id="`${baseId}-rad-${opt.value}`" :value="opt.value" />
        <FieldLabel :for="`${baseId}-rad-${opt.value}`" class="flex-1 cursor-pointer truncate text-sm font-normal">
          {{ opt.label }}
        </FieldLabel>
      </Field>

      <span v-if="visibleOptions.length === 0" class="px-1.5 py-1 text-xs text-muted-foreground">
        {{ t('table.noFilterOptions') }}
      </span>
    </RadioGroup>
  </div>
</template>
