<script setup lang="ts">
import { computed } from 'vue'
import { RenderVNode } from '@/components/schema'
import { resolveReactiveOpt } from '@/lib/reactive'
import type { FormFieldConfig, FormValues } from '../types'
import { tryUseFormSchemaContext } from '../useFormSchema'
import { FormCodeField, FormFileUploadField, FormMarkdownField, FormRichEditorField } from './async-fields'
import FormBuilderField from './FormBuilderField.vue'
import FormCheckboxListField from './FormCheckboxListField.vue'
import FormColorPickerField from './FormColorPickerField.vue'
import FormComboboxField from './FormComboboxField.vue'
import FormDatePickerField from './FormDatePickerField.vue'
import FormKeyValueField from './FormKeyValueField.vue'
import FormNumberField from './FormNumberField.vue'
import FormOtpInputField from './FormOtpInputField.vue'
import FormRadioField from './FormRadioField.vue'
import FormRepeaterField from './FormRepeaterField.vue'
import FormSelectField from './FormSelectField.vue'
import FormSliderField from './FormSliderField.vue'
import FormSwitchField from './FormSwitchField.vue'
import FormTagsField from './FormTagsField.vue'
import FormTextField from './FormTextField.vue'
import FormTextareaField from './FormTextareaField.vue'
import FormToggleButtonsField from './FormToggleButtonsField.vue'
import { toKeyValueRecord } from './string-record'

const {
  id,
  labelId = undefined,
  values,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  labelId?: string
  values: FormValues
  config: FormFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const formCtx = tryUseFormSchemaContext()

function setOtherFieldValue(name: string, next: unknown) {
  formCtx?.setFieldValue(name, next)
}

const isDisabled = computed(
  () => Boolean(disabled) || Boolean(config.disabled && resolveReactiveOpt(config.disabled, values)),
)

const FIELD_COMPONENTS: Record<Exclude<FormFieldConfig['kind'], 'hidden' | 'custom'>, unknown> = {
  text: FormTextField,
  textarea: FormTextareaField,
  select: FormSelectField,
  combobox: FormComboboxField,
  switch: FormSwitchField,
  checkbox: FormSwitchField,
  'checkbox-list': FormCheckboxListField,
  radio: FormRadioField,
  'toggle-buttons': FormToggleButtonsField,
  number: FormNumberField,
  slider: FormSliderField,
  color: FormColorPickerField,
  tags: FormTagsField,
  otp: FormOtpInputField,
  date: FormDatePickerField,
  'key-value': FormKeyValueField,
  'file-upload': FormFileUploadField,
  markdown: FormMarkdownField,
  'rich-editor': FormRichEditorField,
  code: FormCodeField,
  repeater: FormRepeaterField,
  builder: FormBuilderField,
}

const activeFieldComponent = computed(() =>
  config.kind !== 'hidden' && config.kind !== 'custom' ? FIELD_COMPONENTS[config.kind] : undefined,
)

const normalizedModelValue = computed(() => {
  const current = modelValue.value
  if (config.kind === 'key-value') return toKeyValueRecord(current)
  if (config.kind === 'markdown') return current == null ? '' : String(current)
  return current
})

const KINDS_REQUIRING_VALUES = new Set<FormFieldConfig['kind']>([
  'text',
  'select',
  'combobox',
  'checkbox-list',
  'radio',
  'toggle-buttons',
])

const KINDS_ACCEPTING_LABEL_ID = new Set<FormFieldConfig['kind']>([
  'combobox',
  'checkbox-list',
  'radio',
  'toggle-buttons',
  'key-value',
  'repeater',
  'builder',
])

const needsValuesProp = computed(() => KINDS_REQUIRING_VALUES.has(config.kind))
const extraFieldProps = computed(() => ({
  ...(needsValuesProp.value ? { values } : {}),
  ...(labelId && KINDS_ACCEPTING_LABEL_ID.has(config.kind) ? { labelId } : {}),
}))

function forwardUpdate(val: unknown) {
  modelValue.value = val
}
</script>

<template>
  <RenderVNode
    v-if="config.kind === 'custom'"
    :vnode="
      () =>
        config.render({
          value: modelValue,
          setValue: forwardUpdate,
          setFieldValue: setOtherFieldValue,
          values,
          invalid: Boolean(invalid),
        })
    "
  />

  <component
    :is="activeFieldComponent"
    v-else-if="activeFieldComponent"
    :id="id"
    :model-value="normalizedModelValue"
    v-bind="extraFieldProps"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />
</template>
