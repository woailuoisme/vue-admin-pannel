<script setup lang="ts">
import { computed } from 'vue'
import type { AcceptableValue } from 'reka-ui'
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
import { resolveReactiveOpt } from '@/lib/reactive'
import { useSelectOptions } from '../composables/useSelectOptions'
import type { AsyncOptionsFetcher, FormValues, ReactiveOpt, SelectOption, SelectOptionGroup } from '../types'
import { tryUseAppFormContext } from '../useAppForm'

const NULL_SENTINEL = '__VUE_ADMIN_NULL__'

function isOptionGroup(item: SelectOption | SelectOptionGroup): item is SelectOptionGroup {
  return 'options' in item && Array.isArray(item.options)
}

const {
  id = undefined,
  options = undefined,
  asyncOptions = undefined,
  placeholder = undefined,
  multiple = false,
  nullableLabel = undefined,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  options?: ReactiveOpt<readonly (SelectOption | SelectOptionGroup)[], FormValues>
  asyncOptions?: AsyncOptionsFetcher<FormValues>
  placeholder?: string
  multiple?: boolean
  nullableLabel?: string
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const formCtx = tryUseAppFormContext()
const currentValues = computed<FormValues>(() => formCtx?.values.value ?? {})

const { options: asyncResolvedOptions, loading: asyncLoading } = useSelectOptions({
  asyncOptions: () => asyncOptions,
  values: () => currentValues.value,
})

const displayGroups = computed<readonly SelectOptionGroup[]>(() => {
  if (asyncOptions) {
    return [{ label: '', options: asyncResolvedOptions.value }]
  }
  const source = options ? resolveReactiveOpt(options, typeof options === 'function' ? currentValues.value : {}) : []
  if (source.length === 0) return [{ label: '', options: [] }]
  if (source.some(isOptionGroup)) {
    return source.filter(isOptionGroup)
  }
  return [{ label: '', options: source as readonly SelectOption[] }]
})

const normalizedModel = computed<AcceptableValue | AcceptableValue[]>(() => {
  const val = modelValue.value
  if (multiple) {
    return Array.isArray(val) ? val.map(String) : []
  }
  if (val === undefined || val === null || val === '') {
    return nullableLabel ? NULL_SENTINEL : ''
  }
  return String(val)
})

function onUpdate(next: AcceptableValue) {
  if (multiple) {
    modelValue.value = Array.isArray(next) ? next.map(String) : []
  } else {
    modelValue.value = next === NULL_SENTINEL || next == null ? undefined : String(next)
  }
  emit('blur')
}
</script>

<template>
  <Select :model-value="normalizedModel" :multiple="multiple" :disabled="disabled" @update:model-value="onUpdate">
    <SelectTrigger :id="id" :aria-invalid="invalid ? true : undefined">
      <SelectValue :placeholder="placeholder" />
      <Spinner v-if="asyncLoading" class="ml-auto" />
    </SelectTrigger>
    <SelectContent>
      <SelectGroup v-for="(grp, gIdx) in displayGroups" :key="grp.label || gIdx">
        <SelectLabel v-if="grp.label">{{ grp.label }}</SelectLabel>
        <SelectItem v-if="gIdx === 0 && nullableLabel && !multiple" :value="NULL_SENTINEL">
          {{ nullableLabel }}
        </SelectItem>
        <SelectItem v-for="opt in grp.options" :key="opt.value" :value="opt.value" :disabled="opt.disabled">
          {{ opt.label }}
        </SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
</template>
