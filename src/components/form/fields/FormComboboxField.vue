<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Check, ChevronsUpDown, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from 'cn'
import { resolveLabel, resolveReactiveOpt } from '../factories'
import type { ComboboxFieldConfig, FormValues } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  values: FormValues
  config: ComboboxFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string | string[]]
  blur: []
}>()

const { t } = useI18n()
const open = shallowRef(false)

const options = computed(() => resolveReactiveOpt(props.config.options, props.values))

const selectedValues = computed<string[]>(() => {
  if (props.config.multiple) {
    return Array.isArray(props.modelValue) ? props.modelValue.map(String) : []
  }
  const single = props.modelValue == null ? '' : String(props.modelValue)
  return single ? [single] : []
})

const selectedSet = computed(() => new Set(selectedValues.value))
const selectedOptions = computed(() =>
  options.value.filter((opt) => selectedSet.value.has(opt.value)),
)

function selectOption(nextValue: string) {
  if (props.config.multiple) {
    const next = new Set(selectedValues.value)
    if (next.has(nextValue)) {
      next.delete(nextValue)
    } else {
      next.add(nextValue)
    }
    emit('update:modelValue', [...next])
    emit('blur')
    return
  }
  emit('update:modelValue', nextValue)
  emit('blur')
  open.value = false
}

function removeMultiValue(val: string) {
  if (!props.config.multiple || props.disabled) return
  emit(
    'update:modelValue',
    selectedValues.value.filter((item) => item !== val),
  )
  emit('blur')
}

function clearAll() {
  emit('update:modelValue', props.config.multiple ? [] : '')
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
            <span v-else class="text-muted-foreground">
              {{ resolveLabel(config.placeholder) || t('form.selectPlaceholder') }}
            </span>
          </span>
          <ChevronsUpDown class="opacity-50" data-icon="inline-end" />
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-[--reka-popover-trigger-width] min-w-56 p-0" align="start">
        <Command>
          <CommandInput
            :placeholder="resolveLabel(config.searchPlaceholder) || t('table.searchFilterOptions')"
          />
          <CommandList>
            <CommandEmpty>
              {{ resolveLabel(config.emptyText) || t('table.noFilterOptions') }}
            </CommandEmpty>
            <CommandGroup>
              <CommandItem
                v-for="opt in options"
                :key="opt.value"
                :value="`${opt.label} ${opt.value}`"
                :disabled="opt.disabled"
                @select="selectOption(opt.value)"
              >
                <Check
                  :class="
                    cn('mr-2 size-4', selectedSet.has(opt.value) ? 'opacity-100' : 'opacity-0')
                  "
                />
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

    <div
      v-if="config.multiple && selectedOptions.length > 0"
      class="flex flex-wrap items-center gap-1.5"
    >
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
      <Button
        v-if="config.clearable && !disabled"
        type="button"
        variant="ghost"
        size="xs"
        @click="clearAll"
      >
        {{ t('actions.clear') }}
      </Button>
    </div>
  </div>
</template>
