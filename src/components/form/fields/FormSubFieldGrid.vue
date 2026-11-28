<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import { cn } from 'cn'
import FormFieldShell from '../FormFieldShell.vue'
import { resolveGridColumnsClass, resolveLabel } from '../factories'
import type { FormFieldConfig, FormValues } from '../types'
import { useFormSchemaContext } from '../useFormSchema'
import FieldControlSwitch from './FieldControlSwitch.vue'

interface ResolvedSubField {
  config: FormFieldConfig<FormValues>
  name: string
  label?: string
  description?: string
  hint?: string
  required: boolean
}

const {
  idPrefix,
  fieldPathPrefix,
  fields,
  rowValues,
  columns = 2,
  disabled = false,
  class: className = undefined,
} = defineProps<{
  idPrefix: string
  fieldPathPrefix: string
  fields: readonly FormFieldConfig<FormValues>[]
  rowValues: FormValues
  columns?: 1 | 2 | 3 | 4
  disabled?: boolean
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  'update-field': [fieldName: string, value: unknown]
  blur: []
}>()

const formCtx = useFormSchemaContext()
const gridClass = computed(() => resolveGridColumnsClass(columns))

const resolvedFields = computed<readonly ResolvedSubField[]>(() =>
  fields.map((subField) => {
    const isHidden = subField.kind === 'hidden'
    return {
      config: subField,
      name: subField.name,
      label: resolveLabel(isHidden ? undefined : subField.label),
      description: resolveLabel(isHidden ? undefined : subField.description),
      hint: resolveLabel(isHidden ? undefined : subField.hint),
      required: isHidden ? false : Boolean(subField.required),
    }
  }),
)
</script>

<template>
  <div :class="cn('grid gap-3', gridClass, className)">
    <FormFieldShell
      v-for="sub in resolvedFields"
      :key="sub.name"
      :id="`${idPrefix}-${sub.name}`"
      :name="`${fieldPathPrefix}.${sub.name}`"
      :label="sub.label"
      :description="sub.description"
      :hint="sub.hint"
      :required="sub.required"
      :disabled="disabled"
      :errors="formCtx.getFieldErrors(`${fieldPathPrefix}.${sub.name}`, [])"
    >
      <template #default="{ id: subId, invalid: subInvalid }">
        <FieldControlSwitch
          :id="subId"
          :model-value="rowValues[sub.name]"
          :values="rowValues"
          :config="sub.config"
          :disabled="disabled"
          :invalid="subInvalid"
          @update:model-value="(val) => emit('update-field', sub.name, val)"
          @blur="emit('blur')"
        />
      </template>
    </FormFieldShell>
  </div>
</template>
