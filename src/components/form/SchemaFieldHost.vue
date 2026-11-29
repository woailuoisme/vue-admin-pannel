<script setup lang="ts">
import { computed, defineComponent, type PropType } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { resolveLabel, resolveReactiveOpt, resolveSpanClass } from '@/lib/layout-grid'
import { cn } from 'cn'
import FormFieldShell from './FormFieldShell.vue'
import FieldControlSwitch from './fields/FieldControlSwitch.vue'
import type { BaseFormField, FieldValueChangeContext, FormFieldConfig } from './types'
import { useFormFieldSlotResolver, useFormSchemaContext } from './useFormSchema'

const RenderCustomSlot = defineComponent({
  props: {
    render: {
      type: Function as PropType<(slotProps: Record<string, unknown>) => unknown>,
      required: true,
    },
    slotProps: {
      type: Object as PropType<Record<string, unknown>>,
      required: true,
    },
  },
  setup(p) {
    return () => p.render(p.slotProps)
  },
})

const { config } = defineProps<{
  config: FormFieldConfig
}>()

const ctx = useFormSchemaContext()
const resolveSlot = useFormFieldSlotResolver()
const values = ctx.values

const isDisabled = computed(
  () =>
    ctx.operation.value === 'view' ||
    Boolean(config.disabled && resolveReactiveOpt(config.disabled, values.value)),
)
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
const fieldId = computed(() => `sf-${config.name}`)

const regularField = computed<BaseFormField | null>(() =>
  config.kind === 'hidden' ? null : (config as unknown as BaseFormField),
)

const isRequired = computed(() => {
  if (!regularField.value) return false
  if (regularField.value.required !== undefined) return regularField.value.required
  return ctx.requiredFieldPaths.value.has(config.name)
})

const labelText = computed(() => resolveLabel(regularField.value?.label))
const descriptionText = computed(() => resolveLabel(regularField.value?.description))
const hintText = computed(() => resolveLabel(regularField.value?.hint))
const customSlot = computed(() => resolveSlot?.(config.name))

const changeDebouncer = useDebouncer(
  (handler: (payload: FieldValueChangeContext) => void, payload: FieldValueChangeContext) => {
    handler(payload)
  },
  () => ({
    wait: Math.max(0, regularField.value?.debounceMs ?? 0),
  }),
)

function emitValueChange(val: unknown) {
  const handler = regularField.value?.onValueChange
  if (!handler) return
  const payload: FieldValueChangeContext = {
    value: val,
    values: values.value,
    setFieldValue: ctx.setFieldValue,
  }
  const delay = regularField.value?.debounceMs
  if (typeof delay === 'number' && delay > 0) {
    changeDebouncer.maybeExecute(handler, payload)
  } else {
    changeDebouncer.cancel()
    handler(payload)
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
          :label="labelText"
          :description="descriptionText"
          :hint="hintText"
          :required="isRequired"
          :disabled="isDisabled"
          :inline-label="regularField.inlineLabel ?? ctx.inlineLabels.value"
          :errors="
            ctx.getFieldErrors(config.name, field.state.meta.errors, field.state.meta.isTouched)
          "
        >
          <template #default="{ id, invalid }">
            <RenderCustomSlot
              v-if="customSlot"
              :render="customSlot"
              :slot-props="{
                id,
                name: config.name,
                field,
                value: field.state.value,
                values,
                disabled: isDisabled,
                invalid,
                setValue: (next: unknown) => {
                  ctx.clearServerError(config.name)
                  field.handleChange(next)
                  emitValueChange(next)
                },
                onBlur: field.handleBlur,
              }"
            />
            <FieldControlSwitch
              v-else
              :id="id"
              :model-value="field.state.value"
              :values="values"
              :config="config"
              :disabled="isDisabled"
              :invalid="invalid"
              @update:model-value="
                (val) => {
                  ctx.clearServerError(config.name)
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
