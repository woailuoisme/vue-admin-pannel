<script setup lang="ts">
import { computed, onScopeDispose, watch, type HTMLAttributes } from 'vue'
import { Debouncer } from '@tanstack/vue-pacer'
import { resolveGridColumnsClass } from '@/lib/layout-grid'
import { cn } from 'cn'
import FormFieldShell from '../FormFieldShell.vue'
import { isFormNodeVisible, resolveFormFieldMeta } from '../schema-utils'
import type { FieldValueChangeContext, FormFieldConfig, FormValues } from '../types'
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
  omitLabelFor: boolean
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
const wildcardPrefix = computed(() => fieldPathPrefix.replace(/\[\d+\]\.data$/g, '[]').replace(/\[\d+\]/g, '[]'))

const resolvedFields = computed<readonly ResolvedSubField[]>(() => {
  const mergedContext = { ...formCtx.values.value, ...rowValues }
  return fields.map((subField) => {
    const fullPath = `${fieldPathPrefix}.${subField.name}`
    const wildcardPath = `${wildcardPrefix.value}.${subField.name}`
    const subVisible = isFormNodeVisible(subField, mergedContext, formCtx.operation.value)
    const meta = resolveFormFieldMeta({
      config: subField,
      values: mergedContext,
      operation: formCtx.operation.value,
      requiredFieldPaths: formCtx.requiredFieldPaths.value,
      lookupPaths: [fullPath, wildcardPath],
      parentDisabled: disabled,
    })

    return {
      config: subField,
      name: subField.name,
      fullPath,
      ...meta,
      visible: subVisible,
    }
  })
})

const changeDebouncers = new Map<string, Debouncer<(nextVal: unknown) => void>>()

onScopeDispose(() => {
  for (const debouncer of changeDebouncers.values()) {
    debouncer.cancel()
  }
  changeDebouncers.clear()
})

watch(
  [
    () => fieldPathPrefix,
    () =>
      resolvedFields.value.map((sub) => ({
        name: sub.name,
        fullPath: sub.fullPath,
        visible: sub.visible,
        clearOnHide: Boolean(sub.config.clearOnHide),
      })),
  ],
  ([nextPrefix, nextList], [prevPrefix, prevList]) => {
    if (!prevList || nextPrefix !== prevPrefix) return
    const prevByName = new Map(prevList.map((item) => [item.name, item]))
    for (const nextItem of nextList) {
      const prevItem = prevByName.get(nextItem.name)
      if (prevItem?.visible && !nextItem.visible && nextItem.clearOnHide) {
        changeDebouncers.get(nextItem.name)?.cancel()
        formCtx.clearFieldError(nextItem.fullPath)
        emit('update-field', nextItem.name, undefined)
      }
    }
  },
)

function buildSubChangePayload(nextVal: unknown): FieldValueChangeContext<FormValues, unknown> {
  return {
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
}

function getOrCreateSubDebouncer(subName: string, waitMs: number): Debouncer<(nextVal: unknown) => void> {
  let debouncer = changeDebouncers.get(subName)
  if (!debouncer) {
    debouncer = new Debouncer(
      (latestVal: unknown) => {
        const currentConfig = fields.find((item) => item.name === subName)
        if (!currentConfig || currentConfig.kind === 'hidden' || !currentConfig.onValueChange) return
        const handler = currentConfig.onValueChange as (ctx: FieldValueChangeContext<FormValues, unknown>) => void
        handler(buildSubChangePayload(latestVal))
      },
      { wait: waitMs },
    )
    changeDebouncers.set(subName, debouncer)
  } else {
    debouncer.setOptions({ wait: waitMs })
  }
  return debouncer
}

function emitSubValueChange(subConfig: FormFieldConfig<FormValues>, nextVal: unknown) {
  if (subConfig.kind === 'hidden' || !subConfig.onValueChange) return
  const handler = subConfig.onValueChange as (ctx: FieldValueChangeContext<FormValues, unknown>) => void
  const waitMs = Math.max(0, subConfig.debounceMs ?? 0)
  if (waitMs > 0) {
    getOrCreateSubDebouncer(subConfig.name, waitMs).maybeExecute(nextVal)
  } else {
    changeDebouncers.get(subConfig.name)?.cancel()
    handler(buildSubChangePayload(nextVal))
  }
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
                :omit-label-for="sub.omitLabelFor"
                :errors="formCtx.getFieldErrors(sub.fullPath, field.state.meta.errors, field.state.meta.isTouched)"
              >
                <template #default="{ id: subId, invalid: subInvalid, labelId: subLabelId }">
                  <FieldControlSwitch
                    :id="subId"
                    :label-id="subLabelId"
                    :model-value="field.state.value !== undefined ? field.state.value : rowValues[sub.name]"
                    :values="rowValues"
                    :config="sub.config"
                    :disabled="sub.disabled"
                    :invalid="subInvalid"
                    @update:model-value="
                      (val) => {
                        formCtx.clearFieldError(sub.fullPath)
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
