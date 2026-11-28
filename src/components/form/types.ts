import type { Component, VNodeChild } from 'vue'
import type { SharedFileUploadOptions, UploadedFileItem } from '@/lib/upload-types'

export type { SharedFileUploadOptions, UploadedFileItem }

export type FormValues = Record<string, unknown>

export type FormOperation = 'create' | 'edit' | 'view'

export type ReactiveOpt<T, TValues extends FormValues = FormValues> = T | ((values: TValues) => T)

export interface SelectOption {
  label: string
  value: string
  description?: string
  icon?: Component
  disabled?: boolean
}

export interface SelectOptionGroup {
  label: string
  options: readonly SelectOption[]
}

export interface FieldInlineAction<TValues extends FormValues = FormValues> {
  label?: string | (() => string)
  tooltip?: string | (() => string)
  icon?: Component
  disabled?: ReactiveOpt<boolean, TValues>
  onClick: (ctx: {
    value: unknown
    setValue: (next: unknown) => void
    values: TValues
    setFieldValue: (name: string, next: unknown) => void
  }) => void | Promise<void>
}

export interface FieldValueChangeContext<TValues extends FormValues = FormValues> {
  value: unknown
  values: TValues
  setFieldValue: (name: string, next: unknown) => void
}

export interface FormGridColumns {
  default?: 1 | 2 | 3 | 4
  sm?: 1 | 2 | 3 | 4
  md?: 1 | 2 | 3 | 4
  lg?: 1 | 2 | 3 | 4
  xl?: 1 | 2 | 3 | 4
}

export interface BaseFormNode<TValues extends FormValues = FormValues> {
  key?: string
  hidden?: ReactiveOpt<boolean, TValues>
  visible?: ReactiveOpt<boolean, TValues>
  hiddenOn?: FormOperation | readonly FormOperation[]
  visibleOn?: FormOperation | readonly FormOperation[]
  disabled?: ReactiveOpt<boolean, TValues>
  columnSpan?: 1 | 2 | 3 | 4 | 'full'
}

export interface BaseFormField<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  name: string
  label: string | (() => string)
  description?: string | (() => string)
  hint?: string | (() => string)
  required?: boolean
  inlineLabel?: boolean
  onValueChange?: (ctx: FieldValueChangeContext<TValues>) => void
  debounceMs?: number
}

export interface TextInputFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'text'
  type?: 'text' | 'email' | 'password' | 'url' | 'number' | 'tel'
  placeholder?: string | (() => string)
  prefix?: string | Component
  suffix?: string | Component
  prefixAction?: FieldInlineAction<TValues>
  suffixAction?: FieldInlineAction<TValues>
  uppercase?: boolean
  autocomplete?: string
  maxLength?: number
  revealable?: boolean
  copyable?: boolean
  clearable?: boolean
  datalist?: readonly string[]
}

export interface TextareaFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'textarea'
  placeholder?: string | (() => string)
  rows?: number
  maxRows?: number
  autosize?: boolean
  maxLength?: number
}

export interface SelectFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'select'
  options: ReactiveOpt<readonly (SelectOption | SelectOptionGroup)[], TValues>
  placeholder?: string | (() => string)
  multiple?: boolean
  /** Sentinel token used when representing `null` in Select, defaults to undefined (non-nullable) */
  nullableLabel?: string | (() => string)
}

export interface ComboboxFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'combobox'
  options: ReactiveOpt<readonly SelectOption[], TValues>
  placeholder?: string | (() => string)
  searchPlaceholder?: string | (() => string)
  emptyText?: string | (() => string)
  multiple?: boolean
  clearable?: boolean
}

export interface SwitchFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'switch' | 'checkbox'
  inlineLabelText?: string | (() => string)
}

export interface CheckboxListFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'checkbox-list'
  options: ReactiveOpt<readonly SelectOption[], TValues>
  columns?: 1 | 2 | 3 | 4
  searchable?: boolean
  searchPlaceholder?: string | (() => string)
  bulkToggleable?: boolean
}

