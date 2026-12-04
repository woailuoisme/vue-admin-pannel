<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { isEqual } from 'es-toolkit/predicate'
import { SlidersHorizontal } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import {
  CheckboxField,
  SchemaForm,
  SelectField,
  ToggleButtonsField,
  ToggleField,
  type FormSchemaInput,
  type FormValues,
} from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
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
const filterFormRef = useTemplateRef<{ reset: (next?: FormValues) => void; values: FormValues }>('filterFormRef')

const filterState = useWidgetFilters({
  fields: () => fields,
  modelValue: () => modelValue,
  deferred: () => deferred,
  onApply: (next) => {
    emit('update:modelValue', next)
  },
})

watch(open, async (isOpen) => {
  if (!isOpen) return
  await nextTick()
  filterFormRef.value?.reset({ ...filterState.draft.value })
})

watch(
  () => filterState.draft.value,
  (nextDraft) => {
    if (!open.value || !filterFormRef.value) return
    if (!isEqual(filterFormRef.value.values, nextDraft)) {
      filterFormRef.value.reset({ ...nextDraft })
    }
  },
)

const filterSchema = computed<FormSchemaInput<FormValues>[]>(() =>
  (fields ?? []).map((field) => {
    if (field.kind === 'switch') {
      return ToggleField.make<FormValues>(field.key)
        .label(field.label)
        .description(field.description ?? '')
        .inlineLabel()
        .onValueChange(({ value }) => filterState.setFieldValue(field.key, Boolean(value)))
    }
    if (field.kind === 'checkbox') {
      return CheckboxField.make<FormValues>(field.key)
        .label(field.label)
        .description(field.description ?? '')
        .onValueChange(({ value }) => filterState.setFieldValue(field.key, Boolean(value)))
    }
    if (field.kind === 'toggle-group') {
      return ToggleButtonsField.make<FormValues, string>(field.key)
        .label(field.label)
        .options(field.options ?? [])
        .onValueChange(({ value }) =>
          value !== undefined ? filterState.setFieldValue(field.key, String(value)) : undefined,
        )
    }
    return SelectField.make<FormValues, string>(field.key)
      .label(field.label)
      .options(field.options ?? [])
      .onValueChange(({ value }) =>
        value !== undefined ? filterState.setFieldValue(field.key, String(value)) : undefined,
      )
  }),
)

function handleApply() {
  filterState.applyDraft()
  open.value = false
}

function handleReset() {
  filterState.resetAll()
  filterFormRef.value?.reset({ ...filterState.draft.value })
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
          <SchemaForm
            ref="filterFormRef"
            :schema="filterSchema"
            :default-values="filterState.draft.value"
            hide-submit-footer
            class="gap-3"
          />
        </slot>

        <template v-if="deferred || filterState.activeFilterCount.value > 0">
          <Separator />
          <div class="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="xs" @click="handleReset">
              {{ t('widget.reset') }}
            </Button>
            <Button v-if="deferred" type="button" size="xs" :disabled="!filterState.isDirty.value" @click="handleApply">
              {{ t('widget.apply') }}
            </Button>
          </div>
        </template>
      </div>
    </PopoverContent>
  </Popover>
</template>
