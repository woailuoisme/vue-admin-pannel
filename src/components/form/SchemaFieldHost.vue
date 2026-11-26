<script setup lang="ts">
import { computed, onScopeDispose } from 'vue'
import { cn } from 'cn'
import FormFieldShell from './FormFieldShell.vue'
import FieldControlSwitch from './fields/FieldControlSwitch.vue'
import { isFormNodeVisible, resolveLabel, resolveReactiveOpt, resolveSpanClass } from './factories'
import type { BaseFormField, FormFieldConfig } from './types'
import { useFormSchemaContext } from './useFormSchema'

const props = defineProps<{
  config: FormFieldConfig
}>()

const ctx = useFormSchemaContext()
const values = ctx.values

const isVisible = computed(() => isFormNodeVisible(props.config, values.value, ctx.operation))
const isDisabled = computed(
  () =>
    ctx.operation === 'view' ||
    Boolean(props.config.disabled && resolveReactiveOpt(props.config.disabled, values.value)),
)
const spanClass = computed(() => resolveSpanClass(props.config.columnSpan))
const fieldId = computed(() => `sf-${props.config.name}`)

const regularField = computed<BaseFormField | null>(() =>
  props.config.kind === 'hidden' ? null : props.config,
)

let debounceTimer: ReturnType<typeof setTimeout> | null = null

function clearDebounce() {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
}

onScopeDispose(clearDebounce)

function emitValueChange(val: unknown) {
  const handler = regularField.value?.onValueChange
  if (!handler) return
  const payload = {
    value: val,
    values: values.value,
    setFieldValue: ctx.setFieldValue,
  }
  const delay = regularField.value?.debounceMs
  clearDebounce()
  if (typeof delay === 'number' && delay > 0) {
    debounceTimer = setTimeout(() => {
      handler(payload)
    }, delay)
  } else {
    handler(payload)
  }
}
</script>

<template>
  <template v-if="isVisible">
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
            :label="resolveLabel(regularField.label)"
            :description="resolveLabel(regularField.description)"
            :hint="resolveLabel(regularField.hint)"
            :required="regularField.required"
            :disabled="isDisabled"
            :inline-label="regularField.inlineLabel ?? ctx.inlineLabels"
            :errors="ctx.getFieldErrors(config.name, field.state.meta.errors)"
            :touched="field.state.meta.isTouched"
          >
            <template #default="{ id, invalid }">
              <FieldControlSwitch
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
</template>
