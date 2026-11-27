<script setup lang="ts">
import { shallowRef } from 'vue'
import { SlidersHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useWidgetFilters } from '../composables/useWidgetFilters'
import type { WidgetFilterField, WidgetFilterValues } from '../types'

const {
  fields = undefined,
  modelValue = undefined,
  deferred = false,
} = defineProps<{
  fields?: readonly WidgetFilterField[]
  modelValue?: WidgetFilterValues
  deferred?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: WidgetFilterValues]
}>()

const { t } = useI18n()
const open = shallowRef(false)

const filterState = useWidgetFilters({
  fields: () => fields,
  modelValue: () => modelValue,
  deferred: () => deferred,
  onApply: (next) => {
    emit('update:modelValue', next)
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
        <span>{{ t('widget.filters') }}</span>
        <Badge
          v-if="filterState.activeFilterCount.value > 0"
          variant="secondary"
          class="tabular-nums"
        >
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
          <FieldGroup class="gap-4">
            <template v-for="field in fields" :key="field.key">
              <Field
                v-if="field.kind === 'switch' || field.kind === 'checkbox'"
                orientation="horizontal"
                class="justify-between"
              >
                <div class="flex flex-col gap-0.5">
                  <FieldLabel :for="`wf-${field.key}`" class="text-xs font-medium">
                    {{ field.label }}
                  </FieldLabel>
                  <FieldDescription v-if="field.description" class="text-[11px]">
                    {{ field.description }}
                  </FieldDescription>
                </div>

                <Switch
                  v-if="field.kind === 'switch'"
                  :id="`wf-${field.key}`"
                  :model-value="Boolean(filterState.draft.value[field.key])"
                  @update:model-value="(val) => filterState.setFieldValue(field.key, Boolean(val))"
                />
                <Checkbox
                  v-else
                  :id="`wf-${field.key}`"
                  :model-value="Boolean(filterState.draft.value[field.key])"
                  @update:model-value="(val) => filterState.setFieldValue(field.key, Boolean(val))"
                />
              </Field>

              <Field v-else-if="field.kind === 'toggle-group' && field.options">
                <FieldLabel :id="`wf-${field.key}-label`" class="text-xs font-medium">
                  {{ field.label }}
                </FieldLabel>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  :aria-labelledby="`wf-${field.key}-label`"
                  :model-value="String(filterState.draft.value[field.key] ?? '')"
                  @update:model-value="
                    (val) => val && filterState.setFieldValue(field.key, String(val))
                  "
                >
                  <ToggleGroupItem
                    v-for="opt in field.options"
                    :key="opt.value"
                    :value="opt.value"
                    class="flex-1 text-xs"
                  >
                    {{ opt.label }}
                  </ToggleGroupItem>
                </ToggleGroup>
              </Field>

              <Field v-else-if="field.options">
                <FieldLabel :for="`wf-${field.key}`" class="text-xs font-medium">
                  {{ field.label }}
                </FieldLabel>
                <Select
                  :model-value="String(filterState.draft.value[field.key] ?? '')"
                  @update:model-value="(val) => filterState.setFieldValue(field.key, String(val))"
                >
                  <SelectTrigger :id="`wf-${field.key}`" class="h-8 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem v-for="opt in field.options" :key="opt.value" :value="opt.value">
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
              {{ t('widget.reset') }}
            </Button>
            <Button
              v-if="deferred"
              type="button"
              size="xs"
              :disabled="!filterState.isDirty.value"
              @click="handleApply"
            >
              {{ t('widget.apply') }}
            </Button>
          </div>
        </template>
      </div>
    </PopoverContent>
  </Popover>
</template>
