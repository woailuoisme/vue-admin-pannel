<script setup lang="ts">
import { computed, defineAsyncComponent, defineComponent, type PropType } from 'vue'
import { resolveReactiveOpt } from '@/lib/layout-grid'
import type { CustomFieldConfig, FormFieldConfig, FormValues } from '../types'
import FormBuilderField from './FormBuilderField.vue'
import FormCheckboxListField from './FormCheckboxListField.vue'
import FormCodeField from './FormCodeField.vue'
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

const FormFileUploadField = defineAsyncComponent(() => import('./FormFileUploadField.vue'))
const FormMarkdownField = defineAsyncComponent(() => import('./FormMarkdownField.vue'))
const FormRichEditorField = defineAsyncComponent(() => import('./FormRichEditorField.vue'))

const RenderCustomField = defineComponent({
  props: {
    config: {
      type: Object as PropType<CustomFieldConfig<FormValues>>,
      required: true,
    },
    value: {
      type: null as unknown as PropType<unknown>,
      required: true,
    },
    values: {
      type: Object as PropType<FormValues>,
      required: true,
    },
    invalid: {
      type: Boolean,
      default: false,
    },
    onUpdate: {
      type: Function as PropType<(val: unknown) => void>,
      required: true,
    },
  },
  setup(p) {
    return () =>
      p.config.render({
        value: p.value,
        setValue: p.onUpdate,
        values: p.values,
        invalid: p.invalid,
      })
  },
})

const {
  id,
  values,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  values: FormValues
  config: FormFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const isDisabled = computed(
  () =>
    Boolean(disabled) || Boolean(config.disabled && resolveReactiveOpt(config.disabled, values)),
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

const needsValuesProp = computed(
  () =>
    config.kind === 'text' ||
    config.kind === 'select' ||
    config.kind === 'combobox' ||
    config.kind === 'checkbox-list' ||
    config.kind === 'radio' ||
    config.kind === 'toggle-buttons',
)

function forwardUpdate(val: unknown) {
  modelValue.value = val
}
</script>

<template>
  <RenderCustomField
    v-if="config.kind === 'custom'"
    :config="config"
    :value="modelValue"
    :values="values"
    :invalid="Boolean(invalid)"
    :on-update="forwardUpdate"
  />

  <component
    :is="activeFieldComponent"
    v-else-if="activeFieldComponent"
    :id="id"
    :model-value="normalizedModelValue"
    v-bind="needsValuesProp ? { values } : {}"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />
</template>
