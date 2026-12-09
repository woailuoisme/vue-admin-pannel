<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Search } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { cn } from 'cn'
import { useSelectOptions } from '../composables/useSelectOptions'
import type { AsyncOptionsFetcher, FormValues, ReactiveOpt, SelectOption } from '../types'
import { tryUseAppFormContext } from '../useAppForm'
import { m } from '@/paraglide/messages'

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
  columns = 1,
  searchable = false,
  searchPlaceholder = undefined,
  bulkToggleable = false,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  labelId?: string
  options?: ReactiveOpt<readonly SelectOption[], FormValues>
  asyncOptions?: AsyncOptionsFetcher<FormValues>
  columns?: 1 | 2 | 3 | 4
  searchable?: boolean
  searchPlaceholder?: string
  bulkToggleable?: boolean
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const formCtx = tryUseAppFormContext()
const searchQuery = shallowRef('')

const { options: resolvedOptions } = useSelectOptions({
  options: () => options,
  asyncOptions: () => asyncOptions,
  values: () => formCtx?.values.value ?? {},
})

const selectedSet = computed(() => new Set(Array.isArray(modelValue.value) ? modelValue.value.map(String) : []))

const filteredOptions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return resolvedOptions.value
  return resolvedOptions.value.filter(
    (opt) => opt.label.toLowerCase().includes(q) || opt.description?.toLowerCase().includes(q),
  )
})

const selectableValues = computed(() => filteredOptions.value.filter((opt) => !opt.disabled).map((opt) => opt.value))

const allSelected = computed(
  () => selectableValues.value.length > 0 && selectableValues.value.every((v) => selectedSet.value.has(v)),
)

function toggleOne(value: string, checked: boolean | 'indeterminate') {
  if (disabled) return
  const next = new Set(selectedSet.value)
  if (checked === true) {
    next.add(value)
  } else {
    next.delete(value)
  }
  modelValue.value = Array.from(next)
  emit('blur')
}

function toggleAll() {
  if (disabled) return
  const next = new Set(selectedSet.value)
  if (allSelected.value) {
    for (const v of selectableValues.value) next.delete(v)
  } else {
    for (const v of selectableValues.value) next.add(v)
  }
  modelValue.value = Array.from(next)
  emit('blur')
}
</script>

<template>
  <div
    :id="id"
    role="group"
    :aria-labelledby="labelId"
    :aria-invalid="invalid ? true : undefined"
    class="flex flex-col gap-2.5"
  >
    <div v-if="searchable || bulkToggleable" class="flex flex-wrap items-center justify-between gap-2">
      <InputGroup v-if="searchable" class="h-8 max-w-xs flex-1">
        <InputGroupAddon align="inline-start">
          <Search />
        </InputGroupAddon>
        <InputGroupInput v-model="searchQuery" :placeholder="searchPlaceholder ?? m.table_search_filter_options()" />
      </InputGroup>
      <Button
        v-if="bulkToggleable && selectableValues.length > 0"
        type="button"
        variant="ghost"
        size="sm"
        :disabled="disabled"
        @click="toggleAll"
      >
        {{ allSelected ? m.form_deselect_all() : m.form_select_all() }}
      </Button>
    </div>

    <div :class="cn('grid gap-2.5', COLS_CLASS[columns])">
      <Label
        v-for="opt in filteredOptions"
        :key="opt.value"
        :class="
          cn(
            'flex cursor-pointer items-start gap-2 font-normal',
            (disabled || opt.disabled) && 'cursor-not-allowed opacity-60',
          )
        "
      >
        <Checkbox
          :model-value="selectedSet.has(opt.value)"
          :disabled="disabled || opt.disabled"
          :aria-invalid="invalid ? true : undefined"
          class="mt-0.5"
          @update:model-value="(val) => toggleOne(opt.value, val)"
        />
        <span class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="text-sm leading-none">{{ opt.label }}</span>
          <span v-if="opt.description" class="text-xs text-muted-foreground">{{ opt.description }}</span>
        </span>
      </Label>
    </div>
  </div>
</template>
