<script setup lang="ts">
import { computed, defineComponent, type PropType } from 'vue'
import type { CustomFieldConfig, FormFieldConfig, FormValues } from '../types'
import { resolveReactiveOpt } from '../factories'
import FormBuilderField from './FormBuilderField.vue'
import FormCheckboxListField from './FormCheckboxListField.vue'
import FormCodeField from './FormCodeField.vue'
import FormColorPickerField from './FormColorPickerField.vue'
import FormComboboxField from './FormComboboxField.vue'
import FormDatePickerField from './FormDatePickerField.vue'
import FormFileUploadField from './FormFileUploadField.vue'
import FormKeyValueField from './FormKeyValueField.vue'
import FormMarkdownField from './FormMarkdownField.vue'
import FormNumberField from './FormNumberField.vue'
import FormRadioField from './FormRadioField.vue'
import FormRepeaterField from './FormRepeaterField.vue'
import FormRichEditorField from './FormRichEditorField.vue'
import FormSelectField from './FormSelectField.vue'
import FormSliderField from './FormSliderField.vue'
import FormSwitchField from './FormSwitchField.vue'
import FormTagsField from './FormTagsField.vue'
import FormTextField from './FormTextField.vue'
import FormTextareaField from './FormTextareaField.vue'
import FormToggleButtonsField from './FormToggleButtonsField.vue'
import { toKeyValueRecord } from './string-record'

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

const props = defineProps<{
  id: string
  modelValue: unknown
  values: FormValues
  config: FormFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: unknown]
  blur: []
}>()

const isDisabled = computed(
  () =>
    Boolean(props.disabled) ||
    Boolean(props.config.disabled && resolveReactiveOpt(props.config.disabled, props.values)),
)

function forwardUpdate(val: unknown) {
  emit('update:modelValue', val)
}
</script>

<template>
  <FormTextField
    v-if="config.kind === 'text'"
    :id="id"
    :model-value="modelValue"
    :values="values"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormTextareaField
    v-else-if="config.kind === 'textarea'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormSelectField
    v-else-if="config.kind === 'select'"
    :id="id"
    :model-value="modelValue"
    :values="values"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormComboboxField
    v-else-if="config.kind === 'combobox'"
    :id="id"
    :model-value="modelValue"
    :values="values"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormSwitchField
    v-else-if="config.kind === 'switch' || config.kind === 'checkbox'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormCheckboxListField
    v-else-if="config.kind === 'checkbox-list'"
    :id="id"
    :model-value="modelValue"
    :values="values"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormRadioField
    v-else-if="config.kind === 'radio'"
    :id="id"
    :model-value="modelValue"
    :values="values"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormToggleButtonsField
    v-else-if="config.kind === 'toggle-buttons'"
    :id="id"
    :model-value="modelValue"
    :values="values"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormNumberField
    v-else-if="config.kind === 'number'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormSliderField
    v-else-if="config.kind === 'slider'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormColorPickerField
    v-else-if="config.kind === 'color'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormTagsField
    v-else-if="config.kind === 'tags'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormDatePickerField
    v-else-if="config.kind === 'date'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormKeyValueField
    v-else-if="config.kind === 'key-value'"
    :id="id"
    :model-value="toKeyValueRecord(modelValue)"
    :config="config"
    :disabled="isDisabled"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormFileUploadField
    v-else-if="config.kind === 'file-upload'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormMarkdownField
    v-else-if="config.kind === 'markdown'"
    :id="id"
    :model-value="modelValue == null ? '' : String(modelValue)"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormRichEditorField
    v-else-if="config.kind === 'rich-editor'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormCodeField
    v-else-if="config.kind === 'code'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    :invalid="invalid"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormRepeaterField
    v-else-if="config.kind === 'repeater'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <FormBuilderField
    v-else-if="config.kind === 'builder'"
    :id="id"
    :model-value="modelValue"
    :config="config"
    :disabled="isDisabled"
    @update:model-value="forwardUpdate"
    @blur="emit('blur')"
  />

  <RenderCustomField
    v-else-if="config.kind === 'custom'"
    :config="config"
    :value="modelValue"
    :values="values"
    :invalid="Boolean(invalid)"
    :on-update="forwardUpdate"
  />
</template>
