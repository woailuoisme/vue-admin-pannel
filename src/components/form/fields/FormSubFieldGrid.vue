<script setup lang="ts">
import { computed, type HTMLAttributes } from 'vue'
import { resolveGridColumnsClass, resolveLabel, resolveReactiveOpt } from '@/lib/layout-grid'
import { cn } from 'cn'
import FormFieldShell from '../FormFieldShell.vue'
import { isFormNodeVisible } from '../schema-utils'
import type { BaseFormField, FieldValueChangeContext, FormFieldConfig, FormValues } from '../types'
import { useFormSchemaContext } from '../useFormSchema'
import FieldControlSwitch from './FieldControlSwitch.vue'

interface ResolvedSubField {
  config: FormFieldConfig<FormValues>
  name: string
  fullPath: string
  label?: string
  description?: string
  hint?: string
  required: boolean
  disabled: boolean
  visible: boolean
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
    const fullPath = `${fieldPathPrefix}.${subField.name}`
    const mergedContext = { ...formCtx.values.value, ...rowValues }
    const subVisible = isFormNodeVisible(subField, mergedContext, formCtx.operation.value)
    const subDisabled =
      disabled ||
      formCtx.operation.value === 'view' ||
      Boolean(subField.disabled && resolveReactiveOpt(subField.disabled, mergedContext))

    const regular = isHidden ? null : (subField as BaseFormField<FormValues>)
    return {
      config: subField,
      name: subField.name,
      fullPath,
      label: resolveLabel(regular?.label),
      description: resolveLabel(regular?.description),
      hint: resolveLabel(regular?.hint),
      required: Boolean(regular?.required),
      disabled: subDisabled,
      visible: subVisible,
    }
  }),
)

function emitSubValueChange(subConfig: FormFieldConfig<FormValues>, nextVal: unknown) {
  if (subConfig.kind === 'hidden' || !subConfig.onValueChange) return
  const payload: FieldValueChangeContext<FormValues, unknown> = {
    value: nextVal,
    values: rowValues,
    setFieldValue: (targetName, val) => {
      if (targetName.includes('.') || targetName.includes('[')) {
        formCtx.setFieldValue(targetName, val)
      } else {
        emit('update-field', targetName, val)
      }
    },
  }
  ;(subConfig.onValueChange as (ctx: FieldValueChangeContext<FormValues, unknown>) => void)(payload)
}
</script>

<template>
  <div class="@container">
    <div :class="cn('grid gap-3', gridClass, className)">
      <template v-for="sub in resolvedFields" :key="sub.name">
        <template v-if="sub.visible">
          <formCtx.form.Field :key="sub.fullPath" :name="sub.fullPath">
            <template #default="{ field }">
              <input
                v-if="sub.config.kind === 'hidden'"
                type="hidden"
                :name="sub.fullPath"
                :value="String(field.state.value ?? rowValues[sub.name] ?? '')"
              />
              <FormFieldShell
                v-else
                :id="`${idPrefix}-${sub.name}`"
                :name="sub.fullPath"
                :label="sub.label"
                :description="sub.description"
                :hint="sub.hint"
                :required="sub.required"
                :disabled="sub.disabled"
                :errors="
                  formCtx.getFieldErrors(
                    sub.fullPath,
                    field.state.meta.errors,
                    field.state.meta.isTouched,
                  )
                "
              >
                <template #default="{ id: subId, invalid: subInvalid }">
                  <FieldControlSwitch
                    :id="subId"
                    :model-value="
                      field.state.value !== undefined ? field.state.value : rowValues[sub.name]
                    "
                    :values="rowValues"
                    :config="sub.config"
                    :disabled="sub.disabled"
                    :invalid="subInvalid"
                    @update:model-value="
                      (val) => {
                        emit('update-field', sub.name, val)
                        emitSubValueChange(sub.config, val)
                      }
                    "
                    @blur="
                      () => {
                        field.handleBlur()
                        emit('blur')
                      }
                    "
                  />
                </template>
              </FormFieldShell>
            </template>
          </formCtx.form.Field>
        </template>
      </template>
    </div>
  </div>
</template>