export interface RadioFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'radio'
  options: ReactiveOpt<readonly SelectOption[], TValues>
  inline?: boolean
  columns?: 1 | 2 | 3 | 4
  cards?: boolean
  boolean?: boolean
  trueLabel?: string | (() => string)
  falseLabel?: string | (() => string)
}

export type ToggleButtonColor = 'primary' | 'success' | 'warning' | 'danger' | 'neutral'

export interface ToggleButtonsFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'toggle-buttons'
  options?: ReactiveOpt<readonly SelectOption[], TValues>
  multiple?: boolean
  boolean?: boolean
  trueLabel?: string | (() => string)
  falseLabel?: string | (() => string)
  colors?: Record<string, ToggleButtonColor>
  hiddenButtonLabels?: boolean
}

export interface NumberFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'number'
  min?: number
  max?: number
  step?: number
}

export interface SliderFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'slider'
  min?: number
  max?: number
  step?: number
  range?: boolean
  unit?: string
  showValue?: boolean
}

export interface ColorPickerFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'color'
  swatches?: readonly string[]
  clearable?: boolean
}

export interface TagsFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'tags'
  placeholder?: string | (() => string)
  max?: number
  suggestions?: readonly string[]
}

export interface DateRangeValue {
  start: string
  end: string
}

export interface DatePickerPreset {
  label: string | (() => string)
  value: () => string | DateRangeValue
}

export interface DatePickerFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'date'
  mode?: 'date' | 'datetime' | 'time' | 'range'
  placeholder?: string | (() => string)
  presets?: readonly DatePickerPreset[]
  clearable?: boolean
}

export interface KeyValueFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'key-value'
  keyLabel?: string | (() => string)
  valueLabel?: string | (() => string)
  keyPlaceholder?: string | (() => string)
  valuePlaceholder?: string | (() => string)
  addLabel?: string | (() => string)
  editableKeys?: boolean
  editableValues?: boolean
  addable?: boolean
  deletable?: boolean
  reorderable?: boolean
}

export type RichEditorOutputFormat = 'html' | 'json' | 'markdown'

export interface FileUploadFieldConfig<TValues extends FormValues = FormValues>
  extends BaseFormField<TValues>, SharedFileUploadOptions {
  kind: 'file-upload'
  imagePreview?: boolean
  reorderable?: boolean
  valueMode?: 'object' | 'url'
  /** 自定义上传实现；提供时替代内置 XHR 上传 */
  onUpload?: (file: File) => Promise<UploadedFileItem | string>
}

export interface MarkdownEditorFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'markdown'
  placeholder?: string | (() => string)
  minHeightClass?: string
  maxLength?: number
  uploadEndpoint?: string
  defaultViewMode?: 'wysiwyg' | 'split' | 'source'
}

export interface RichEditorFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'rich-editor'
  placeholder?: string | (() => string)
  minHeightClass?: string
  outputFormat?: RichEditorOutputFormat
  maxLength?: number
  uploadEndpoint?: string
  enableTables?: boolean
  enableBubbleMenu?: boolean
  enableFloatingMenu?: boolean
}

export interface CodeEditorFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'code'
  language?: string
  placeholder?: string | (() => string)
  lineNumbers?: boolean
  minHeightClass?: string
  copyable?: boolean
}

export interface RepeaterFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'repeater'
  itemLabel?: string | ((index: number, item: FormValues) => string)
  addLabel?: string | (() => string)
  minItems?: number
  maxItems?: number
  columns?: 1 | 2 | 3 | 4
  compact?: boolean
  reorderable?: boolean
  collapsible?: boolean
  collapsed?: boolean
  cloneable?: boolean
  defaultItem: () => FormValues
  fields: readonly FormFieldConfig<FormValues>[]
}

export interface BuilderBlockConfig {
  type: string
  label: string | (() => string)
  icon?: Component
  maxItems?: number
  columns?: 1 | 2 | 3 | 4
  defaultData?: () => FormValues
  fields: readonly FormFieldConfig<FormValues>[]
}

