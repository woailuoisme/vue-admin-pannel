<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Search } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { EmptyState } from '@/components/feedback'
import { resolveGridColumnsClass } from '@/lib/layout-grid'
import { resolveLabel } from '@/lib/reactive'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { cn } from 'cn'
import type { CheckboxListFieldConfig, FormValues } from '../types'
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
  config: CheckboxListFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const searchQuery = shallowRef('')

const { options } = useSelectOptions({
  options: () => config.options,
  asyncOptions: () => config.asyncOptions,
  values: () => values,
})

const searchPlaceholderText = computed(() => resolveLabel(config.searchPlaceholder) || t('table.searchFilterOptions'))

const filteredOptions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return options.value
  return options.value.filter(
    (opt) =>
      opt.label.toLowerCase().includes(q) ||
      opt.value.toLowerCase().includes(q) ||
      Boolean(opt.description?.toLowerCase().includes(q)),
  )
})

const selectedSet = computed(() => {
  const arr = Array.isArray(modelValue.value) ? modelValue.value.map(String) : []
  return new Set(arr)
})

const enabledOptions = computed(() => options.value.filter((opt) => !opt.disabled))
const allSelected = computed(
  () => enabledOptions.value.length > 0 && enabledOptions.value.every((opt) => selectedSet.value.has(opt.value)),
)

const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? 2))

function toggleOption(value: string, nextChecked: boolean | 'indeterminate') {
  if (disabled) return
  const next = new Set(selectedSet.value)
  if (nextChecked === true) {
    next.add(value)
  } else {
    next.delete(value)
  }
  modelValue.value = [...next]
  emit('blur')
}

function toggleAll() {
  if (disabled) return
  modelValue.value = allSelected.value ? [] : enabledOptions.value.map((opt) => opt.value)
  emit('blur')
}
</script>

<template>
  <div class="@container flex flex-col gap-2.5">
    <div v-if="config.searchable || config.bulkToggleable" class="flex flex-wrap items-center justify-between gap-2">
      <InputGroup v-if="config.searchable" class="max-w-xs">
        <InputGroupAddon align="inline-start">
          <Search />
        </InputGroupAddon>
        <InputGroupInput v-model="searchQuery" :placeholder="searchPlaceholderText" />
      </InputGroup>

      <Button
        v-if="config.bulkToggleable && enabledOptions.length > 0"
        type="button"
        variant="ghost"
        size="xs"
        :disabled="disabled"
        @click="toggleAll"
      >
        {{ allSelected ? t('form.deselectAll') : t('form.selectAll') }}
      </Button>
    </div>

    <EmptyState v-if="filteredOptions.length === 0" :description="t('table.noFilterOptions')" class="border py-6" />

    <div
      v-else
      :id="id"
      role="group"
      tabindex="-1"
      :aria-labelledby="labelId"
      :aria-invalid="invalid ? true : undefined"
      :class="cn('grid gap-2.5 focus:outline-none', gridClass)"
    >
      <label
        v-for="opt in filteredOptions"
        :key="opt.value"
        :for="`${id}-${opt.value}`"
        :class="
          cn(
            'flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 transition-colors',
            selectedSet.has(opt.value) ? 'border-primary/40 bg-primary/5' : 'border-border hover:bg-muted/40',
            (disabled || opt.disabled) && 'cursor-not-allowed opacity-60',
          )
        "
      >
        <Checkbox
          :id="`${id}-${opt.value}`"
          :model-value="selectedSet.has(opt.value)"
          :disabled="disabled || opt.disabled"
          :aria-invalid="invalid ? true : undefined"
          class="mt-0.5"
          @update:model-value="(val) => toggleOption(opt.value, val)"
        />
        <span class="flex min-w-0 flex-col gap-0.5">
          <span class="text-sm font-medium leading-tight">{{ opt.label }}</span>
          <span v-if="opt.description" class="text-xs text-muted-foreground">
            {{ opt.description }}
          </span>
        </span>
      </label>
    </div>
  </div>
</template>
