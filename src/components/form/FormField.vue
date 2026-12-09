<script setup lang="ts">
import { computed, onScopeDispose, useId, type HTMLAttributes } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { cn } from 'cn'
import { resolveFormFieldErrors } from '@/lib/form-errors'
import { resolveSpanClass, type LayoutColumnSpan } from '@/lib/layout-grid'
import { useAppFormContext } from './useAppForm'
import { matchesFieldPath } from './zod-meta'

const {
  name,
  id: explicitId = undefined,
  label = undefined,
  description = undefined,
  hint = undefined,
  required = undefined,
  disabled = false,
  inline = undefined,
  omitLabelFor = false,
  debounceMs = 0,
  clearOnHide = false,
  span = undefined,
  class: className = undefined,
} = defineProps<{
  name: string
  id?: string
  label?: string
  description?: string
  hint?: string
  /** 显式覆盖必填标识 `*`；默认根据 Zod Schema 自动推导 */
  required?: boolean
  disabled?: boolean
  /** 覆盖表单默认的标签水平排版行为 */
  inline?: boolean
  /** 组合控件/自定义分组（非单一原生输入）时省略 `<label for>` 绑定 */
  omitLabelFor?: boolean
  /** `@change` 防抖延迟（毫秒） */
  debounceMs?: number
  /** 条件卸载时清空表单中该字段值 */
  clearOnHide?: boolean
  span?: LayoutColumnSpan
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  change: [value: unknown]
}>()

const ctx = useAppFormContext()
const baseId = useId()
const inputId = computed(() => {
  if (explicitId) return explicitId
  const sanitized = name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
  return sanitized ? `${baseId}-${sanitized}` : baseId
})
const labelId = computed(() => `${inputId.value}-label`)

const isInline = computed(() => inline ?? ctx.inlineLabels.value)
const isDisabled = computed(() => disabled || ctx.operation.value === 'view')
const isRequired = computed(() =>
  required !== undefined ? required : matchesFieldPath(ctx.requiredFieldPaths.value, name),
)

const changeDebouncer = useDebouncer(
  (val: unknown) => emit('change', val),
  () => ({ wait: debounceMs }),
)

function resolveFieldErrors(metaErrors: readonly unknown[], isTouched: boolean, isFieldDirty: boolean) {
  return resolveFormFieldErrors({
    fieldName: name,
    metaErrors,
    isTouched,
    isSubmitted: ctx.isSubmitted.value,
    isFieldDirty,
    validateOn: ctx.validateOn,
    validatedFieldPaths: ctx.validatedFieldPaths.value,
    serverErrors: ctx.serverErrors.value,
    structureErrors: ctx.structureErrors.value,
    matchesPath: matchesFieldPath,
  })
}

function handleValueUpdate(field: { handleChange: (val: never) => void }, next: unknown) {
  ctx.clearFieldError(name)
  field.handleChange(next as never)
  if (debounceMs > 0) {
    changeDebouncer.maybeExecute(next)
  } else {
    emit('change', next)
  }
}

onScopeDispose(() => {
  if (clearOnHide) {
    ctx.setFieldValue(name, undefined)
  }
})
</script>

<template>
  <ctx.form.Field :name="name">
    <template #default="{ field }">
      <template
        v-for="errors in [
          resolveFieldErrors(field.state.meta.errors, field.state.meta.isTouched, field.state.meta.isDirty),
        ]"
        :key="'errors'"
      >
        <Field
          :orientation="isInline ? 'responsive' : 'vertical'"
          :data-invalid="errors.length > 0 ? 'true' : undefined"
          :data-disabled="isDisabled ? 'true' : undefined"
          :class="cn(resolveSpanClass(span), className)"
        >
          <div v-if="label || hint || $slots['label-extra']" class="flex items-center justify-between gap-2">
            <FieldLabel v-if="label" :id="labelId" :for="omitLabelFor ? undefined : inputId" class="gap-1">
              <span>{{ label }}</span>
              <span v-if="isRequired" class="text-destructive" aria-hidden="true">*</span>
            </FieldLabel>
            <div class="flex items-center gap-2">
              <slot name="label-extra" />
              <span v-if="hint" class="text-xs text-muted-foreground">{{ hint }}</span>
            </div>
          </div>

          <FieldContent>
            <slot
              :id="inputId"
              :field="field"
              :value="field.state.value"
              :set-value="(next: unknown) => handleValueUpdate(field, next)"
              :blur="() => field.handleBlur()"
              :invalid="errors.length > 0"
              :disabled="isDisabled"
              :label-id="labelId"
              :errors="errors.map((e) => e.message)"
              :aria-bind="{
                id: inputId,
                disabled: isDisabled,
                'aria-invalid': errors.length > 0 ? true : undefined,
                onBlur: () => field.handleBlur(),
              }"
              :control-bind="{
                id: inputId,
                disabled: isDisabled,
                invalid: errors.length > 0,
                modelValue: field.state.value,
                'onUpdate:modelValue': (next: unknown) => handleValueUpdate(field, next),
                onBlur: () => field.handleBlur(),
              }"
            />
            <FieldDescription v-if="description">{{ description }}</FieldDescription>
            <FieldError v-if="errors.length > 0" :errors="errors" />
          </FieldContent>
        </Field>
      </template>
    </template>
  </ctx.form.Field>
</template>