export interface BuilderFieldValueItem {
  type: string
  data: FormValues
}

export interface BuilderFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'builder'
  addLabel?: string | (() => string)
  minItems?: number
  maxItems?: number
  reorderable?: boolean
  collapsible?: boolean
  collapsed?: boolean
  cloneable?: boolean
  blocks: readonly BuilderBlockConfig[]
}

export interface HiddenFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'hidden'
  name: string
  label?: string
}

export interface CustomFieldRenderContext<TValues extends FormValues = FormValues> {
  value: unknown
  setValue: (next: unknown) => void
  values: TValues
  invalid: boolean
}

export interface CustomFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'custom'
  render: (ctx: CustomFieldRenderContext<TValues>) => VNodeChild
}

export type FormFieldConfig<TValues extends FormValues = FormValues> =
  | TextInputFieldConfig<TValues>
  | TextareaFieldConfig<TValues>
  | SelectFieldConfig<TValues>
  | ComboboxFieldConfig<TValues>
  | SwitchFieldConfig<TValues>
  | CheckboxListFieldConfig<TValues>
  | RadioFieldConfig<TValues>
  | ToggleButtonsFieldConfig<TValues>
  | NumberFieldConfig<TValues>
  | SliderFieldConfig<TValues>
  | ColorPickerFieldConfig<TValues>
  | TagsFieldConfig<TValues>
  | DatePickerFieldConfig<TValues>
  | KeyValueFieldConfig<TValues>
  | FileUploadFieldConfig<TValues>
  | MarkdownEditorFieldConfig<TValues>
  | RichEditorFieldConfig<TValues>
  | CodeEditorFieldConfig<TValues>
  | RepeaterFieldConfig<TValues>
  | BuilderFieldConfig<TValues>
  | HiddenFieldConfig<TValues>
  | CustomFieldConfig<TValues>

export interface FormGridConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'grid'
  columns?: 1 | 2 | 3 | 4 | FormGridColumns
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormSectionConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'section'
  heading?: string | (() => string)
  description?: string | (() => string)
  icon?: Component
  collapsible?: boolean
  defaultOpen?: boolean
  compact?: boolean
  columns?: 1 | 2 | 3 | 4 | FormGridColumns
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormFieldsetConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'fieldset'
  label: string | (() => string)
  columns?: 1 | 2 | 3 | 4 | FormGridColumns
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormFlexConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'flex'
  from?: 'sm' | 'md' | 'lg'
  gap?: 'sm' | 'md' | 'lg'
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormCalloutConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'callout'
  title: string | (() => string)
  description?: string | (() => string)
  variant?: 'default' | 'destructive'
  icon?: Component
}

export interface FormTabItemConfig<TValues extends FormValues = FormValues> {
  key: string
  label: string | (() => string)
  badge?: string | (() => string)
  icon?: Component
  columns?: 1 | 2 | 3 | 4
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormTabsConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'tabs'
  tabs: readonly FormTabItemConfig<TValues>[]
}

export interface FormWizardStepConfig<TValues extends FormValues = FormValues> {
  key: string
  label: string | (() => string)
  description?: string | (() => string)
  /** Field names to validate when advancing from this step */
  validateFields?: readonly string[]
  columns?: 1 | 2 | 3 | 4
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormWizardConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'wizard'
  steps: readonly FormWizardStepConfig<TValues>[]
  submitLabel?: string | (() => string)
}

export type FormSchemaNode<TValues extends FormValues = FormValues> =
  | FormFieldConfig<TValues>
  | FormGridConfig<TValues>
  | FormSectionConfig<TValues>
  | FormFieldsetConfig<TValues>
  | FormFlexConfig<TValues>
  | FormCalloutConfig<TValues>
  | FormTabsConfig<TValues>
  | FormWizardConfig<TValues>
