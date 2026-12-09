<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useVirtualizer } from '@tanstack/vue-virtual'
import { Check, ChevronsUpDown, Search, X } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import { useSelectOptions } from '../composables/useSelectOptions'
import type { AsyncOptionsFetcher, FormValues, ReactiveOpt, SelectOption } from '../types'
import { tryUseAppFormContext } from '../useAppForm'
import { m } from '@/paraglide/messages'

const VIRTUALIZE_THRESHOLD = 50
const ROW_ESTIMATE_PX = 40

const {
  id = undefined,
  options = undefined,
  asyncOptions = undefined,
  placeholder = undefined,
  searchPlaceholder = undefined,
  emptyText = undefined,
  multiple = false,
  clearable = true,
  debounceMs = 200,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  options?: ReactiveOpt<readonly SelectOption[], FormValues>
  asyncOptions?: AsyncOptionsFetcher<FormValues>
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  multiple?: boolean
  clearable?: boolean
  debounceMs?: number
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const formCtx = tryUseAppFormContext()
const open = shallowRef(false)
const searchQuery = shallowRef('')
const optionCache = shallowRef<Map<string, SelectOption>>(new Map())

const { options: resolvedOptions, loading } = useSelectOptions({
  options: () => options,
  asyncOptions: () => asyncOptions,
  values: () => formCtx?.values.value ?? {},
  searchQuery,
  debounceMs: () => debounceMs,
})

watch(
  resolvedOptions,
  (list) => {
    if (list.length === 0) return
    const next = new Map(optionCache.value)
    let changed = false
    for (const opt of list) {
      if (next.get(opt.value) !== opt) {
        next.set(opt.value, opt)
        changed = true
      }
    }
    if (changed) optionCache.value = next
  },
  { immediate: true },
)

const selectedValues = computed<string[]>(() => {
  const val = modelValue.value
  if (multiple) {
    return Array.isArray(val) ? val.map(String) : []
  }
  return val != null && val !== '' ? [String(val)] : []
})

const selectedOptions = computed<SelectOption[]>(() =>
  selectedValues.value.map((v) => optionCache.value.get(v) ?? { label: v, value: v }),
)

const filteredOptions = computed<readonly SelectOption[]>(() => {
  if (asyncOptions) return resolvedOptions.value
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return resolvedOptions.value
  return resolvedOptions.value.filter(
    (opt) => opt.label.toLowerCase().includes(q) || opt.description?.toLowerCase().includes(q),
  )
})

const shouldVirtualize = computed(() => filteredOptions.value.length >= VIRTUALIZE_THRESHOLD)
const listContainerRef = useTemplateRef<HTMLDivElement>('commandListEl')

const virtualizer = useVirtualizer(
  computed(() => ({
    count: shouldVirtualize.value ? filteredOptions.value.length : 0,
    getScrollElement: () => listContainerRef.value,
    estimateSize: () => ROW_ESTIMATE_PX,
    overscan: 6,
  })),
)

const virtualItems = computed(() => virtualizer.value.getVirtualItems())
const totalSize = computed(() => virtualizer.value.getTotalSize())

function isSelected(value: string): boolean {
  return selectedValues.value.includes(value)
}

function toggleValue(value: string) {
  if (disabled) return
  if (multiple) {
    const next = isSelected(value) ? selectedValues.value.filter((v) => v !== value) : [...selectedValues.value, value]
    modelValue.value = next
  } else {
    modelValue.value = value
    open.value = false
  }
  emit('blur')
}

function clearSelection() {
  if (disabled) return
  modelValue.value = multiple ? [] : ''
  emit('blur')
}

watch(open, (isOpen) => {
  if (!isOpen) {
    searchQuery.value = ''
    emit('blur')
  }
})
</script>

<template>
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
        class="h-auto min-h-8 w-full justify-between px-2.5 py-1.5 font-normal"
      >
        <div class="flex min-w-0 flex-1 flex-wrap items-center gap-1 text-left">
          <template v-if="multiple && selectedOptions.length > 0">
            <Badge v-for="opt in selectedOptions" :key="opt.value" variant="secondary" class="gap-1">
              {{ opt.label }}
              <X v-if="!disabled" class="size-3 cursor-pointer" @click.stop="toggleValue(opt.value)" />
            </Badge>
          </template>
          <span v-else-if="!multiple && selectedOptions[0]" class="truncate">
            {{ selectedOptions[0].label }}
          </span>
          <span v-else class="truncate text-muted-foreground">
            {{ placeholder ?? m.form_select_placeholder() }}
          </span>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <X
            v-if="clearable && !disabled && selectedValues.length > 0"
            class="text-muted-foreground hover:text-foreground"
            @click.stop="clearSelection"
          />
          <ChevronsUpDown data-icon="inline-end" class="opacity-50" />
        </div>
      </Button>
    </PopoverTrigger>

    <PopoverContent class="w-(--reka-popover-trigger-width) min-w-56 p-0" align="start">
      <Command should-filter-ignore>
        <div class="border-b p-1.5">
          <InputGroup class="h-8">
            <InputGroupAddon align="inline-start">
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              v-model="searchQuery"
              :placeholder="searchPlaceholder ?? m.table_search_filter_options()"
              autofocus
            />
            <InputGroupAddon v-if="loading" align="inline-end">
              <Spinner />
            </InputGroupAddon>
          </InputGroup>
        </div>

        <div
          ref="commandListEl"
          data-slot="command-list"
          :data-virtualized="shouldVirtualize ? 'true' : undefined"
          class="max-h-72 overflow-x-hidden overflow-y-auto scroll-py-1"
        >
          <CommandEmpty v-if="!loading && filteredOptions.length === 0">
            {{ emptyText ?? m.table_empty_title() }}
          </CommandEmpty>

          <div
            v-else-if="shouldVirtualize"
            key="virtual-wrapper"
            :style="{ height: `${totalSize}px`, position: 'relative', width: '100%' }"
          >
            <CommandGroup class="p-0">
              <CommandItem
                v-for="vRow in virtualItems"
                :key="filteredOptions[vRow.index]!.value"
                :value="filteredOptions[vRow.index]!.value"
                :disabled="filteredOptions[vRow.index]!.disabled"
                :style="{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  transform: `translateY(${vRow.start}px)`,
                }"
                @select="toggleValue(filteredOptions[vRow.index]!.value)"
              >
                <Check
                  :class="cn('shrink-0', isSelected(filteredOptions[vRow.index]!.value) ? 'opacity-100' : 'opacity-0')"
                />
                <div class="flex min-w-0 flex-1 flex-col">
                  <span class="truncate">{{ filteredOptions[vRow.index]!.label }}</span>
                  <span v-if="filteredOptions[vRow.index]!.description" class="truncate text-xs text-muted-foreground">
                    {{ filteredOptions[vRow.index]!.description }}
                  </span>
                </div>
              </CommandItem>
            </CommandGroup>
          </div>

          <CommandGroup v-else key="static-group">
            <CommandItem
              v-for="opt in filteredOptions"
              :key="opt.value"
              :value="opt.value"
              :disabled="opt.disabled"
              @select="toggleValue(opt.value)"
            >
              <Check :class="cn('shrink-0', isSelected(opt.value) ? 'opacity-100' : 'opacity-0')" />
              <div class="flex min-w-0 flex-1 flex-col">
                <span class="truncate">{{ opt.label }}</span>
                <span v-if="opt.description" class="truncate text-xs text-muted-foreground">
                  {{ opt.description }}
                </span>
              </div>
            </CommandItem>
          </CommandGroup>
        </div>
      </Command>
    </PopoverContent>
  </Popover>
</template>
