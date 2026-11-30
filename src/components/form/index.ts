import { defineAsyncComponent } from 'vue'

export { default as FormFieldShell } from './FormFieldShell.vue'
export { default as SchemaFieldHost } from './SchemaFieldHost.vue'
export { default as SchemaForm } from './SchemaForm.vue'
export { default as SchemaNodeRenderer } from './SchemaNodeRenderer.vue'

export { default as FieldControlSwitch } from './fields/FieldControlSwitch.vue'
export { default as FormBuilderField } from './fields/FormBuilderField.vue'
export { default as FormCheckboxListField } from './fields/FormCheckboxListField.vue'
export { default as FormCodeField } from './fields/FormCodeField.vue'
export { default as FormColorPickerField } from './fields/FormColorPickerField.vue'
export { default as FormComboboxField } from './fields/FormComboboxField.vue'
export { default as FormDatePickerField } from './fields/FormDatePickerField.vue'
export { default as FormKeyValueField } from './fields/FormKeyValueField.vue'
export { default as FormNumberField } from './fields/FormNumberField.vue'
export { default as FormOtpInputField } from './fields/FormOtpInputField.vue'
export { default as FormRadioField } from './fields/FormRadioField.vue'
export { default as FormRepeaterField } from './fields/FormRepeaterField.vue'

export const FormFileUploadField = defineAsyncComponent(
  () => import('./fields/FormFileUploadField.vue'),
)
export const FormMarkdownField = defineAsyncComponent(
  () => import('./fields/FormMarkdownField.vue'),
)
export const FormRichEditorField = defineAsyncComponent(
  () => import('./fields/FormRichEditorField.vue'),
)
export { default as FormSelectField } from './fields/FormSelectField.vue'
export { default as FormSliderField } from './fields/FormSliderField.vue'
export { default as FormSwitchField } from './fields/FormSwitchField.vue'
export { default as FormTagsField } from './fields/FormTagsField.vue'
export { default as FormTextField } from './fields/FormTextField.vue'
export { default as FormTextareaField } from './fields/FormTextareaField.vue'
export { default as FormToggleButtonsField } from './fields/FormToggleButtonsField.vue'

export { default as FormCallout } from './layouts/FormCallout.vue'
export { default as FormFieldset } from './layouts/FormFieldset.vue'
export { default as FormFlex } from './layouts/FormFlex.vue'
export { default as FormGrid } from './layouts/FormGrid.vue'
export { default as FormSection } from './layouts/FormSection.vue'
export { default as FormTabs } from './layouts/FormTabs.vue'
export { default as FormWizard } from './layouts/FormWizard.vue'

export {
  BuilderBlock,
  BuilderField,
  Callout,
  CheckboxField,
  CheckboxListField,
  CodeField,
  ColorPickerField,
  ComboboxField,
  CustomField,
  DatePickerField,
  Fieldset,
  FileUploadField,
  Flex,
  FormTab,
  Grid,
  HiddenField,
  KeyValueField,
  MarkdownField,
  NumberInput,
  OtpInputField,
  RadioField,
  RepeaterField,
  RichEditorField,
  Section,
  SelectField,
  SliderField,
  Tabs,
  TagsField,
  TextareaInput,
  TextInput,
  ToggleButtonsField,
  ToggleField,
  Wizard,
  WizardStep,
} from './builders'

export {
  applyDehydration,
  collectExcludedFieldPaths,
  collectFieldNames,
  extractRequiredFieldsFromZod,
  hasWizardNode,
  isFormNodeVisible,
  resolveFormFields,
  resolveFormNodes,
} from './schema-utils'

export {
  resolveGridColumnsClass,
  resolveLabel,
  resolveReactiveOpt,
  resolveSpanClass,
} from '@/lib/layout-grid'

export type {
  AsyncOptionsFetcher,
  BaseFormField,
  BaseFormNode,
  BuilderBlockConfig,
  BuilderFieldConfig,
  BuilderFieldValueItem,
  CheckboxListFieldConfig,
  CodeEditorFieldConfig,
  ColorPickerFieldConfig,
  ComboboxFieldConfig,
  CustomFieldConfig,
  CustomFieldRenderContext,
  DatePickerFieldConfig,
  DatePickerPreset,
  DateRangeValue,
  FieldInlineAction,
  FieldValueChangeContext,
  FileUploadFieldConfig,
  FormCalloutConfig,
  FormColumnCount,
  FormColumnSpan,
  FormFieldBuilderLike,
  FormFieldConfig,
  FormFieldInput,
  FormFieldsetConfig,
  FormFlexConfig,
  FormGridColumns,
  FormGridConfig,
  FormGridInput,
  FormNodeBuilderLike,
  FormOperation,
  FormSchemaInput,
  FormSchemaNode,
  FormSectionConfig,
  FormTabItemConfig,
  FormTabsConfig,
  FormValidateMode,
  FormValues,
  FormWizardConfig,
  FormWizardStepConfig,
  HiddenFieldConfig,
  KeyValueFieldConfig,
  MarkdownEditorFieldConfig,
  NumberFieldConfig,
  OtpFieldConfig,
  RadioFieldConfig,
  ReactiveOpt,
  RepeaterFieldConfig,
  RichEditorFieldConfig,
  RichEditorOutputFormat,
  SelectFieldConfig,
  SelectOption,
  SelectOptionGroup,
  SliderFieldConfig,
  SwitchFieldConfig,
  TagsFieldConfig,
  TextareaFieldConfig,
  TextInputFieldConfig,
  ToggleButtonColor,
  ToggleButtonsFieldConfig,
  UploadedFileItem,
} from './types'

export {
  provideFormSchemaContext,
  tryUseFormSchemaContext,
  useFormSchema,
  useFormSchemaContext,
  type FormSchemaContext,
  type UseFormSchemaOptions,
} from './useFormSchema'
