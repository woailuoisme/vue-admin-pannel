<script setup lang="ts">
import { computed } from 'vue'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { resolveLabel, resolveReactiveOpt } from '../factories'
import type { FormValues, SelectFieldConfig, SelectOption, SelectOptionGroup } from '../types'

const NULL_SENTINEL = '__form_null__'

const props = defineProps<{
  id: string
  modelValue: unknown
  values: FormValues
  config: SelectFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string | string[] | null]
  blur: []
}>()

function isOptionGroup(item: SelectOption | SelectOptionGroup): item is SelectOptionGroup {
  return 'options' in item && Array.isArray(item.options)
}

const rawOptions = computed(() => resolveReactiveOpt(props.config.options, props.values))

const normalizedGroups = computed<SelectOptionGroup[]>(() => {
  const groups: SelectOptionGroup[] = []
  const ungrouped: SelectOption[] = []
  for (const item of rawOptions.value) {
    if (isOptionGroup(item)) {
      groups.push(item)
    } else {
      ungrouped.push(item)
    }
  }
  if (ungrouped.length > 0) {
    groups.unshift({ label: '', options: ungrouped })
  }
  return groups
})

const nullableText = computed(() => resolveLabel(props.config.nullableLabel))
const placeholderText = computed(() => resolveLabel(props.config.placeholder))

const normalizedModel = computed(() => {
  if (props.config.multiple) {
    return Array.isArray(props.modelValue) ? props.modelValue.map(String) : []
  }
  if (props.modelValue === null && props.config.nullableLabel) {
    return NULL_SENTINEL
  }
  return props.modelValue == null ? '' : String(props.modelValue)
})

function onUpdate(val: unknown) {
  if (props.config.multiple) {
    const arr = Array.isArray(val) ? val.map(String) : val != null ? [String(val)] : []
    emit('update:modelValue', arr)
  } else if (val === NULL_SENTINEL) {
    emit('update:modelValue', null)
  } else {
    emit('update:modelValue', val == null ? '' : String(val))
  }
  emit('blur')
}
</script>

<template>
  <Select
    :model-value="normalizedModel"
    :multiple="Boolean(config.multiple)"
    :disabled="disabled"
    @update:model-value="onUpdate"
  >
    <SelectTrigger :id="id" :aria-invalid="invalid ? true : undefined">
      <SelectValue :placeholder="placeholderText" />
    </SelectTrigger>
    <SelectContent>
      <SelectGroup v-for="(grp, gIdx) in normalizedGroups" :key="grp.label || gIdx">
        <SelectLabel v-if="grp.label">{{ grp.label }}</SelectLabel>
        <SelectItem v-if="gIdx === 0 && nullableText && !config.multiple" :value="NULL_SENTINEL">
          {{ nullableText }}
        </SelectItem>
        <SelectItem
          v-for="opt in grp.options"
          :key="opt.value"
          :value="opt.value"
          :disabled="opt.disabled"
        >
          {{ opt.label }}
        </SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
</template>
