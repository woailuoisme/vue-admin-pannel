<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Check, ChevronsUpDown, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { resolveLabel } from '@/lib/reactive'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import type { ComboboxFieldConfig, FormValues, SelectOption } from '../types'
import { useSelectOptions } from '../composables/useSelectOptions'

const {
  id,
  values,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  values: FormValues
  config: ComboboxFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const open = shallowRef(false)
const searchQuery = shallowRef('')

const { options, loading } = useSelectOptions({
  options: () => config.options,
  asyncOptions: () => config.asyncOptions,
  values: () => values,
  searchQuery,
  debounceMs: 200,
})

const placeholderText = computed(() => resolveLabel(config.placeholder) || t('form.selectPlaceholder'))
const searchPlaceholderText = computed(() => resolveLabel(config.searchPlaceholder) || t('table.searchFilterOptions'))
const emptyLabelText = computed(() => resolveLabel(config.emptyText) || t('table.noFilterOptions'))

const selectedValues = computed<string[]>(() => {
  if (config.multiple) {
    return Array.isArray(modelValue.value) ? modelValue.value.map(String) : []
  }
  const single = modelValue.value == null ? '' : String(modelValue.value)
  return single ? [single] : []
})

const selectedSet = computed(() => new Set(selectedValues.value))
const optionCache = shallowRef<Record<string, SelectOption>>({})

watch(
  [options, selectedSet],
  ([currentOptions, currentSelected]) => {
    const next: Record<string, SelectOption> = {}
    for (const key of currentSelected) {
      const cached = optionCache.value[key]
      if (cached) next[key] = cached
    }
    for (const opt of currentOptions) {
      next[opt.value] = opt
    }
    optionCache.value = next
  },
  { immediate: true },
)

const selectedOptions = computed(() =>
  selectedValues.value.map((val) => optionCache.value[val] ?? { value: val, label: val }),
)

function selectOption(nextValue: string) {
  if (config.multiple) {
    const next = new Set(selectedValues.value)
    if (next.has(nextValue)) {
      next.delete(nextValue)
    } else {
      next.add(nextValue)
    }
    modelValue.value = [...next]
    emit('blur')
    return
  }
  modelValue.value = nextValue
  emit('blur')
  open.value = false
}

function removeMultiValue(val: string) {
  if (!config.multiple || disabled) return
  modelValue.value = selectedValues.value.filter((item) => item !== val)
  emit('blur')
}

function clearAll() {
  modelValue.value = config.multiple ? [] : ''
  emit('blur')
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <Button
          :id="id"
          type="button"
          variant="outline"
          role="combobox"
          :aria-expanded="open"
          :aria-invalid="invalid ? true : undefined"
          :disabled="disabled"
          class="w-full justify-between font-normal"
        >
          <span class="truncate">
            <template v-if="config.multiple && selectedOptions.length > 0">
              {{ t('form.selectedCount', { count: selectedOptions.length }) }}
            </template>
            <template v-else-if="!config.multiple && selectedOptions[0]">
              {{ selectedOptions[0].label }}
            </template>
            <template v-else-if="!config.multiple && selectedValues[0]">
              {{ selectedValues[0] }}
            </template>
            <span v-else class="text-muted-foreground">
              {{ placeholderText }}
            </span>
          </span>
          <Spinner v-if="loading" class="ml-auto" data-icon="inline-end" />
          <ChevronsUpDown v-else class="opacity-50" data-icon="inline-end" />
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-(--reka-popover-trigger-width) min-w-56 p-0" align="start">
        <Command :should-filter="!config.asyncOptions">
          <CommandInput v-model="searchQuery" :placeholder="searchPlaceholderText" />
          <CommandList>
            <CommandEmpty>
              {{ loading ? t('nav.commandSearching') : emptyLabelText }}
            </CommandEmpty>
            <CommandGroup>
              <CommandItem
                v-for="opt in options"
                :key="opt.value"
                :value="`${opt.label} ${opt.value}`"
                :disabled="opt.disabled"
                @select="selectOption(opt.value)"
              >
                <Check :class="cn(selectedSet.has(opt.value) ? 'opacity-100' : 'opacity-0')" />
                <div class="flex min-w-0 flex-col">
                  <span class="truncate">{{ opt.label }}</span>
                  <span v-if="opt.description" class="truncate text-xs text-muted-foreground">
                    {{ opt.description }}
                  </span>
                </div>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>

    <div v-if="config.multiple && selectedOptions.length > 0" class="flex flex-wrap items-center gap-1.5">
      <Badge v-for="opt in selectedOptions" :key="opt.value" variant="secondary" class="gap-1">
        <span>{{ opt.label }}</span>
        <button
          v-if="!disabled"
          type="button"
          class="rounded-full opacity-70 hover:opacity-100"
          :aria-label="t('actions.delete')"
          @click="removeMultiValue(opt.value)"
        >
          <X class="size-3" />
        </button>
      </Badge>
      <Button v-if="config.clearable && !disabled" type="button" variant="ghost" size="xs" @click="clearAll">
        {{ t('actions.clear') }}
      </Button>
    </div>
  </div>
</template>
