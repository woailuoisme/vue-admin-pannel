<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { ListboxContent, ListboxFilter, ListboxItem, ListboxRoot, ListboxVirtualizer } from 'reka-ui'
import { createReusableTemplate } from '@vueuse/core'
import { Check, ChevronsUpDown, Search, X } from '@lucide/vue'
import { resolveLabel } from '@/lib/reactive'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon } from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { unwrapVirtualElement } from '@/composables/useVirtualWindow'
import { cn } from 'cn'
import type { ComboboxFieldConfig, FormValues, SelectOption } from '../types'
import { useSelectOptions } from '../composables/useSelectOptions'
import { m } from '@/paraglide/messages'

const COMBOBOX_VIRTUAL_THRESHOLD = 50
const LISTBOX_ITEM_CLASS =
  'relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-muted data-highlighted:text-foreground data-highlighted:*:[svg]:text-foreground data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4'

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
  config: ComboboxFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const [DefineOptionContent, ReuseOptionContent] = createReusableTemplate<{ option: SelectOption }>()

const listboxId = useId()
const open = shallowRef(false)
const searchQuery = shallowRef('')
const listboxContentRef = useTemplateRef<ComponentPublicInstance | HTMLElement>('listboxContent')

const { options, loading } = useSelectOptions({
  options: () => config.options,
  asyncOptions: () => config.asyncOptions,
  values: () => values,
  searchQuery,
  debounceMs: 200,
})

const placeholderText = computed(() => resolveLabel(config.placeholder) || m.form_select_placeholder())
const searchPlaceholderText = computed(() => resolveLabel(config.searchPlaceholder) || m.table_search_filter_options())
const emptyLabelText = computed(() => resolveLabel(config.emptyText) || m.table_no_filter_options())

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

const filteredOptions = computed<SelectOption[]>(() => {
  if (config.asyncOptions) {
    return [...options.value]
  }
  const keyword = searchQuery.value.trim().toLowerCase()
  if (!keyword) {
    return [...options.value]
  }
  return options.value.filter((opt) =>
    `${opt.label} ${opt.value} ${opt.description ?? ''}`.toLowerCase().includes(keyword),
  )
})

const isVirtualized = computed(() => filteredOptions.value.length >= COMBOBOX_VIRTUAL_THRESHOLD)

function resetListScroll() {
  const el = unwrapVirtualElement(listboxContentRef.value)
  if (el) el.scrollTop = 0
}

watch(open, (isOpen) => {
  if (!isOpen) {
    searchQuery.value = ''
    return
  }
  void nextTick(resetListScroll)
})

watch(searchQuery, () => {
  resetListScroll()
})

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
  <DefineOptionContent v-slot="{ option }">
    <Check :class="cn(selectedSet.has(option.value) ? 'opacity-100' : 'opacity-0')" />
    <div class="flex min-w-0 flex-col">
      <span class="truncate">{{ option.label }}</span>
      <span v-if="option.description" class="truncate text-xs text-muted-foreground">
        {{ option.description }}
      </span>
    </div>
  </DefineOptionContent>

  <div class="flex flex-col gap-1.5">
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <Button
          :id="id"
          type="button"
          variant="outline"
          role="combobox"
          :aria-expanded="open"
          :aria-controls="listboxId"
          :aria-labelledby="labelId"
          :aria-invalid="invalid ? true : undefined"
          :disabled="disabled"
          class="w-full justify-between font-normal"
        >
          <span class="truncate">
            <template v-if="config.multiple && selectedOptions.length > 0">
              {{ m.form_selected_count({ count: selectedOptions.length }) }}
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
        <ListboxRoot
          :model-value="config.multiple ? selectedValues : (selectedValues[0] ?? '')"
          :multiple="config.multiple"
          highlight-on-hover
          data-slot="command"
          class="flex size-full flex-col overflow-hidden rounded-xl bg-popover p-1 text-popover-foreground"
        >
          <div data-slot="command-input-wrapper" class="p-1 pb-0">
            <InputGroup class="h-8! rounded-lg! border-input/30 bg-input/30 shadow-none!">
              <ListboxFilter
                v-model="searchQuery"
                auto-focus
                :aria-label="searchPlaceholderText"
                :placeholder="searchPlaceholderText"
                data-slot="input-group-control"
                class="w-full bg-transparent px-1.5 text-sm outline-hidden placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
              />
              <InputGroupAddon>
                <Search class="shrink-0 opacity-50" />
              </InputGroupAddon>
            </InputGroup>
          </div>
          <ListboxContent
            :id="listboxId"
            ref="listboxContent"
            :aria-labelledby="labelId"
            :aria-multiselectable="config.multiple || undefined"
            data-slot="command-list"
            :data-virtualized="isVirtualized ? 'true' : undefined"
            class="no-scrollbar max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto p-1 outline-none"
          >
            <div v-if="filteredOptions.length === 0" data-slot="command-empty" class="py-6 text-center text-sm">
              {{ loading ? m.nav_command_searching() : emptyLabelText }}
            </div>

            <ListboxVirtualizer
              v-else-if="isVirtualized"
              v-slot="{ option }"
              :options="filteredOptions"
              :estimate-size="40"
              :overscan="6"
              :text-content="(opt: SelectOption) => opt.label"
            >
              <ListboxItem
                :value="option.value"
                :disabled="option.disabled"
                data-slot="command-item"
                :class="cn('w-full', LISTBOX_ITEM_CLASS)"
                @select.prevent="selectOption(option.value)"
              >
                <ReuseOptionContent :option="option" />
              </ListboxItem>
            </ListboxVirtualizer>

            <template v-else>
              <ListboxItem
                v-for="opt in filteredOptions"
                :key="opt.value"
                :value="opt.value"
                :disabled="opt.disabled"
                data-slot="command-item"
                :class="LISTBOX_ITEM_CLASS"
                @select.prevent="selectOption(opt.value)"
              >
                <ReuseOptionContent :option="opt" />
              </ListboxItem>
            </template>
          </ListboxContent>
        </ListboxRoot>
      </PopoverContent>
    </Popover>

    <div v-if="config.multiple && selectedOptions.length > 0" class="flex flex-wrap items-center gap-1.5">
      <Badge v-for="opt in selectedOptions" :key="opt.value" variant="secondary" class="gap-1">
        <span>{{ opt.label }}</span>
        <button
          v-if="!disabled"
          type="button"
          class="rounded-full opacity-70 hover:opacity-100"
          :aria-label="m.actions_delete()"
          @click="removeMultiValue(opt.value)"
        >
          <X class="size-3" />
        </button>
      </Badge>
      <Button v-if="!disabled" type="button" variant="ghost" size="xs" @click="clearAll">
        {{ m.actions_clear() }}
      </Button>
    </div>
  </div>
</template>
