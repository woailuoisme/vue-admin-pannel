<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { Search } from '@lucide/vue'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { FilterValue } from '@/lib/api-types'
import { resolveLabel } from '@/lib/reactive'
import type { SelectFilterConfig } from '../types'
import { m } from '@/paraglide/messages'

const { filter } = defineProps<{
  filter: SelectFilterConfig
}>()

const modelValue = defineModel<FilterValue>()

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
  if (Array.isArray(modelValue.value) || modelValue.value === undefined || modelValue.value === null) return ''
  return String(modelValue.value)
})

function isOptionSelected(optValue: string): boolean {
  if (Array.isArray(modelValue.value)) {
    return modelValue.value.map(String).includes(optValue)
  }
  return modelValue.value !== undefined && modelValue.value !== null && String(modelValue.value) === optValue
}

function toggleOption(optValue: string) {
  const current = modelValue.value
  const arr = Array.isArray(current)
    ? current.map(String)
    : current !== undefined && current !== null && current !== ''
      ? [String(current)]
      : []

  const next = arr.includes(optValue) ? arr.filter((item) => item !== optValue) : [...arr, optValue]

  modelValue.value = next.length > 0 ? next : undefined
}

function handleSingleUpdate(nextVal: unknown) {
  if (typeof nextVal !== 'string' || !nextVal) {
    modelValue.value = undefined
    return
  }
  modelValue.value = nextVal
}
</script>

<template>
  <FieldSet class="gap-2">
    <FieldLegend variant="label" class="mb-0 text-xs font-medium text-muted-foreground">
      {{ filterLabel }}
    </FieldLegend>

    <InputGroup v-if="filter.searchable" class="h-8">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput v-model="query" :placeholder="m.table_search_filter_options()" class="text-xs" />
    </InputGroup>

    <FieldGroup v-if="isMulti" class="gap-1">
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
        {{ m.table_no_filter_options() }}
      </span>
    </FieldGroup>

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
        @click="singleValue === opt.value && ((modelValue = undefined), $event.preventDefault())"
      >
        <RadioGroupItem :id="`${baseId}-rad-${opt.value}`" :value="opt.value" />
        <FieldLabel :for="`${baseId}-rad-${opt.value}`" class="flex-1 cursor-pointer truncate text-sm font-normal">
          {{ opt.label }}
        </FieldLabel>
      </Field>

      <span v-if="visibleOptions.length === 0" class="px-1.5 py-1 text-xs text-muted-foreground">
        {{ m.table_no_filter_options() }}
      </span>
    </RadioGroup>
  </FieldSet>
</template>
