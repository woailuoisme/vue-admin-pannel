<script setup lang="ts">
import { computed, onScopeDispose, useId } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { RenderVNode } from '@/components/schema'
import { resolveSpanClass } from '@/lib/layout-grid'
import { cn } from 'cn'
import FormFieldShell from './FormFieldShell.vue'
import FieldControlSwitch from './fields/FieldControlSwitch.vue'
import { resolveFormFieldMeta } from './schema-utils'
import type { BaseFormField, FieldValueChangeContext, FormFieldConfig } from './types'
import { useFormFieldSlotResolver, useFormSchemaContext } from './useFormSchema'

const { config } = defineProps<{
  config: FormFieldConfig
}>()

const ctx = useFormSchemaContext()
const resolveSlot = useFormFieldSlotResolver()
const values = ctx.values
const uid = useId()

const spanClass = computed(() => resolveSpanClass(config.columnSpan))
const fieldId = computed(() => `sf-${uid}-${config.name}`)

const regularField = computed<BaseFormField | null>(() =>
  config.kind === 'hidden' ? null : (config as unknown as BaseFormField),
)

const fieldMeta = computed(() =>
  resolveFormFieldMeta({
    config,
    values: values.value,
    operation: ctx.operation.value,
    requiredFieldPaths: ctx.requiredFieldPaths.value,
    lookupPaths: [config.name],
  }),
)

const customSlot = computed(() => resolveSlot?.(config.name))

const changeDebouncer = useDebouncer(
  (handler: (payload: FieldValueChangeContext) => void, nextVal: unknown) => {
    handler({
      value: nextVal,
      values: values.value,
      setFieldValue: ctx.setFieldValue,
    })
  },
  () => ({
    wait: Math.max(0, regularField.value?.debounceMs ?? 0),
  }),
)

onScopeDispose(() => changeDebouncer.cancel())

function emitValueChange(val: unknown) {
  const handler = regularField.value?.onValueChange
  if (!handler) return
  const delay = regularField.value?.debounceMs
  if (typeof delay === 'number' && delay > 0) {
    changeDebouncer.maybeExecute(handler, val)
  } else {
    changeDebouncer.cancel()
    handler({
      value: val,
      values: values.value,
      setFieldValue: ctx.setFieldValue,
    })
  }
}
</script>

<template>
  <ctx.form.Field v-if="config.kind === 'hidden'" :key="config.name" :name="config.name">
    <template #default="{ field }">
      <input type="hidden" :name="config.name" :value="String(field.state.value ?? '')" />
    </template>
  </ctx.form.Field>

  <div v-else-if="regularField" :class="cn('min-w-0', spanClass)">
    <ctx.form.Field :key="config.name" :name="config.name">
      <template #default="{ field }">
        <FormFieldShell
          :id="fieldId"
          :name="config.name"
          :label="fieldMeta.label"
          :description="fieldMeta.description"
          :hint="fieldMeta.hint"
          :required="fieldMeta.required"
          :disabled="fieldMeta.disabled"
          :inline-label="regularField.inlineLabel ?? ctx.inlineLabels.value"
          :omit-label-for="fieldMeta.omitLabelFor"
          :errors="ctx.getFieldErrors(config.name, field.state.meta.errors, field.state.meta.isTouched)"
        >
          <template #default="{ id, invalid, labelId }">
            <RenderVNode
              v-if="customSlot"
              :vnode="
                () =>
                  customSlot!({
                    id,
                    name: config.name,
                    field,
                    value: field.state.value,
                    values,
                    disabled: fieldMeta.disabled,
                    invalid,
                    setValue: (next: unknown) => {
                      ctx.clearFieldError(config.name)
                      field.handleChange(next)
                      emitValueChange(next)
                    },
                    onBlur: field.handleBlur,
                  })
              "
            />
            <FieldControlSwitch
              v-else
              :id="id"
              :label-id="labelId"
              :model-value="field.state.value"
              :values="values"
              :config="config"
              :disabled="fieldMeta.disabled"
              :invalid="invalid"
              @update:model-value="
                (val) => {
                  ctx.clearFieldError(config.name)
                  field.handleChange(val)
                  emitValueChange(val)
                }
              "
              @blur="field.handleBlur"
            />
          </template>
        </FormFieldShell>
      </template>
    </ctx.form.Field>
  </div>
</template>
