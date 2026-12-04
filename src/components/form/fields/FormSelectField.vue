<script setup lang="ts">
import { computed } from 'vue'
import { resolveLabel, resolveReactiveOpt } from '@/lib/reactive'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import type { FormValues, SelectFieldConfig, SelectOption, SelectOptionGroup } from '../types'
import { useSelectOptions } from '../composables/useSelectOptions'

const NULL_SENTINEL = '__form_null__'

const {
  id,
  values,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  values: FormValues
  config: SelectFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

function isOptionGroup(item: SelectOption | SelectOptionGroup): item is SelectOptionGroup {
  return 'options' in item && Array.isArray(item.options)
}

const { options: asyncResolvedOptions, loading: asyncLoading } = useSelectOptions({
  asyncOptions: () => config.asyncOptions,
  values: () => values,
})

const rawOptions = computed(() =>
  config.asyncOptions ? asyncResolvedOptions.value : resolveReactiveOpt(config.options, values),
)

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

const nullableText = computed(() => resolveLabel(config.nullableLabel))
const placeholderText = computed(() => resolveLabel(config.placeholder))
const displayGroups = computed<SelectOptionGroup[]>(() => {
  if (normalizedGroups.value.length === 0 && nullableText.value && !config.multiple) {
    return [{ label: '', options: [] }]
  }
  return normalizedGroups.value
})

const normalizedModel = computed(() => {
  if (config.multiple) {
    return Array.isArray(modelValue.value) ? modelValue.value.map(String) : []
  }
  if (modelValue.value === null && config.nullableLabel) {
    return NULL_SENTINEL
  }
  return modelValue.value == null ? '' : String(modelValue.value)
})

function onUpdate(val: unknown) {
  if (config.multiple) {
    modelValue.value = Array.isArray(val) ? val.map(String) : val != null ? [String(val)] : []
  } else if (val === NULL_SENTINEL) {
    modelValue.value = null
  } else {
    modelValue.value = val == null ? '' : String(val)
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
      <Spinner v-if="asyncLoading" class="ml-auto" />
    </SelectTrigger>
    <SelectContent>
      <SelectGroup v-for="(grp, gIdx) in displayGroups" :key="grp.label || gIdx">
        <SelectLabel v-if="grp.label">{{ grp.label }}</SelectLabel>
        <SelectItem v-if="gIdx === 0 && nullableText && !config.multiple" :value="NULL_SENTINEL">
          {{ nullableText }}
        </SelectItem>
        <SelectItem v-for="opt in grp.options" :key="opt.value" :value="opt.value" :disabled="opt.disabled">
          {{ opt.label }}
        </SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
</template>
