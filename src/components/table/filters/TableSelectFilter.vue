<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Search } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import type { FilterValue } from '@/lib/api-types'
import { resolveLabel } from '@/lib/layout-grid'
import { cn } from 'cn'
import type { SelectFilterConfig } from '../types'

const props = defineProps<{
  filter: SelectFilterConfig
  modelValue: FilterValue
}>()

const emit = defineEmits<{
  'update:modelValue': [value: FilterValue]
}>()

const { t } = useI18n()
const query = shallowRef('')

const filterLabel = computed(() => resolveLabel(props.filter.label))
const resolvedOptions = computed(() =>
  props.filter.options.map((opt) => ({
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

const isMulti = computed(() => props.filter.multiple !== false)

function isOptionSelected(optValue: string): boolean {
  const current = props.modelValue
  if (Array.isArray(current)) {
    return current.map(String).includes(optValue)
  }
  return current !== undefined && current !== null && String(current) === optValue
}

function toggleOption(optValue: string) {
  const current = props.modelValue
  if (!isMulti.value) {
    const next = current !== undefined && String(current) === optValue ? undefined : optValue
    emit('update:modelValue', next)
    return
  }

  const arr = Array.isArray(current)
    ? current.map(String)
    : current !== undefined && current !== null && current !== ''
      ? [String(current)]
      : []

  const next = arr.includes(optValue) ? arr.filter((item) => item !== optValue) : [...arr, optValue]

  emit('update:modelValue', next.length > 0 ? next : undefined)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <span class="text-xs font-medium text-muted-foreground">{{ filterLabel }}</span>

    <InputGroup v-if="filter.searchable" class="h-8">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        v-model="query"
        :placeholder="t('table.searchFilterOptions')"
        class="h-8 text-xs"
      />
    </InputGroup>

    <div :role="isMulti ? undefined : 'radiogroup'" class="flex flex-col gap-1">
      <template v-for="opt in visibleOptions" :key="opt.value">
        <label
          v-if="isMulti"
          class="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-sm hover:bg-muted"
        >
          <Checkbox
            :model-value="isOptionSelected(opt.value)"
            @update:model-value="() => toggleOption(opt.value)"
          />
          <span class="flex-1 truncate">{{ opt.label }}</span>
        </label>

        <button
          v-else
          type="button"
          role="radio"
          :aria-checked="isOptionSelected(opt.value)"
          class="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          @click="toggleOption(opt.value)"
        >
          <span
            :class="
              cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full border border-input transition-colors',
                isOptionSelected(opt.value) && 'border-primary bg-primary/10',
              )
            "
            aria-hidden="true"
          >
            <span v-if="isOptionSelected(opt.value)" class="size-2 rounded-full bg-primary" />
          </span>
          <span class="flex-1 truncate">{{ opt.label }}</span>
        </button>
      </template>

      <span v-if="visibleOptions.length === 0" class="px-1.5 py-1 text-xs text-muted-foreground">
        {{ t('table.noFilterOptions') }}
      </span>
    </div>
  </div>
</template>
