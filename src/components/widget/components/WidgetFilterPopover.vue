<script setup lang="ts">
import { shallowRef, useId } from 'vue'
import { SlidersHorizontal } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useWidgetFilters } from '../composables/useWidgetFilters'
import type { WidgetFilterField, WidgetFilterValues } from '../types'
import { m } from '@/paraglide/messages'

const { fields = undefined, deferred = false } = defineProps<{
  fields?: readonly WidgetFilterField[]
  deferred?: boolean
}>()

const modelValue = defineModel<WidgetFilterValues>()

const open = shallowRef(false)
const baseId = useId()

const filterState = useWidgetFilters({
  fields: () => fields,
  modelValue: () => modelValue.value,
  deferred: () => deferred,
  onApply: (next) => {
    modelValue.value = next
  },
})

function handleApply() {
  filterState.applyDraft()
  open.value = false
}

function handleReset() {
  filterState.resetAll()
  if (deferred) {
    open.value = false
  }
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button type="button" variant="outline" size="xs">
        <SlidersHorizontal data-icon="inline-start" />
        <span>{{ m.widget_filters() }}</span>
        <Badge v-if="filterState.activeFilterCount.value > 0" variant="secondary" class="tabular-nums">
          {{ filterState.activeFilterCount.value }}
        </Badge>
      </Button>
    </PopoverTrigger>

    <PopoverContent align="end" class="w-72 p-4">
      <div class="flex flex-col gap-4">
        <slot
          name="filters-form"
          :draft="filterState.draft.value"
          :set-field-value="filterState.setFieldValue"
          :apply="handleApply"
          :reset="handleReset"
          :is-dirty="filterState.isDirty.value"
        >
          <FieldGroup class="gap-3">
            <template v-for="field in fields ?? []" :key="field.key">
              <Field v-if="field.kind === 'switch'" orientation="horizontal">
                <div class="flex flex-1 flex-col gap-0.5">
                  <FieldLabel :for="`${baseId}-${field.key}`" class="cursor-pointer font-normal">
                    {{ field.label }}
                  </FieldLabel>
                  <FieldDescription v-if="field.description" class="text-xs">
                    {{ field.description }}
                  </FieldDescription>
                </div>
                <Switch
                  :id="`${baseId}-${field.key}`"
                  :model-value="Boolean(filterState.draft.value[field.key])"
                  @update:model-value="(val) => filterState.setFieldValue(field.key, Boolean(val))"
                />
              </Field>

              <Field v-else-if="field.kind === 'checkbox'" orientation="horizontal">
                <Checkbox
                  :id="`${baseId}-${field.key}`"
                  :model-value="Boolean(filterState.draft.value[field.key])"
                  @update:model-value="(val) => filterState.setFieldValue(field.key, Boolean(val))"
                />
                <div class="flex flex-1 flex-col gap-0.5">
                  <FieldLabel :for="`${baseId}-${field.key}`" class="cursor-pointer font-normal">
                    {{ field.label }}
                  </FieldLabel>
                  <FieldDescription v-if="field.description" class="text-xs">
                    {{ field.description }}
                  </FieldDescription>
                </div>
              </Field>

              <Field v-else-if="field.kind === 'toggle-group'">
                <FieldLabel>{{ field.label }}</FieldLabel>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  :model-value="String(filterState.draft.value[field.key] ?? '')"
                  @update:model-value="
                    (val) => val !== undefined && val !== '' && filterState.setFieldValue(field.key, String(val))
                  "
                >
                  <ToggleGroupItem v-for="opt in field.options ?? []" :key="opt.value" :value="opt.value">
                    {{ opt.label }}
                  </ToggleGroupItem>
                </ToggleGroup>
              </Field>

              <Field v-else>
                <FieldLabel :for="`${baseId}-${field.key}`">{{ field.label }}</FieldLabel>
                <Select
                  :model-value="String(filterState.draft.value[field.key] ?? '')"
                  @update:model-value="(val) => val !== undefined && filterState.setFieldValue(field.key, String(val))"
                >
                  <SelectTrigger :id="`${baseId}-${field.key}`" class="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem v-for="opt in field.options ?? []" :key="opt.value" :value="opt.value">
                        {{ opt.label }}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </template>
          </FieldGroup>
        </slot>

        <template v-if="deferred || filterState.activeFilterCount.value > 0">
          <Separator />
          <div class="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="xs" @click="handleReset">
              {{ m.widget_reset() }}
            </Button>
            <Button v-if="deferred" type="button" size="xs" :disabled="!filterState.isDirty.value" @click="handleApply">
              {{ m.widget_apply() }}
            </Button>
          </div>
        </template>
      </div>
    </PopoverContent>
  </Popover>
</template>
